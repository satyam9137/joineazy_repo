import { useState } from 'react';
import { Crown, LogOut, UserMinus, UserPlus, Users } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { ErrorState, Field, Modal, PageHeader, PageLoader, Spinner } from '../../components/ui.jsx';
import { Avatar, ProgressBar } from '../../components/Progress.jsx';

export default function MyGroup() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useFetch('/groups/me');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');
  const [leaving, setLeaving] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { group, maxGroupSize } = data;
  const isOwner = group?.ownerId === user.id;

  const run = (key, fn, success) => async (e) => {
    e?.preventDefault();
    setBusy(key);
    setFormError('');
    try {
      await fn();
      if (success) toast.success(success);
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const create = run('create', async () => {
    const d = await api.post('/groups', { name });
    setData({ ...data, group: d.group });
    setName('');
  }, 'Group created');

  const add = run('add', async () => {
    const d = await api.post('/groups/me/members', { identifier });
    setData({ ...data, group: d.group });
    setIdentifier('');
  }, 'Member added');

  const remove = (m) =>
    run(`rm-${m.id}`, async () => {
      const d = await api.del(`/groups/me/members/${m.id}`).then(() => api.get('/groups/me'));
      setData(d);
    }, `${m.name} removed`)();

  const leave = run('leave', async () => {
    await api.post('/groups/me/leave');
    setLeaving(false);
    setData({ ...data, group: null });
  }, 'You left the group');

  if (!group) {
    return (
      <>
        <PageHeader title="Create your group" subtitle="Name it now, add teammates right after." />
        <form onSubmit={create} className="panel max-w-lg space-y-4 p-5 sm:p-6">
          <Field label="Group name" placeholder="e.g. Team Atlas" value={name} onChange={(e) => setName(e.target.value)} error={formError} required />
          <button className="btn btn-primary" disabled={busy === 'create'}>
            {busy === 'create' ? <Spinner /> : <Users size={17} />} Create group
          </button>
        </form>
      </>
    );
  }

  const p = group.progress;
  return (
    <>
      <PageHeader
        title={group.name}
        subtitle={`${group.members.length} of ${maxGroupSize} members`}
        action={<button className="btn btn-secondary" onClick={() => setLeaving(true)}><LogOut size={16} /> Leave group</button>}
      />

      <section className="panel mb-6 p-4 sm:p-5" aria-label="Group progress">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-lg font-bold">Group progress</p>
          <p className="text-sm text-ink-soft">{p.completed} of {p.assignments} assignments fully confirmed</p>
        </div>
        <div className="mt-3"><ProgressBar value={p.confirmed} max={p.total} label="Group confirmations" /></div>
        <p className="mt-1.5 text-[13px] text-ink-soft">{p.confirmed} of {p.total} member confirmations ({p.pct}%)</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="panel" aria-label="Members">
          <h2 className="border-b border-line px-4 py-3.5 text-lg font-bold sm:px-5">Members</h2>
          <ul className="divide-y divide-line">
            {group.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Avatar name={m.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-[15px] font-semibold">
                    {m.name}{m.id === user.id && <span className="font-normal text-ink-mute">(you)</span>}
                    {m.isOwner && <Crown size={14} className="shrink-0 text-warn-500" aria-label="Group owner" />}
                  </p>
                  <p className="truncate text-[13px] text-ink-mute">{m.studentId} · {m.email}</p>
                </div>
                {isOwner && m.id !== user.id && (
                  <button className="btn btn-ghost btn-sm text-bad-700" onClick={() => remove(m)} disabled={busy === `rm-${m.id}`} aria-label={`Remove ${m.name}`}>
                    <UserMinus size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {isOwner ? (
          <form onSubmit={add} className="panel h-fit space-y-4 p-4 sm:p-5">
            <h2 className="text-lg font-bold">Add a member</h2>
            <Field label="Student email or ID" placeholder="STU1006 or sana@college.edu" value={identifier} onChange={(e) => setIdentifier(e.target.value)} hint="They must be registered and not in another group." required />
            <button className="btn btn-primary w-full" disabled={busy === 'add' || group.members.length >= maxGroupSize}>
              {busy === 'add' ? <Spinner /> : <UserPlus size={17} />} Add to group
            </button>
            {group.members.length >= maxGroupSize && <p className="text-[13px] text-ink-mute">Your group is full.</p>}
          </form>
        ) : (
          <p className="panel h-fit p-4 text-sm text-ink-soft sm:p-5">Only the group owner can add or remove members.</p>
        )}
      </div>

      <Modal open={leaving} onClose={() => setLeaving(false)} title="Leave this group?"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setLeaving(false)}>Stay</button>
          <button className="btn btn-danger" onClick={leave} disabled={busy === 'leave'}>{busy === 'leave' && <Spinner />} Leave group</button>
        </>}>
        <p className="text-[15px] text-ink-soft">
          {group.members.length === 1 ? 'You are the only member, so the group will be deleted.' : isOwner ? 'Ownership will pass to the longest-standing member.' : 'You can join or create another group afterwards.'}
        </p>
      </Modal>
    </>
  );
}
