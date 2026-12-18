import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { supabase } from '../lib/supabase';
import { useToast } from '../components/Toast';
import { btnPrimary, inputCls } from '../components/ui';
import { errMsg } from '../lib/api';

export default function ResetPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') setReady(true); });
    supabase.auth.getSession().then(({ data: s }) => { if (s.session) setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) { toast.error('Password must be at least 8 characters.'); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      toast.success('Password updated. Please sign in.');
      navigate('/login');
    } catch (err) { toast.error(errMsg(err)); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-semibold">Set a new password</h1>
        {!ready && <p className="text-sm text-slate-500">Open this page from the link in your reset email.</p>}
        <input className={inputCls} type="password" placeholder="New password (min 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!ready} />
        <button className={`${btnPrimary} w-full`} disabled={!ready || busy}>{busy ? 'Saving…' : 'Update password'}</button>
      </form>
    </div>
  );
}