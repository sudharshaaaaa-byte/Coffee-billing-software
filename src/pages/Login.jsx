import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Coffee } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { Field, Input } from '../components/ui/Field.jsx';
import { InlineError } from '../components/ui/States.jsx';
import { useAuth } from '../context/auth.js';

export default function Login() {
  const { user, login, sessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to={location.state?.from || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Enter your email and password');
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-cream-100 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid size-12 place-items-center rounded-xl bg-brand-600 text-white">
            <Coffee size={24} />
          </span>
          <h1 className="text-xl font-semibold tracking-tight">CoffeeShop POS</h1>
          <p className="mt-1 text-sm text-roast-500">Sign in to start billing</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-cream-200 bg-white p-6 shadow-sm" noValidate>
          {sessionMessage && !error && <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">{sessionMessage}</p>}
          <InlineError>{error}</InlineError>
          <Field label="Email">
            <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          <Field label="Password">
            <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </form>
      </div>
    </div>
  );
}
