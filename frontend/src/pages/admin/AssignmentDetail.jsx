import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ExternalLink, Pencil, Search } from 'lucide-react';
import { useFetch } from '../../lib/useFetch.js';
import { dueInfo, fmtDate, fmtDateTime } from '../../lib/format.js';
import { Badge, EmptyState, ErrorState, PageLoader } from '../../components/ui.jsx';
import { Avatar, MemberBar } from '../../components/Progress.jsx';

export default function AssignmentDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch(`/assignments/${id}`);
  const [tab, setTab] = useState('groups');
  const [open, setOpen] = useState({});
  const [q, setQ] = useState('');

  const rows = useMemo(
    () => (data?.groups ?? []).flatMap((g) => g.students.map((s) => ({ ...s, group: g.name }))),
    [data]
  );

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { assignment: a, groups } = data;
  const confirmed = rows.filter((r) => r.confirmedAt).length;
  const doneGroups = groups.filter((g) => g.complete).length;
  const due = dueInfo(a.dueDate);
  const filtered = rows.filter((r) => `${r.name} ${r.studentId} ${r.group}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <Link to="/admin/assignments" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft size={15} /> Assignments</Link>

      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{a.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
            Due {fmtDateTime(a.dueDate)} <Badge tone={due.tone}>{due.label}</Badge>
          </p>
          {a.description && <p className="mt-3 max-w-prose text-[15px] leading-relaxed text-ink-soft">{a.description}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <a href={a.oneDriveLink} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><ExternalLink size={14} /> OneDrive</a>
          <Link to={`/admin/assignments/${a.id}/edit`} className="btn btn-secondary btn-sm"><Pencil size={14} /> Edit</Link>
        </div>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
        <div className="panel p-4"><p className="text-sm font-semibold text-ink-soft">Groups complete</p><p className="mt-1 font-display text-3xl font-bold">{doneGroups}<span className="text-lg text-ink-mute"> / {groups.length}</span></p></div>
        <div className="panel p-4"><p className="text-sm font-semibold text-ink-soft">Students confirmed</p><p className="mt-1 font-display text-3xl font-bold">{confirmed}<span className="text-lg text-ink-mute"> / {rows.length}</span></p></div>
      </div>

      <div className="mb-4 inline-flex rounded-lg bg-black/[0.06] p-1" role="tablist">
        {[['groups', 'By group'], ['students', 'By student']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${tab === k ? 'bg-white shadow-sm' : 'text-ink-soft'}`}>{label}</button>
        ))}
      </div>

      {groups.length === 0 ? (
        <EmptyState title="No groups receive this yet">Groups appear here once students form them{a.assignTo === 'groups' ? ' and you select them for this assignment' : ''}.</EmptyState>
      ) : tab === 'groups' ? (
        <ul className="space-y-3">
          {groups.map((g) => (
            <li key={g.id} className="panel">
              <button className="flex w-full items-center gap-3 p-4 text-left sm:px-5" onClick={() => setOpen((s) => ({ ...s, [g.id]: !s[g.id] }))} aria-expanded={Boolean(open[g.id])}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-semibold">{g.name}</p>
                    {g.complete ? <Badge tone="ok">Complete</Badge> : <span className="text-[13px] text-ink-soft">{g.confirmed} of {g.members}</span>}
                  </div>
                  <div className="mt-2"><MemberBar students={g.students} /></div>
                </div>
                <ChevronDown size={18} className={`shrink-0 text-ink-mute transition-transform ${open[g.id] ? 'rotate-180' : ''}`} />
              </button>
              {open[g.id] && (
                <ul className="divide-y divide-line border-t border-line">
                  {g.students.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                      <Avatar name={s.name} done={Boolean(s.confirmedAt)} />
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.name}</p><p className="text-[13px] text-ink-mute">{s.studentId}</p></div>
                      {s.confirmedAt ? <Badge tone="ok">Confirmed {fmtDate(s.confirmedAt)}</Badge> : <Badge>Pending</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel">
          <div className="relative border-b border-line p-3">
            <Search size={16} className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-ink-mute" aria-hidden />
            <input className="input !pl-9" placeholder="Search by name, ID or group" aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {filtered.length === 0 ? <p className="p-8 text-center text-sm text-ink-soft">No students match “{q}”.</p> : (
            <ul className="divide-y divide-line">
              {filtered.map((s) => (
                <li key={s.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[auto_1fr_160px_auto] sm:px-5">
                  <Avatar name={s.name} done={Boolean(s.confirmedAt)} />
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{s.name}</p><p className="truncate text-[13px] text-ink-mute">{s.studentId} <span className="sm:hidden">· {s.group}</span></p></div>
                  <p className="hidden truncate text-sm text-ink-soft sm:block">{s.group}</p>
                  {s.confirmedAt ? <Badge tone="ok">Confirmed {fmtDate(s.confirmedAt)}</Badge> : <Badge>Pending</Badge>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
