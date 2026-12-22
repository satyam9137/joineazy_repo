import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { toLocalInput } from '../../lib/format.js';
import { Field, PageLoader, Spinner } from '../../components/ui.jsx';

const blank = { title: '', description: '', dueDate: '', oneDriveLink: '', assignTo: 'all', groupIds: [] };

export default function AssignmentForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const groups = useFetch('/groups');
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editing) return;
    api.get(`/assignments/${id}`)
      .then(({ assignment: a, groups: g }) =>
        setForm({
          title: a.title, description: a.description, dueDate: toLocalInput(a.dueDate), oneDriveLink: a.oneDriveLink,
          assignTo: a.assignTo, groupIds: a.assignTo === 'groups' ? g.map((x) => x.id) : [],
        }))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, editing]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleGroup = (gid) =>
    setForm((f) => ({ ...f, groupIds: f.groupIds.includes(gid) ? f.groupIds.filter((x) => x !== gid) : [...f.groupIds, gid] }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const payload = { ...form, dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : '', groupIds: form.assignTo === 'groups' ? form.groupIds : [] };
      const res = editing ? await api.put(`/assignments/${id}`, payload) : await api.post('/assignments', payload);
      toast.success(editing ? 'Assignment updated' : 'Assignment posted');
      navigate(`/admin/assignments/${res.assignment.id}`);
    } catch (err) {
      setError(err.message);
      setFields(err.fields);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <>
      <Link to="/admin/assignments" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft size={15} /> Assignments</Link>
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">{editing ? 'Edit assignment' : 'New assignment'}</h1>

      <form onSubmit={submit} className="panel max-w-2xl space-y-5 p-4 sm:p-6" noValidate>
        <Field label="Title" value={form.title} onChange={set('title')} error={fields.title} required />
        <Field as="textarea" rows={4} label="Description" hint="What should students submit, and in what format?" value={form.description} onChange={set('description')} error={fields.description} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Due date and time" type="datetime-local" value={form.dueDate} onChange={set('dueDate')} error={fields.dueDate} required />
          <Field label="OneDrive submission link" type="url" placeholder="https://onedrive.live.com/…" value={form.oneDriveLink} onChange={set('oneDriveLink')} error={fields.oneDriveLink} required />
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Who receives it</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[['all', 'Every group', 'All current and future groups'], ['groups', 'Specific groups', 'Choose which groups']].map(([v, title, sub]) => (
              <label key={v} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${form.assignTo === v ? 'border-brand-500 bg-brand-50' : 'border-line'}`}>
                <input type="radio" name="assignTo" className="mt-1 accent-brand-600" checked={form.assignTo === v} onChange={() => setForm((f) => ({ ...f, assignTo: v }))} />
                <span><span className="block text-[15px] font-semibold">{title}</span><span className="text-[13px] text-ink-mute">{sub}</span></span>
              </label>
            ))}
          </div>

          {form.assignTo === 'groups' && (
            <div className="mt-3">
              {groups.loading ? <p className="text-sm text-ink-mute">Loading groups…</p> : groups.data?.groups.length ? (
                <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                  {groups.data.groups.map((g) => (
                    <li key={g.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-black/[0.03]">
                        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={form.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} />
                        <span className="flex-1 text-[15px] font-semibold">{g.name}</span>
                        <span className="text-[13px] text-ink-mute">{g.members.length} members</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-lg bg-warn-50 p-3 text-sm text-warn-700">No groups exist yet. Students need to create groups first, or choose “Every group”.</p>}
              {fields.groupIds && <p className="mt-1.5 text-[13px] text-bad-700">{fields.groupIds}</p>}
            </div>
          )}
        </fieldset>

        {error && !Object.keys(fields).length && <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</p>}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to="/admin/assignments" className="btn btn-secondary">Cancel</Link>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} {editing ? 'Save changes' : 'Post assignment'}</button>
        </div>
      </form>
    </>
  );
}
