import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ClipboardList, ExternalLink, Users } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { dueInfo, fmtDate, fmtDateTime } from '../../lib/format.js';
import { Badge, EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/ui.jsx';
import { Avatar, MemberBar, ProgressBar } from '../../components/Progress.jsx';
import SubmitConfirm from '../../components/SubmitConfirm.jsx';

const FILTERS = [
  ['all', 'All'],
  ['todo', 'To do'],
  ['done', 'Submitted'],
];

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useFetch('/assignments');
  const [filter, setFilter] = useState('all');
  const [confirming, setConfirming] = useState(null);
  const [details, setDetails] = useState({}); // id -> groups[0] with students

  const assignments = data?.assignments ?? [];
  const stats = useMemo(() => {
    const mine = assignments.filter((a) => a.myConfirmed).length;
    return { total: assignments.length, mine, todo: assignments.length - mine };
  }, [assignments]);

  const visible = assignments.filter((a) => filter === 'all' || (filter === 'done' ? a.myConfirmed : !a.myConfirmed));

  const onConfirmed = (res) => {
    const g = res.groups[0];
    setData((d) => ({
      ...d,
      assignments: d.assignments.map((a) =>
        a.id === res.assignmentId ? { ...a, myConfirmed: true, myConfirmedAt: new Date().toISOString(), confirmed: g.confirmed, members: g.members } : a
      ),
    }));
    setDetails((s) => ({ ...s, [res.assignmentId]: g }));
    setConfirming(null);
    toast.success('Submission confirmed');
  };

  const toggleDetail = async (id) => {
    if (details[id]) return setDetails((s) => ({ ...s, [id]: null }));
    try {
      const d = await api.get(`/assignments/${id}`);
      setDetails((s) => ({ ...s, [id]: d.groups[0] ?? { students: [] } }));
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title={`Hi ${user.name.split(' ')[0]}`}
        subtitle={loading ? 'Loading your assignments…' : stats.todo ? `${stats.todo} assignment${stats.todo > 1 ? 's' : ''} still need your confirmation.` : 'Everything is confirmed. Nice work.'}
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" /> <Skeleton className="h-44" /> <Skeleton className="h-44" />
        </div>
      ) : (
        <>
          {!data.hasGroup && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-warn-500/40 bg-warn-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-warn-700">You're not in a group yet</p>
                <p className="text-sm text-warn-700/90">Create or join a group to confirm submissions and see teammates' progress.</p>
              </div>
              <Link to="/app/group" className="btn btn-primary shrink-0"><Users size={17} /> Create a group</Link>
            </div>
          )}

          {stats.total > 0 && (
            <section className="panel mb-6 p-4 sm:p-5" aria-label="Your progress">
              <div className="flex items-baseline justify-between">
                <p className="font-display text-lg font-bold">Your progress</p>
                <p className="text-sm text-ink-soft">{stats.mine} of {stats.total} confirmed</p>
              </div>
              <div className="mt-3"><ProgressBar value={stats.mine} max={stats.total} label="Your confirmed assignments" /></div>
            </section>
          )}

          <div className="mb-4 inline-flex rounded-lg bg-black/[0.06] p-1" role="tablist" aria-label="Filter assignments">
            {FILTERS.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
                className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${filter === k ? 'bg-white shadow-sm' : 'text-ink-soft'}`}>
                {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <EmptyState icon={ClipboardList} title={assignments.length ? 'Nothing here' : 'No assignments yet'}>
              {assignments.length ? 'No assignments match this filter.' : 'When your professor posts an assignment, it will show up here.'}
            </EmptyState>
          ) : (
            <ul className="space-y-4">
              {visible.map((a) => {
                const due = dueInfo(a.dueDate, a.myConfirmed);
                const detail = details[a.id];
                return (
                  <li key={a.id} className="panel p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-xl font-bold">{a.title}</h2>
                        <p className="mt-0.5 text-sm text-ink-mute">Due {fmtDateTime(a.dueDate)}{a.assignTo === 'groups' && ' · Assigned to your group'}</p>
                      </div>
                      <Badge tone={due.tone} icon={a.myConfirmed ? CheckCircle2 : undefined}>{due.label}</Badge>
                    </div>

                    {a.description && <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-soft">{a.description}</p>}

                    <div className="mt-4">
                      {data.hasGroup ? (
                        <>
                          <MemberBar confirmed={a.confirmed} total={a.members} />
                          <p className="mt-1.5 text-[13px] text-ink-soft">{a.confirmed} of {a.members} group members confirmed</p>
                        </>
                      ) : (
                        <p className="text-[13px] text-ink-mute">Group progress appears once you're in a group.</p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <a href={a.oneDriveLink} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                        <ExternalLink size={16} /> Open OneDrive link
                      </a>
                      {a.myConfirmed ? (
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-ok-700">
                          <CheckCircle2 size={17} /> You confirmed on {fmtDate(a.myConfirmedAt)}
                        </p>
                      ) : (
                        <button className="btn btn-primary" disabled={!data.hasGroup} onClick={() => setConfirming(a)}
                          title={data.hasGroup ? undefined : 'Join or create a group first'}>
                          <CheckCircle2 size={16} /> Confirm submission
                        </button>
                      )}
                      {data.hasGroup && (
                        <button className="btn btn-ghost sm:ml-auto" onClick={() => toggleDetail(a.id)} aria-expanded={Boolean(detail)}>
                          Teammates <ChevronDown size={16} className={`transition-transform ${detail ? 'rotate-180' : ''}`} />
                        </button>
                      )}
                    </div>

                    {detail && (
                      <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                        {detail.students.map((s) => (
                          <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                            <Avatar name={s.name} done={Boolean(s.confirmedAt)} />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}{s.id === user.id && ' (you)'}</span>
                            {s.confirmedAt ? <Badge tone="ok">Confirmed {fmtDate(s.confirmedAt)}</Badge> : <Badge>Waiting</Badge>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <SubmitConfirm assignment={confirming} open={Boolean(confirming)} onClose={() => setConfirming(null)} onDone={onConfirmed} />
    </>
  );
}
