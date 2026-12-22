import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import AuthShell from './AuthShell.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('student');
  const [form, setForm] = useState({ name: '', email: '', studentId: '', password: '', adminCode: '' });
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const user = await register({ ...form, role });
      navigate(user.role === 'admin' ? '/admin' : '/app', { replace: true });
    } catch (err) {
      setError(err.message);
      setFields(err.fields);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Students form groups. Professors post and track assignments."
      footer={<>Already registered? <Link className="font-semibold text-brand-600 hover:underline" to="/login">Sign in</Link></>}
    >
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-black/[0.06] p-1" role="radiogroup" aria-label="Account type">
        {[['student', "I'm a student"], ['admin', "I'm a professor"]].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => setRole(value)}
            className={`rounded-md py-2 text-sm font-semibold transition-colors ${role === value ? 'bg-white shadow-sm' : 'text-ink-soft'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Full name" autoComplete="name" value={form.name} onChange={set('name')} error={fields.name} required />
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={fields.email} required />
        {role === 'student' ? (
          <Field label="Student ID" hint="Teammates can add you with this or your email." value={form.studentId} onChange={set('studentId')} error={fields.studentId} required />
        ) : (
          <Field label="Professor access code" hint="Provided by your institution." value={form.adminCode} onChange={set('adminCode')} error={fields.adminCode} required />
        )}
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters." value={form.password} onChange={set('password')} error={fields.password} required />
        {error && !Object.keys(fields).length && (
          <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</p>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy && <Spinner />} Create account
        </button>
      </form>
    </AuthShell>
  );
}
