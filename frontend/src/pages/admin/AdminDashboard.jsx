import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ClipboardList, Plus, UserX, Users } from 'lucide-react';
import { useFetch } from '../../lib/useFetch.js';
import { ErrorState, PageHeader, Skeleton } from '../../components/ui.jsx';
import { ProgressBar } from '../../components/Progress.jsx';

const STATUS = [
  { key: 'complete', label: 'All confirmed', color: '#12A072' },
  { key: 'partial', label: 'Partly confirmed', color: '#2F55E0' },
  { key: 'notStarted', label: 'Not started', color: '#CBD0DA' },
];

function Stat({ icon: Icon, label, value, note, to }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft"><Icon size={16} aria-hidden /> {label}</div>
      <p className="mt-2 font-display text-3xl font-bold">{value}</p>
      {note && <p className="mt-0.5 text-[13px] text-ink-mute">{note}</p>}
    </>
  );
  return to ? <Link to={to} className="panel p-4 transition-colors hover:border-brand-500">{body}</Link> : <div className="panel p-4">{body}</div>;
}

export default function AdminDashboard() {
  const { data, error, loading, reload } = useFetch('/analytics/overview');
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="How every group is doing across your assignments."
        action={<Link to="/admin/assignments/new" className="btn btn-primary"><Plus size={17} /> New assignment</Link>}
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat icon={ClipboardList} label="Assignments" value={data.totals.assignments} note={`${data.totals.overdueAssignments} past due`} to="/admin/assignments" />
            <Stat icon={Users} label="Groups" value={data.totals.groups} note={`${data.totals.students} students`} to="/admin/groups" />
            <Stat icon={AlertTriangle} label="Completion" value={`${data.completion.pct}%`} note={`${data.completion.confirmed} of ${data.completion.members} confirmations`} />
            <Stat icon={UserX} label="Not in a group" value={data.totals.ungroupedStudents} note="Can't confirm yet" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <section className="panel p-4 sm:p-5" aria-label="Completion by assignment">
              <h2 className="text-lg font-bold">Completion by assignment</h2>
              <p className="text-[13px] text-ink-mute">Share of students who confirmed</p>
              {data.assignments.length === 0 ? (
                <p className="py-12 text-center text-sm text-ink-soft">Create an assignment to see completion here.</p>
              ) : (
                <div className="mt-4 h-64" role="img" aria-label="Bar chart of confirmation percentage per assignment">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.assignments.map((a) => ({ ...a, short: a.title.length > 14 ? `${a.title.slice(0, 13)}…` : a.title }))} margin={{ left: -18, right: 8 }}>
                      <CartesianGrid vertical={false} stroke="#E2E5EB" />
                      <XAxis dataKey="short" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#6B7589' }} interval={0} />
                      <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#6B7589' }} />
                      <Tooltip cursor={{ fill: 'rgba(0,0,0,.04)' }} formatter={(v, _n, p) => [`${v}% (${p.payload.confirmed}/${p.payload.members})`, 'Confirmed']} labelFormatter={(_l, p) => p?.[0]?.payload.title} />
                      <Bar dataKey="pct" radius={[6, 6, 0, 0]} maxBarSize={44}>
                        {data.assignments.map((a) => <Cell key={a.id} fill={a.pct === 100 ? '#12A072' : '#2F55E0'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="panel p-4 sm:p-5" aria-label="Group status">
              <h2 className="text-lg font-bold">Group status</h2>
              <p className="text-[13px] text-ink-mute">Across every assignment a group received</p>
              <div className="relative mx-auto mt-2 h-44 w-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={STATUS.map((s) => ({ name: s.label, value: data.completion.groupStatus[s.key] }))} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
                      {STATUS.map((s) => <Cell key={s.key} fill={s.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {STATUS.map((s) => (
                  <li key={s.key} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                    <span className="flex-1 text-ink-soft">{s.label}</span>
                    <span className="font-semibold">{data.completion.groupStatus[s.key]}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="panel mt-6" aria-label="Group performance">
            <h2 className="border-b border-line px-4 py-3.5 text-lg font-bold sm:px-5">Group performance</h2>
            {data.groups.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-soft">No groups have received assignments yet.</p>
            ) : (
              <ol className="divide-y divide-line">
                {data.groups.map((g, i) => (
                  <li key={g.id} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 px-4 py-3 sm:grid-cols-[auto_1fr_200px_auto] sm:px-5">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-black/[0.05] text-xs font-bold text-ink-soft">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{g.name}</p>
                      <p className="text-[13px] text-ink-mute">{g.completed} of {g.assignments} assignments fully confirmed</p>
                    </div>
                    <div className="col-span-2 sm:col-span-1"><ProgressBar value={g.confirmed} max={g.members} label={`${g.name} completion`} /></div>
                    <span className="hidden w-12 text-right font-display font-bold sm:block">{g.pct}%</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </>
  );
}
