import { Bell, Trash2, CheckCheck } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { markAllRead, clearNotifications } from '../services/actions';
import { ago } from '../utils/format';

export default function Notifications() {
  const list = useStore((s) => s.notifications);
  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-2"><h1 className="text-2xl font-extrabold flex-1">Notifications</h1>
        <button className="btn-ghost btn-sm" onClick={markAllRead}><CheckCheck className="w-4 h-4" /> Mark all read</button>
        <button className="btn-ghost btn-sm" onClick={clearNotifications}><Trash2 className="w-4 h-4" /> Clear</button></div>
      {list.length ? list.map((n) => (
        <div key={n.id} className={`panel p-4 flex gap-3 ${n.read ? 'opacity-70' : 'border-void/30'}`}>
          <Bell className={`w-4 h-4 mt-1 ${n.kind === 'achievement' ? 'text-void' : n.kind === 'limit' ? 'text-red-400' : 'text-emerald'}`} />
          <div className="flex-1"><div className="font-semibold">{n.title}</div><p className="text-sm text-muted">{n.body}</p></div>
          <span className="text-xs text-muted shrink-0">{ago(n.ts)}</span>
        </div>
      )) : <p className="panel p-6 text-center text-muted">You’re all caught up.</p>}
    </div>
  );
}
