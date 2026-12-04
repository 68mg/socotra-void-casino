import { useMemo, useState } from 'react';
import { ShieldCheck, AlertTriangle, Database, Activity } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { patch, audit } from '../services/actions';
import { adminAdjust } from '../services/wallet';
import { GAMES, GAME_BY_ID } from '../games/catalog';
import { COSMETICS, SEASONS } from '../services/progression';
import { isOnline } from '../services/supabase';
import { useOnlineSession } from '../services/session';
import { uid } from '../services/store';
import { toast } from '../components/Toast';
import { StaffBank } from '../components/Bank';
import { dateTime, gold, num } from '../utils/format';
import type { StaffRole, Tournament } from '../types';

type Tab = 'overview' | 'bank' | 'players' | 'games' | 'tournaments' | 'announcements' | 'shop' | 'support' | 'reports' | 'audit' | 'system';
const ACCESS: Record<StaffRole, Tab[]> = {
  Owner: ['overview', 'bank', 'players', 'games', 'tournaments', 'announcements', 'shop', 'support', 'reports', 'audit', 'system'],
  Administrator: ['overview', 'bank', 'players', 'games', 'tournaments', 'announcements', 'shop', 'support', 'reports', 'audit', 'system'],
  Developer: ['overview', 'games', 'audit', 'system'],
  Moderator: ['overview', 'players', 'announcements', 'reports', 'tournaments'],
  'Support Staff': ['overview', 'support', 'reports'],
  Player: [],
};
const LABEL: Record<Tab, string> = { overview: 'Overview', bank: 'Socotra Bank', players: 'Players & wallets', games: 'Games', tournaments: 'Tournaments', announcements: 'Announcements', shop: 'Cosmetic shop', support: 'Support tickets', reports: 'Player reports', audit: 'Staff action history', system: 'System' };

export default function Admin() {
  const s = useStore((st) => st);
  const session = useOnlineSession();
  // Online, the role comes from the server (staff_roles); the database enforces it on every action too.
  const role: StaffRole = isOnline() ? session.role ?? 'Player' : s.admin.role;
  const tabs = ACCESS[role];
  const [tab, setTab] = useState<Tab>('overview');
  const active = tabs.includes(tab) ? tab : tabs[0];
  const totals = useMemo(() => Object.values(s.stats).reduce((a, g) => ({ plays: a.plays + g.plays, wagered: a.wagered + g.wagered, returned: a.returned + g.returned }), { plays: 0, wagered: 0, returned: 0 }), [s.stats]);

  // Players tab
  const [adj, setAdj] = useState({ amount: '', reason: '' });
  // Tournaments tab
  const [tf, setTf] = useState({ name: '', gameId: 'blackjack', kind: 'rounds' as Tournament['kind'], days: 7, reward: 'Exclusive “Champion” title', season: '' });
  // Announcements
  const [af, setAf] = useState({ title: '', body: '', pinned: false });
  const [replies, setReplies] = useState<Record<string, string>>({});

  if (!isOnline()) {
    return (
      <div className="panel p-8 text-center space-y-3 max-w-xl mx-auto">
        <ShieldCheck className="w-10 h-10 mx-auto text-void" />
        <h1 className="text-2xl font-extrabold">Staff only</h1>
        <p className="text-sm text-muted">Staff tools run on the Socotra online backend, where roles are assigned by the site owner and enforced by the server. They aren’t available from this device.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div><h1 className="text-2xl font-extrabold flex items-center gap-2"><ShieldCheck className="w-6 h-6 text-void" /> Administration</h1>
          <p className="text-sm text-muted">Role is loaded from staff_roles and enforced by database policies.</p></div>
      </div>
      {!tabs.length ? <div className="panel p-8 text-center text-muted">You don’t have staff access.</div> : (
        <>
          <div className="flex flex-wrap gap-1">{tabs.map((t) => <button key={t} className={`tab ${active === t ? 'tab-active' : ''}`} onClick={() => setTab(t)}>{LABEL[t]}</button>)}</div>

          {active === 'bank' && <StaffBank />}

          {active === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="panel p-4"><div className="label">Rounds (local)</div><div className="text-xl font-bold">{num(totals.plays)}</div></div>
                <div className="panel p-4"><div className="label">Observed RTP</div><div className="text-xl font-bold">{totals.wagered ? `${((totals.returned / totals.wagered) * 100).toFixed(2)}%` : '—'}</div></div>
                <div className="panel p-4"><div className="label">Open tickets</div><div className="text-xl font-bold">{s.admin.tickets.filter((t) => t.status === 'open').length}</div></div>
                <div className="panel p-4"><div className="label">Open reports</div><div className="text-xl font-bold">{s.admin.reports.filter((r) => r.status === 'open').length}</div></div>
              </div>
              <div className="grid md:grid-cols-3 gap-3">
                <div className="panel p-4"><div className="font-bold flex items-center gap-2 mb-2"><Database className="w-4 h-4" /> Database health</div><p className="text-sm">{isOnline() ? 'Supabase connected.' : 'No backend configured — running in offline demo mode with browser storage.'}</p><p className="text-xs text-muted mt-1">Local storage used: {(JSON.stringify(s).length / 1024).toFixed(1)} KB</p></div>
                <div className="panel p-4"><div className="font-bold flex items-center gap-2 mb-2"><AlertTriangle className="w-4 h-4 text-red-400" /> Security alerts</div>{s.admin.alerts.length ? <ul className="text-xs space-y-1 max-h-32 overflow-y-auto">{s.admin.alerts.slice(0, 20).map((a, i) => <li key={i}>{dateTime(a.ts)} — {a.message}</li>)}</ul> : <p className="text-sm text-muted">No alerts.</p>}</div>
                <div className="panel p-4"><div className="font-bold flex items-center gap-2 mb-2"><Activity className="w-4 h-4" /> Error monitoring</div>{s.admin.errors.length ? <ul className="text-xs space-y-1 max-h-32 overflow-y-auto">{s.admin.errors.slice(0, 20).map((e, i) => <li key={i} className="break-all">{dateTime(e.ts)} — {e.message}</li>)}</ul> : <p className="text-sm text-muted">No client errors captured.</p>}</div>
              </div>
            </div>
          )}

          {active === 'players' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="panel p-4 space-y-3">
                <h2 className="font-bold">Player management</h2>
                <div className="panel-2 p-3 text-sm flex justify-between items-center"><span><b>{s.profile.username}</b> · balance {gold(s.balance)}</span>
                  {s.admin.restricted.includes(s.profile.username) ? <button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, restricted: st.admin.restricted.filter((x) => x !== st.profile.username) } })); audit('Restriction lifted', s.profile.username); }}>Lift restriction</button>
                    : <button className="btn-danger btn-sm" onClick={() => { const reason = prompt('Reason for restriction?'); if (!reason || reason.length < 5) return toast('A reason is required.', 'error'); patch((st) => ({ ...st, admin: { ...st.admin, restricted: [...st.admin.restricted, st.profile.username] } })); audit('Account restricted', s.profile.username, reason); }}>Restrict</button>}
                </div>
                <p className="text-xs text-muted">{isOnline() ? 'Search players via the server.' : 'Offline mode has a single local player. With the backend, this lists every account (server-side, staff-only).'}</p>
              </div>
              <div className="panel p-4 space-y-3">
                <h2 className="font-bold">Wallet adjustment</h2>
                {['Owner', 'Administrator'].includes(role) ? (
                  <>
                    <input className="input" inputMode="numeric" placeholder="Amount (negative to deduct)" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value.replace(/[^\d-]/g, '') })} aria-label="Adjustment amount" />
                    <input className="input" placeholder="Reason (required, logged)" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} aria-label="Reason" />
                    <button className="btn-void" onClick={() => { const r = adminAdjust(s.profile.username, parseInt(adj.amount, 10), adj.reason); if (r.ok) { toast(`Balance now ${gold(r.value)}`, 'success'); setAdj({ amount: '', reason: '' }); } else toast(r.error, 'error'); }}>Apply adjustment</button>
                    <p className="text-xs text-muted">Every adjustment is recorded in the transaction history and the staff audit log. Game outcomes cannot be modified.</p>
                  </>
                ) : <p className="text-sm text-muted">Only Owners and Administrators can adjust balances.</p>}
              </div>
            </div>
          )}

          {active === 'games' && (
            <div className="panel p-4 overflow-x-auto">
              <p className="text-sm text-muted mb-3">Staff can enable/disable games and lower maximum bets. Odds and outcomes are fixed in code and cannot be changed here.</p>
              <table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-2">#</th><th>Game</th><th>Plays</th><th>Max bet override</th><th className="text-right">Available</th></tr></thead>
                <tbody>{GAMES.map((g) => {
                  const off = s.admin.disabledGames.includes(g.id);
                  return (
                    <tr key={g.id} className="border-t border-white/5"><td className="py-1.5 text-muted">{g.num}</td><td>{g.name}</td><td>{num(s.stats[g.id]?.plays ?? 0)}</td>
                      <td><input className="input py-1 w-32" inputMode="numeric" placeholder="default" defaultValue={s.admin.maxBetOverride[g.id] ?? ''} onBlur={(e) => { const v = parseInt(e.target.value, 10); patch((st) => { const m = { ...st.admin.maxBetOverride }; if (v > 0) m[g.id] = v; else delete m[g.id]; return { ...st, admin: { ...st.admin, maxBetOverride: m } }; }); audit(`Max bet for ${g.name} set to ${v > 0 ? v : 'default'}`); }} aria-label={`Max bet for ${g.name}`} /></td>
                      <td className="text-right"><button className={`btn-sm ${off ? 'btn-danger' : 'btn-emerald'}`} onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, disabledGames: off ? st.admin.disabledGames.filter((x) => x !== g.id) : [...st.admin.disabledGames, g.id] } })); audit(`${off ? 'Enabled' : 'Disabled'} ${g.name}`); }}>{off ? 'Disabled' : 'Enabled'}</button></td></tr>
                  );
                })}</tbody></table>
            </div>
          )}

          {active === 'tournaments' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="panel p-4 space-y-3">
                <h2 className="font-bold">Create tournament</h2>
                <input className="input" placeholder="Name e.g. Friday Blackjack Cup" value={tf.name} onChange={(e) => setTf({ ...tf, name: e.target.value })} aria-label="Tournament name" />
                <select className="input" value={tf.gameId} onChange={(e) => setTf({ ...tf, gameId: e.target.value })} aria-label="Game">{GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
                <select className="input" value={tf.kind} onChange={(e) => setTf({ ...tf, kind: e.target.value as Tournament['kind'] })} aria-label="Scoring"><option value="rounds">Most rounds (participation)</option><option value="score">Most wins</option><option value="best-multiplier">Best multiplier</option></select>
                <select className="input" value={tf.season} onChange={(e) => setTf({ ...tf, season: e.target.value })} aria-label="Season"><option value="">No seasonal theme</option>{SEASONS.map((x) => <option key={x.name}>{x.name}</option>)}</select>
                <label className="text-sm">Duration (days) <input className="input mt-1" type="number" min={1} max={60} value={tf.days} onChange={(e) => setTf({ ...tf, days: +e.target.value })} /></label>
                <input className="input" placeholder="Cosmetic reward" value={tf.reward} onChange={(e) => setTf({ ...tf, reward: e.target.value })} aria-label="Reward" />
                <button className="btn-void" onClick={() => { if (tf.name.trim().length < 3) return toast('Name required', 'error'); const t: Tournament = { id: uid(), name: tf.name.trim().slice(0, 60), gameId: tf.gameId, kind: tf.kind, season: tf.season || undefined, startsAt: Date.now(), endsAt: Date.now() + Math.max(1, tf.days) * 86400000, reward: tf.reward.slice(0, 80), createdBy: s.profile.username }; patch((st) => ({ ...st, admin: { ...st.admin, tournaments: [t, ...st.admin.tournaments] } })); audit(`Created tournament ${t.name}`); toast('Tournament created', 'success'); setTf({ ...tf, name: '' }); }}>Create</button>
              </div>
              <div className="panel p-4"><h2 className="font-bold mb-2">Existing</h2>{s.admin.tournaments.length ? s.admin.tournaments.map((t) => <div key={t.id} className="flex items-center justify-between text-sm border-t border-white/5 py-2"><span>{t.name} · {GAME_BY_ID[t.gameId]?.name}</span><button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, tournaments: st.admin.tournaments.filter((x) => x.id !== t.id) } })); audit(`Deleted tournament ${t.name}`); }}>Delete</button></div>) : <p className="text-sm text-muted">None.</p>}</div>
            </div>
          )}

          {active === 'announcements' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="panel p-4 space-y-3"><h2 className="font-bold">New announcement</h2>
                <input className="input" placeholder="Title" value={af.title} onChange={(e) => setAf({ ...af, title: e.target.value })} aria-label="Title" />
                <textarea className="input" rows={4} placeholder="Message" value={af.body} onChange={(e) => setAf({ ...af, body: e.target.value })} aria-label="Message" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={af.pinned} onChange={(e) => setAf({ ...af, pinned: e.target.checked })} /> Pin</label>
                <button className="btn-void" onClick={() => { if (af.title.trim().length < 3) return toast('Title required', 'error'); patch((st) => ({ ...st, admin: { ...st.admin, announcements: [{ id: uid(), ts: Date.now(), title: af.title.slice(0, 80), body: af.body.slice(0, 600), pinned: af.pinned }, ...st.admin.announcements] } })); audit(`Posted announcement “${af.title}”`); setAf({ title: '', body: '', pinned: false }); toast('Published', 'success'); }}>Publish</button></div>
              <div className="panel p-4"><h2 className="font-bold mb-2">Published</h2>{s.admin.announcements.map((a) => <div key={a.id} className="border-t border-white/5 py-2 text-sm flex gap-2"><div className="flex-1"><b>{a.title}</b><p className="text-muted">{a.body}</p></div><button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, announcements: st.admin.announcements.filter((x) => x.id !== a.id) } })); audit(`Removed announcement “${a.title}”`); }}>Remove</button></div>)}</div>
            </div>
          )}

          {active === 'shop' && (
            <div className="panel p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{COSMETICS.map((c) => { const off = s.admin.shopDisabled.includes(c.id); return <div key={c.id} className="panel-2 p-3 flex items-center justify-between text-sm"><span>{c.name} <span className="text-muted">· {c.cost} pts</span></span><button className={`btn-sm ${off ? 'btn-danger' : 'btn-emerald'}`} onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, shopDisabled: off ? st.admin.shopDisabled.filter((x) => x !== c.id) : [...st.admin.shopDisabled, c.id] } })); audit(`${off ? 'Listed' : 'Unlisted'} cosmetic ${c.name}`); }}>{off ? 'Hidden' : 'Listed'}</button></div>; })}</div>
          )}

          {active === 'support' && (
            <div className="space-y-2">{s.admin.tickets.length ? s.admin.tickets.map((t) => (
              <div key={t.id} className="panel p-4 space-y-2"><div className="flex justify-between"><b>{t.subject}</b><span className="chip bg-white/10">{t.status}</span></div><p className="text-sm text-muted">From {t.from} · {dateTime(t.ts)}</p><p className="text-sm">{t.body}</p>{t.reply && <p className="text-sm text-emerald">Reply: {t.reply}</p>}
                {t.status !== 'closed' && <div className="flex gap-2"><input className="input" placeholder="Reply" value={replies[t.id] ?? ''} onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })} aria-label="Reply" /><button className="btn-void btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, tickets: st.admin.tickets.map((x) => (x.id === t.id ? { ...x, reply: replies[t.id], status: 'answered' as const } : x)) } })); audit('Replied to ticket', t.from); }}>Reply</button><button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, tickets: st.admin.tickets.map((x) => (x.id === t.id ? { ...x, status: 'closed' as const } : x)) } })); audit('Closed ticket', t.from); }}>Close</button></div>}
              </div>)) : <p className="panel p-6 text-muted text-center">No support tickets.</p>}</div>
          )}

          {active === 'reports' && (
            <div className="space-y-2">{s.admin.reports.length ? s.admin.reports.map((r) => (
              <div key={r.id} className="panel p-4 flex flex-wrap items-center gap-3"><div className="flex-1"><b>{r.target}</b> reported by {r.reporter}<p className="text-sm text-muted">{r.reason}</p></div><span className="chip bg-white/10">{r.status}</span>
                {r.status === 'open' && <><button className="btn-danger btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, reports: st.admin.reports.map((x) => (x.id === r.id ? { ...x, status: 'actioned' as const } : x)) } })); audit('Report actioned', r.target, r.reason); }}>Action</button><button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, reports: st.admin.reports.map((x) => (x.id === r.id ? { ...x, status: 'dismissed' as const } : x)) } })); audit('Report dismissed', r.target); }}>Dismiss</button></>}</div>)) : <p className="panel p-6 text-muted text-center">No player reports.</p>}</div>
          )}

          {active === 'audit' && (
            <div className="panel p-4 overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-2">Time</th><th>Staff</th><th>Role</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
              <tbody>{s.admin.audit.map((a) => <tr key={a.id} className="border-t border-white/5"><td className="py-1.5 whitespace-nowrap text-muted pr-2">{dateTime(a.ts)}</td><td className="pr-2">{a.actor}</td><td className="pr-2">{a.role}</td><td className="pr-2">{a.action}</td><td className="pr-2">{a.target ?? ''}</td><td>{a.reason ?? ''}</td></tr>)}</tbody></table>
              {!s.admin.audit.length && <p className="text-sm text-muted py-3">No staff actions yet.</p>}</div>
          )}

          {active === 'system' && (
            <div className="panel p-4 space-y-3">
              <h2 className="font-bold">Maintenance mode</h2>
              <p className="text-sm text-muted">When on, players see the maintenance page and cannot place bets. Staff keep access.</p>
              <button className={s.admin.maintenance ? 'btn-danger' : 'btn-ghost'} onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, maintenance: !st.admin.maintenance } })); audit(`Maintenance ${s.admin.maintenance ? 'disabled' : 'enabled'}`); }}>{s.admin.maintenance ? 'Maintenance is ON — turn off' : 'Turn maintenance on'}</button>
              <div className="border-t border-white/5 pt-3"><button className="btn-ghost btn-sm" onClick={() => { patch((st) => ({ ...st, admin: { ...st.admin, errors: [], alerts: [] } })); audit('Cleared error and alert logs'); }}>Clear error & alert logs</button></div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
