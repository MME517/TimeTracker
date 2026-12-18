import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import { isStaff, useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { api, errMsg } from '../lib/api';
import { btnPrimary, inputCls } from '../components/ui';

export default function Login() {
  const { session, signIn } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (session && isStaff(session)) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await signIn(email, password); }
    catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  }

  async function forgot() {
    if (!email) { setError('Enter your email first, then click "Forgot password?".'); return; }
    try {
      await api.post('/auth/forgot-password', { email });
      toast.success('If that email exists, a reset link has been sent.');
    } catch (err) { setError(errMsg(err)); }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-indigo-600 text-xl font-bold text-white">T</div>
          <h1 className="text-xl font-semibold">TimeTracker Admin</h1>
          <p className="text-sm text-slate-500">Sign in with your admin or manager account</p>
        </div>
        <input className={inputCls} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputCls} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
        <button className={`${btnPrimary} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" onClick={forgot} className="w-full text-center text-sm text-indigo-600 hover:underline">Forgot password?</button>
      </form>
    </div>
  );
}