import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Field, Spinner } from '../components/ui.jsx';
import AuthShell from './AuthShell.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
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
      const user = await login(form);
      navigate(user.role === 'admin' ? '/admin' : '/app', { replace: true });
    } catch (err) {
      setError(err.message);
      setFields(err.fields);
    } finally {
      setBusy(false);
    }
  };

  const demo = (email) => setForm({ email, password: 'password123' });

  return (
    <AuthShell
      title="Sign in"
      subtitle="Pick up where your group left off."
      footer={<>New here? <Link className="font-semibold text-brand-600 hover:underline" to="/register">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={fields.email} required />
        <Field label="Password" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} error={fields.password} required />
        {error && !Object.keys(fields).length && (
          <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</p>
        )}
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy && <Spinner />} Sign in
        </button>
      </form>

  
    </AuthShell>
  );
}
