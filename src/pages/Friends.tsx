import { useState } from 'react';
import { UserPlus, Ban, Trash2 } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { PixelAvatar } from '../components/Pixel';
import { patch, sanitizeName } from '../services/actions';
import { toast } from '../components/Toast';
import { isOnline } from '../services/supabase';
import { ago } from '../utils/format';

export default function Friends() {
  const friends = useStore((s) => s.friends);
  const blocked = useStore((s) => s.blocked);
  const me = useStore((s) => s.profile.username);
  const [name, setName] = useState('');
  const add = () => {
    const n = sanitizeName(name);
    if (n.length < 3 || n === me) return toast('Enter a valid username (3–16 letters, numbers, underscores).', 'error');
    if (blocked.includes(n)) return toast('Unblock this player first.', 'error');
    if (friends.some((f) => f.name === n)) return toast('Already on your list.', 'info');
    patch((s) => ({ ...s, friends: [...s.friends, { name: n, since: Date.now() }] }));
    setName('');
    toast(`${n} added`, 'success');
  };
  return (
    <div className="space-y-6 max-w-3xl">
      <div><h1 className="text-2xl font-extrabold">Friends</h1><p className="text-sm text-muted">{isOnline() ? 'Friend requests are delivered through the online backend.' : 'Your friends and block lists are saved on this device.'}</p></div>
      <div className="panel p-4 flex gap-2"><input className="input" placeholder="Username" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Friend username" /><button className="btn-void" onClick={add}><UserPlus className="w-4 h-4" /> Add</button></div>
      <section className="panel p-4"><h2 className="font-bold mb-3">Friends ({friends.length})</h2>
        {friends.length ? <ul className="space-y-2">{friends.map((f) => (
          <li key={f.name} className="flex items-center gap-3"><PixelAvatar seed={f.name} size={32} /><span className="flex-1 font-semibold">{f.name}<span className="block text-xs text-muted font-normal">friends since {ago(f.since)}</span></span>
            <button className="btn-ghost btn-sm" onClick={() => patch((s) => ({ ...s, friends: s.friends.filter((x) => x.name !== f.name) }))} aria-label={`Remove ${f.name}`}><Trash2 className="w-4 h-4" /></button>
            <button className="btn-ghost btn-sm" onClick={() => patch((s) => ({ ...s, friends: s.friends.filter((x) => x.name !== f.name), blocked: [...s.blocked, f.name] }))}><Ban className="w-4 h-4" /> Block</button></li>
        ))}</ul> : <p className="text-sm text-muted">No friends added yet.</p>}
      </section>
      <section className="panel p-4"><h2 className="font-bold mb-3">Blocked players ({blocked.length})</h2>
        {blocked.length ? <ul className="space-y-2">{blocked.map((b) => <li key={b} className="flex items-center gap-3"><PixelAvatar seed={b} size={28} /><span className="flex-1">{b}</span><button className="btn-ghost btn-sm" onClick={() => patch((s) => ({ ...s, blocked: s.blocked.filter((x) => x !== b) }))}>Unblock</button></li>)}</ul> : <p className="text-sm text-muted">Blocked players can’t message you or join your private rooms.</p>}
      </section>
    </div>
  );
}
