import { Crown, Users } from 'lucide-react';
import { useFetch } from '../../lib/useFetch.js';
import { EmptyState, ErrorState, PageHeader, PageLoader } from '../../components/ui.jsx';
import { Avatar, ProgressBar } from '../../components/Progress.jsx';

export default function Groups() {
  const { data, error, loading, reload } = useFetch('/groups');
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader title="Groups" subtitle="Everyone who has formed a group, and how far along they are." />
      {data.groups.length === 0 ? (
        <EmptyState icon={Users} title="No groups yet">Students create groups from their dashboard. They'll appear here.</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.groups.map((g) => (
            <li key={g.id} className="panel p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="truncate text-lg font-bold">{g.name}</h2>
                <span className="text-sm text-ink-mute">{g.members.length} members</span>
              </div>
              <div className="mt-3">
                <ProgressBar value={g.progress.confirmed} max={g.progress.total} label={`${g.name} completion`} />
                <p className="mt-1.5 text-[13px] text-ink-soft">{g.progress.completed} of {g.progress.assignments} assignments complete · {g.progress.pct}% of confirmations</p>
              </div>
              <ul className="mt-4 space-y-2">
                {g.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2.5">
                    <Avatar name={m.name} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.name}</span>
                    {m.isOwner && <Crown size={14} className="text-warn-500" aria-label="Owner" />}
                    <span className="text-[13px] text-ink-mute">{m.studentId}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
