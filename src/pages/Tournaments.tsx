import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { GAME_BY_ID } from '../games/catalog';
import { SEASONS, currentSeason } from '../services/progression';
import { patch } from '../services/actions';
import { toast } from '../components/Toast';
import { Pixel } from '../components/Pixel';

export default function Tournaments() {
  const tournaments = useStore((s) => s.admin.tournaments);
  const joined = useStore((s) => s.joinedTournaments);
  const rounds = useStore((s) => s.rounds);
  const season = currentSeason();
  const now = Date.now();
  const sorted = useMemo(() => [...tournaments].sort((a, b) => a.startsAt - b.startsAt), [tournaments]);
  const myScore = (t: (typeof tournaments)[number]) => {
    const rs = rounds.filter((r) => r.gameId === t.gameId && r.ts >= t.startsAt && r.ts <= t.endsAt);
    if (t.kind === 'rounds') return `${rs.length} rounds`;
    if (t.kind === 'best-multiplier') return `${Math.max(0, ...rs.map((r) => (r.bet ? r.payout / r.bet : 0))).toFixed(2)}x best`;
    return `${rs.filter((r) => r.payout > r.bet).length} wins`;
  };
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-extrabold">Tournaments & Events</h1><p className="text-sm text-muted">Free to enter. Rewards are cosmetic and non-redeemable. Practice-credit competitions only.</p></div>
      {season && <div className="panel p-5 border-void/30" style={{ background: `linear-gradient(135deg, ${season.color}22, transparent)` }}><div className="label">Current seasonal event</div><div className="text-xl font-bold" style={{ color: season.color }}>{season.name}</div><p className="text-sm text-muted">Seasonal cosmetics are unlockable in the shop this month.</p></div>}
      <section className="space-y-3">
        {sorted.length ? sorted.map((t) => {
          const status = now < t.startsAt ? 'Upcoming' : now > t.endsAt ? 'Finished' : 'Live';
          const g = GAME_BY_ID[t.gameId];
          const isIn = joined.includes(t.id);
          return (
            <div key={t.id} className="panel p-4 flex flex-wrap items-center gap-4">
              <Pixel name={g?.sprite ?? 'trophy'} size={40} />
              <div className="flex-1 min-w-[200px]">
                <div className="font-bold">{t.name} <span className={`chip ml-1 ${status === 'Live' ? 'bg-emerald/20 text-emerald' : 'bg-white/10'}`}>{status}</span></div>
                <div className="text-sm text-muted">{g?.name} · {t.kind === 'rounds' ? 'Most rounds' : t.kind === 'best-multiplier' ? 'Best multiplier' : 'Most wins'} · Reward: {t.reward}</div>
                <div className="text-xs text-muted flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {new Date(t.startsAt).toLocaleString()} → {new Date(t.endsAt).toLocaleString()}</div>
                {isIn && <div className="text-xs text-void mt-1">Your score: {myScore(t)}</div>}
              </div>
              {isIn ? <Link to={`/game/${t.gameId}`} className="btn-void btn-sm">Play</Link> : <button className="btn-ghost btn-sm" disabled={status === 'Finished'} onClick={() => { patch((s) => ({ ...s, joinedTournaments: [...s.joinedTournaments, t.id] })); toast(`Joined ${t.name}`, 'success'); }}>Join free</button>}
            </div>
          );
        }) : <div className="panel p-6 text-center text-muted">No tournaments scheduled yet. Blackjack, Poker, arcade, racing, Bingo and Fishing tournaments will appear here when the next season starts.</div>}
      </section>
      <section className="panel p-4">
        <h2 className="font-bold mb-3">Seasonal calendar</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">{SEASONS.map((s) => <div key={s.name} className="panel-2 p-3"><div className="font-semibold" style={{ color: s.color }}>{s.name}</div><div className="text-xs text-muted">{new Date(2026, s.month - 1, 1).toLocaleString(undefined, { month: 'long' })}</div></div>)}</div>
      </section>
    </div>
  );
}
