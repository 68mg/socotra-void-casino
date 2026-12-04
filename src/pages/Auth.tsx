import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, LogOut } from 'lucide-react';
import { supabase, isOnline } from '../services/supabase';
import { useOnlineSession } from '../services/session';
import { patch, sanitizeName } from '../services/actions';
import { toast } from '../components/Toast';
import { Pixel } from '../components/Pixel';

function OfflineNote() {
  return (
    <div className="panel-2 p-4 text-sm space-y-2">
      <p><b>No account needed to practise.</b> Every game is free in Practice mode, and your progress is saved in this browser.</p>
      <p className="text-muted">Accounts for depositing and withdrawing EarthMC Gold open with the Socotra Bank.</p>
      <Link to="/profile" className="btn-void btn-sm">Choose a username</Link>
    </div>
  );
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const session = useOnlineSession();
  const nav = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    toast('Welcome back!', 'success');
    nav('/');
  }
  return (
    <div className="max-w-md mx-auto space-y-4 py-6">
      <div className="text-center"><Pixel name="logo" size={56} className="mx-auto" /><h1 className="text-2xl font-extrabold mt-2">Log in</h1><p className="text-sm text-muted">Never use your Minecraft or Microsoft password here.</p></div>
      {!isOnline() ? <OfflineNote /> : session.user ? (
        <div className="panel p-5 space-y-3 text-center"><p>Signed in as <b>{session.user.email}</b></p><button className="btn-ghost" onClick={() => void supabase!.auth.signOut()}><LogOut className="w-4 h-4" /> Sign out</button></div>
      ) : (
        <form className="panel p-5 space-y-3" onSubmit={submit}>
          <label className="block"><span className="label">Email</span><input className="input mt-1" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block"><span className="label">Password</span><input className="input mt-1" type="password" autoComplete="current-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="btn-void w-full" disabled={busy}><LogIn className="w-4 h-4" /> Log in</button>
          <p className="text-sm text-muted text-center">New here? <Link to="/register" className="underline">Create an account</Link></p>
        </form>
      )}
    </div>
  );
}

export function Register() {
  const [form, setForm] = useState({ email: '', password: '', username: '', age: false, terms: false });
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const username = sanitizeName(form.username);
    if (username.length < 3) return toast('Username must be 3–16 letters, numbers or underscores.', 'error');
    if (form.password.length < 10) return toast('Use a password of at least 10 characters.', 'error');
    if (!form.age || !form.terms) return toast('Please confirm your age and accept the terms.', 'error');
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.signUp({ email: form.email.trim(), password: form.password, options: { data: { username } } });
    setBusy(false);
    if (error) return toast(error.message, 'error');
    patch((s) => ({ ...s, profile: { ...s.profile, username } }));
    toast('Check your email to confirm your account.', 'success');
  }
  return (
    <div className="max-w-md mx-auto space-y-4 py-6">
      <div className="text-center"><Pixel name="shulker" size={48} className="mx-auto" /><h1 className="text-2xl font-extrabold mt-2">Create an account</h1><p className="text-sm text-muted">Optional. Free. No payment details, ever.</p></div>
      {!isOnline() ? <OfflineNote /> : (
        <form className="panel p-5 space-y-3" onSubmit={submit}>
          <label className="block"><span className="label">Username</span><input className="input mt-1" required maxLength={16} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
          <label className="block"><span className="label">Email</span><input className="input mt-1" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label className="block"><span className="label">Password (10+ characters, not your Minecraft password)</span><input className="input mt-1" type="password" autoComplete="new-password" required minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={form.age} onChange={(e) => setForm({ ...form, age: e.target.checked })} /> I am 18 or older.</label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} /> I accept the <Link to="/terms" className="underline">Terms</Link> and understand Gold has no real value.</label>
          <button className="btn-void w-full" disabled={busy}><UserPlus className="w-4 h-4" /> Create account</button>
        </form>
      )}
    </div>
  );
}
