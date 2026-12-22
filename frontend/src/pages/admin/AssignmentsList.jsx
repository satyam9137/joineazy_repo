import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { dueInfo, fmtDateTime } from '../../lib/format.js';
import { Badge, EmptyState, ErrorState, Modal, PageHeader, PageLoader, Spinner } from '../../components/ui.jsx';
import { ProgressBar } from '../../components/Progress.jsx';

export default function AssignmentsList() {
  const toast = useToast();
  const { data, error, loading, reload } = useFetch('/assignments');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/assignments/${deleting.id}`);
      toast.success('Assignment deleted');
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <>
      <PageHeader title="Assignments" subtitle="Create, edit and track what you've posted."
        action={<Link to="/admin/assignments/new" className="btn btn-primary"><Plus size={17} /> New assignment</Link>} />

      {loading ? <PageLoader /> : data.assignments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments yet"
          action={<Link to="/admin/assignments/new" className="btn btn-primary"><Plus size={17} /> Create the first one</Link>}>
          Post an assignment with its OneDrive link and choose who receives it.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {data.assignments.map((a) => {
            const s = a.stats;
            const due = dueInfo(a.dueDate);
            const all = s.members > 0 && s.confirmed === s.members;
            return (
              <li key={a.id} className="panel p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/admin/assignments/${a.id}`} className="text-xl font-bold hover:text-brand-600">{a.title}</Link>
                    <p className="mt-0.5 text-sm text-ink-mute">
                      Due {fmtDateTime(a.dueDate)} · {a.assignTo === 'all' ? 'All groups' : `${s.groupsTotal} selected group${s.groupsTotal === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <Badge tone={all ? 'ok' : due.tone}>{all ? 'All confirmed' : due.label}</Badge>
                </div>

                <div className="mt-4">
                  <ProgressBar value={s.confirmed} max={s.members} label={`${a.title} confirmations`} />
                  <p className="mt-1.5 text-[13px] text-ink-soft">
                    {s.groupsComplete} of {s.groupsTotal} groups complete · {s.confirmed} of {s.members} students confirmed
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={`/admin/assignments/${a.id}`} className="btn btn-secondary btn-sm">View progress</Link>
                  <Link to={`/admin/assignments/${a.id}/edit`} className="btn btn-ghost btn-sm"><Pencil size={14} /> Edit</Link>
                  <button className="btn btn-ghost btn-sm text-bad-700" onClick={() => setDeleting(a)}><Trash2 size={14} /> Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete this assignment?"
        footer={<>
          <button className="btn btn-secondary" onClick={() => setDeleting(null)}>Keep it</button>
          <button className="btn btn-danger" onClick={remove} disabled={busy}>{busy && <Spinner />} Delete assignment</button>
        </>}>
        <p className="text-[15px] text-ink-soft">“{deleting?.title}” and every student confirmation for it will be permanently removed.</p>
      </Modal>
    </>
  );
}
