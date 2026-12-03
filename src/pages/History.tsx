import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../hooks/useStore';
import { GAMES, GAME_BY_ID } from '../games/catalog';
import { Pixel } from '../components/Pixel';
import { dateTime, gold, num } from '../utils/format';

export default function History() {
  const rounds = useStore((s) => s.rounds);
  const stats = useStore((s) => s.stats);
  const [game, setGame] = useState('all');
  const list = useMemo(() => rounds.filter((r) => game === 'all' || r.gameId === game).slice(0, 300), [rounds, game]);
  const perGame = useMemo(() => GAMES.filter((g) => stats[g.id]?.plays).map((g) => ({ g, s: stats[g.id] })), [stats]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-2xl font-extrabold">Game History</h1>
        <select className="input w-auto ml-auto" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Filter by game"><option value="all">All games</option>{GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      <section className="panel p-4 overflow-x-auto">
        <h2 className="font-bold mb-3">Per-game statistics</h2>
        {perGame.length ? (
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="py-2">Game</th><th className="text-right">Rounds</th><th className="text-right">Wins</th><th className="text-right">Wagered</th><th className="text-right">Returned</th><th className="text-right">Best</th></tr></thead>
            <tbody>{perGame.map(({ g, s }) => (
              <tr key={g.id} className="border-t border-white/5"><td className="py-2"><Link to={`/game/${g.id}`} className="flex items-center gap-2 hover:text-void"><Pixel name={g.sprite} size={18} />{g.name}</Link></td><td className="text-right">{num(s.plays)}</td><td className="text-right">{num(s.wins)}</td><td className="text-right">{num(s.wagered)}</td><td className="text-right">{num(s.returned)}</td><td className="text-right text-void">{s.bestMult.toFixed(2)}x</td></tr>
            ))}</tbody>
          </table>
        ) : <p className="text-sm text-muted">No rounds played yet.</p>}
      </section>
      <section className="panel p-4 overflow-x-auto">
        <h2 className="font-bold mb-3">Rounds</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2">Time</th><th>Game</th><th>Result</th><th className="text-right">Bet</th><th className="text-right">Payout</th><th className="text-right">Net</th></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.id} className="border-t border-white/5"><td className="py-2 text-muted whitespace-nowrap pr-2">{dateTime(r.ts)}</td><td className="pr-2">{GAME_BY_ID[r.gameId]?.name}</td><td className="pr-2 max-w-[280px] truncate" title={r.summary}>{r.summary}</td><td className="text-right">{num(r.bet)}</td><td className="text-right">{num(r.payout)}</td><td className={`text-right font-semibold ${r.payout > r.bet ? 'text-emerald' : r.payout < r.bet ? 'text-red-400' : ''}`}>{gold(r.payout - r.bet)}</td></tr>
          ))}</tbody>
        </table>
        {!list.length && <p className="text-sm text-muted py-3">Nothing here yet.</p>}
      </section>
    </div>
  );
}
