import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { PixelAvatar, Pixel } from '../components/Pixel';
import { COSMETICS, rankFor, ACHIEVEMENTS } from '../services/progression';
import { patch, sanitizeName, audit } from '../services/actions';
import { GAME_BY_ID } from '../games/catalog';
import { toast } from '../components/Toast';
import { ago, num } from '../utils/format';
import { CosmeticPreview } from './Shop';

export default function Profile() {
  const s = useStore((st) => st);
  const p = s.profile;
  const [form, setForm] = useState({ username: p.username, bio: p.bio, mcName: p.mcName, town: p.town, nation: p.nation });
  const r = rankFor(s.xp);
  const eq = (slot: keyof typeof s.equipped) => COSMETICS.find((c) => c.id === s.equipped[slot]);
  const totals = useMemo(() => Object.values(s.stats).reduce((a, g) => ({ plays: a.plays + g.plays, wins: a.wins + g.wins }), { plays: 0, wins: 0 }), [s.stats]);
  const favGames = s.favorites.map((id) => GAME_BY_ID[id]).filter(Boolean).slice(0, 6);
  function save() {
    const username = sanitizeName(form.username);
    if (username.length < 3) return toast('Usernames need 3–16 letters, numbers or underscores.', 'error');
    patch((st) => ({ ...st, profile: { ...st.profile, username, bio: form.bio.slice(0, 200), mcName: sanitizeName(form.mcName), town: form.town.slice(0, 40), nation: form.nation.slice(0, 40) } }));
    if (username !== p.username) audit('Username changed', username, `from ${p.username}`);
    toast('Profile saved', 'success');
  }
  return (
    <div className="space-y-6">
      <div className="rounded-3xl overflow-hidden border border-white/5">
        <div className="h-32 sm:h-40" style={{ background: eq('banner')?.value ?? 'linear-gradient(135deg,#2b1656,#0D0A18 70%)' }} />
        <div className="bg-panel p-5 flex flex-wrap items-end gap-4 -mt-12">
          <PixelAvatar seed={p.username} size={96} frame={eq('frame')?.value ?? '#B57BFF'} />
          <div className="flex-1 min-w-[200px]">
            <h1 className="text-2xl font-extrabold" style={{ color: eq('nameColor')?.value }}>{p.username}</h1>
            {eq('title') && <div className="text-sm text-void">« {eq('title')!.value} »</div>}
            <div className="text-sm flex items-center gap-2" style={{ color: r.rank.color }}><Pixel name={r.rank.sprite} size={16} />{r.rank.name} · {num(s.xp)} XP</div>
            <div className="text-xs text-muted">Joined {new Date(p.createdAt).toLocaleDateString()}{p.town ? ` · ${p.town}` : ''}{p.nation ? `, ${p.nation}` : ''}</div>
          </div>
          <Link to="/shop" className="btn-ghost btn-sm">Customize</Link>
        </div>
      </div>
      <div className="grid lg:grid-cols-[1fr_360px] gap-4">
        <div className="space-y-4">
          <section className="panel p-4">
            <h2 className="font-bold mb-3">Statistics {p.hideStats && <span className="chip bg-white/10 ml-2">Hidden from public profile</span>}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="panel-2 p-3"><div className="label">Rounds</div><div className="text-xl font-bold">{num(totals.plays)}</div></div>
              <div className="panel-2 p-3"><div className="label">Wins</div><div className="text-xl font-bold">{num(totals.wins)}</div></div>
              <div className="panel-2 p-3"><div className="label">Games tried</div><div className="text-xl font-bold">{Object.keys(s.stats).length}/40</div></div>
              <div className="panel-2 p-3"><div className="label">Achievements</div><div className="text-xl font-bold">{Object.keys(s.achievements).length}/{ACHIEVEMENTS.length}</div></div>
            </div>
          </section>
          <section className="panel p-4"><h2 className="font-bold mb-3">Favourite games</h2>
            {favGames.length ? <div className="flex flex-wrap gap-2">{favGames.map((g) => <Link key={g.id} to={`/game/${g.id}`} className="panel-2 px-3 py-2 flex items-center gap-2 text-sm hover:border-void/40"><Pixel name={g.sprite} size={18} />{g.name}</Link>)}</div> : <p className="text-sm text-muted">No favourites yet.</p>}
          </section>
          <section className="panel p-4"><h2 className="font-bold mb-3">Cosmetic inventory</h2>
            {s.owned.length ? <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{s.owned.map((id) => { const c = COSMETICS.find((x) => x.id === id); return c ? <div key={id} className="panel-2 p-2 flex flex-col items-center gap-1 text-xs text-center"><CosmeticPreview c={c} />{c.name}</div> : null; })}</div> : <p className="text-sm text-muted">Unlock cosmetics in the <Link className="underline" to="/shop">shop</Link>.</p>}
          </section>
          <section className="panel p-4"><h2 className="font-bold mb-3">Recent activity {p.hideActivity && <span className="chip bg-white/10 ml-2">Hidden from public profile</span>}</h2>
            <ul className="text-sm space-y-1">{s.rounds.slice(0, 8).map((rd) => <li key={rd.id} className="flex justify-between gap-2"><span className="truncate">{GAME_BY_ID[rd.gameId]?.name}: {rd.summary}</span><span className="text-muted shrink-0">{ago(rd.ts)}</span></li>)}{!s.rounds.length && <li className="text-muted">No activity yet.</li>}</ul>
          </section>
        </div>
        <aside className="space-y-4">
          <section className="panel p-4 space-y-3">
            <h2 className="font-bold">Edit profile</h2>
            <label className="block"><span className="label">Username</span><input className="input mt-1" value={form.username} maxLength={16} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
            <label className="block"><span className="label">Minecraft username (optional)</span><input className="input mt-1" value={form.mcName} maxLength={16} onChange={(e) => setForm({ ...form, mcName: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Town</span><input className="input mt-1" value={form.town} onChange={(e) => setForm({ ...form, town: e.target.value })} /></label>
              <label className="block"><span className="label">Nation</span><input className="input mt-1" value={form.nation} onChange={(e) => setForm({ ...form, nation: e.target.value })} /></label>
            </div>
            <p className="text-xs text-muted">Tip: look yourself up on the <Link className="underline" to="/earthmc">EarthMC page</Link> to fill your town and nation from public data. We never ask for your Minecraft or Microsoft password.</p>
            <label className="block"><span className="label">Bio</span><textarea className="input mt-1" rows={3} maxLength={200} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
            <button className="btn-void w-full" onClick={save}><Save className="w-4 h-4" /> Save</button>
          </section>
          <section className="panel p-4 space-y-2">
            <h2 className="font-bold">Privacy</h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.hideStats} onChange={(e) => patch((st) => ({ ...st, profile: { ...st.profile, hideStats: e.target.checked } }))} /> Hide my statistics from my public profile</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.hideActivity} onChange={(e) => patch((st) => ({ ...st, profile: { ...st.profile, hideActivity: e.target.checked } }))} /> Hide my recent activity</label>
          </section>
        </aside>
      </div>
    </div>
  );
}
