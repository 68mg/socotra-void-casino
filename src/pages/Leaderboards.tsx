import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { fetchLeaderboard, isOnline } from '../services/supabase';
import { rankFor } from '../services/progression';
import { GAMES } from '../games/catalog';
import { PixelAvatar, Pixel } from '../components/Pixel';
import { MyAvatar } from '../components/McHead';
import { num } from '../utils/format';

export default function Leaderboards() {
  const [online, setOnline] = useState<{ username: string; xp: number; rounds: number }[] | null>(null);
  const [err, setErr] = useState(false);
  const xp = useStore((s) => s.xp);
  const username = useStore((s) => s.profile.username);
  const stats = useStore((s) => s.stats);
  useEffect(() => {
    if (isOnline()) fetchLeaderboard().then((d) => (d ? setOnline(d) : setErr(true)));
  }, []);
  const bests = useMemo(() => GAMES.map((g) => ({ g, s: stats[g.id] })).filter((x) => x.s?.plays).sort((a, b) => b.s.bestMult - a.s.bestMult).slice(0, 10), [stats]);
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">Leaderboards</h1><p className="text-sm text-muted">Skill & participation leaderboards rank XP (earned by playing, not by wagering). Monthly boards reset on the 1st.</p></div>
      <section className="panel p-4">
        <h2 className="font-bold mb-3">Community leaderboard</h2>
        {online ? (
          <ol className="space-y-1.5">{online.map((p, i) => (
            <li key={p.username} className={`flex items-center gap-3 panel-2 px-3 py-2 ${p.username === username ? 'border-void/50' : ''}`}>
              <span className={`w-6 text-center font-bold ${i < 3 ? 'text-void' : 'text-muted'}`}>{i + 1}</span><PixelAvatar seed={p.username} size={28} />
              <span className="flex-1 font-semibold truncate">{p.username}</span><span className="text-xs" style={{ color: rankFor(p.xp).rank.color }}>{rankFor(p.xp).rank.name}</span><span className="tabular-nums w-24 text-right">{num(p.xp)} XP</span>
            </li>
          ))}</ol>
        ) : (
          <div className="text-sm text-muted space-y-2">
            <p>{isOnline() ? (err ? 'Could not load the leaderboard right now.' : 'Loading…') : 'Community leaderboards open when player accounts launch. We never show made-up players or fake statistics, so for now it is just you.'}</p>
            <div className="flex items-center gap-3 panel-2 px-3 py-2 text-white"><span className="w-6 text-center font-bold text-void">You</span><MyAvatar size={28} /><span className="flex-1 font-semibold">{username}</span><span className="text-xs" style={{ color: rankFor(xp).rank.color }}>{rankFor(xp).rank.name}</span><span className="tabular-nums">{num(xp)} XP</span></div>
          </div>
        )}
      </section>
      <section className="panel p-4">
        <h2 className="font-bold mb-3">Your personal bests (this device)</h2>
        {bests.length ? <ul className="space-y-1">{bests.map(({ g, s }) => <li key={g.id} className="flex items-center gap-2 text-sm"><Pixel name={g.sprite} size={18} /><span className="flex-1">{g.name}</span><span className="text-void font-bold">{s.bestMult.toFixed(2)}x</span><span className="text-muted w-28 text-right">{num(s.plays)} rounds</span></li>)}</ul> : <p className="text-sm text-muted">Play some games to set personal bests.</p>}
      </section>
    </div>
  );
}
