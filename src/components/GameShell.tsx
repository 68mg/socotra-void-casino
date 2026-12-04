import { ReactNode, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Heart, Volume2, VolumeX, FlaskConical, History, ShieldCheck } from 'lucide-react';
import type { GameMeta } from '../types';
import { useStore } from '../hooks/useStore';
import { useOnlineSession } from '../services/session';
import { isOnline } from '../services/supabase';
import { toggleFavorite, patch } from '../services/actions';
import { Modal } from './Modal';
import { coverUrl } from './GameCard';
import { playsInSteps } from '../games/catalog';
import { ago, gold } from '../utils/format';
import { simulateRtp } from '../games/logic/instant';
import { secureRng } from '../games/logic/rng';

/** Default parameters used when a player runs the in-browser RTP simulation. */
const SIM_PARAMS: Record<string, Record<string, unknown>> = {
  'european-roulette': { bets: [{ type: 'red', value: 0, amount: 1000 }] },
  'american-roulette': { bets: [{ type: 'red', value: 0, amount: 1000 }] },
  baccarat: { bets: { banker: 1000 } },
  'lucky-dice': { target: 50, dir: 'under' },
  'double-dice': { pick: 'under7' },
  'coin-flip': { side: 'heads' },
  'lucky-wheel': { pick: 'coal' },
  keno: { picks: [1, 2, 3, 4, 5] },
  'gold-plinko': { risk: 'medium' },
  'treasure-chests': { choice: 0 },
  'pig-racing': { pick: 0 },
  'horse-racing': { pick: 0 },
  'minecart-racing': { pick: 0 },
  'boat-racing': { pick: 0 },
  'mob-battles': { a: 0, b: 1, pick: 0 },
  'rock-paper-scissors': { move: 'rock' },
  'ender-pearl-drop': { target: 2 },
  'elytra-crash': { target: 2 },
};

export function RulesModal({ game, open, onClose }: { game: GameMeta; open: boolean; onClose: () => void }) {
  const [sim, setSim] = useState<string | null>(null);
  const odds = useMemo(() => (open ? game.odds() : []), [open, game]);
  const runSim = () => {
    setSim('Running 20,000 rounds…');
    setTimeout(() => {
      const r = simulateRtp(game.id, secureRng, 20000, SIM_PARAMS[game.id] ?? {});
      setSim(`Simulated return over 20,000 rounds: ${(r * 100).toFixed(2)}% (results vary a little each run).`);
    }, 30);
  };
  return (
    <Modal open={open} onClose={onClose} title={`${game.name} — Rules & Odds`} wide>
      <div className="space-y-5 text-sm">
        <section>
          <h3 className="label mb-2">How to play</h3>
          <ol className="list-decimal pl-5 space-y-1 text-white/90">{game.howToPlay.map((h, i) => <li key={i}>{h}</li>)}</ol>
        </section>
        <section>
          <h3 className="label mb-2">Odds & payouts (published)</h3>
          <ul className="space-y-1.5">{odds.map((o, i) => <li key={i} className="flex gap-2"><ShieldCheck className="w-4 h-4 text-emerald shrink-0 mt-0.5" /><span>{o}</span></li>)}</ul>
        </section>
        {game.mode === 'instant' && (
          <section className="panel-2 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-ghost btn-sm" onClick={runSim}><FlaskConical className="w-4 h-4" /> Run simulation</button>
              <span className="text-muted">{sim ?? 'Verify the published return yourself, right in your browser.'}</span>
            </div>
          </section>
        )}
        <section className="text-muted text-xs space-y-1">
          <p>Outcomes use the Web Crypto secure random number generator. Odds are identical for every player — rank, cosmetics and history never change them, and staff cannot alter individual outcomes.</p>
          <p>Gold comes only from EarthMC Gold deposited at the Socotra Bank and can be withdrawn back in-game. It is never bought or sold for real money. Every game has a house edge, so expect to lose over time and only play with Gold you can afford to lose.</p>
        </section>
      </div>
    </Modal>
  );
}

export function GameShell({ game, practice, setPractice, children, side }: { game: GameMeta; practice: boolean; setPractice: (b: boolean) => void; children: ReactNode; side?: ReactNode }) {
  const localBalance = useStore((st) => st.balance);
  const session = useOnlineSession();
  const onlineUser = isOnline() && session.user !== null;
  const stateful = playsInSteps(game);
  const balance = onlineUser && !stateful ? session.balance ?? 0 : localBalance;
  const [rules, setRules] = useState(false);
  const fav = useStore((s) => s.favorites.includes(game.id));
  const sound = useStore((s) => s.settings.sound);
  const rounds = useStore((s) => s.rounds);
  const mine = useMemo(() => rounds.filter((r) => r.gameId === game.id).slice(0, 15), [rounds, game.id]);
  const disabled = useStore((s) => s.admin.disabledGames.includes(game.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/games" className="btn-ghost btn-sm" aria-label="Back to games"><ArrowLeft className="w-4 h-4" /></Link>
        <img src={coverUrl(game.id)} alt="" width={64} height={48} className="w-16 h-12 rounded-lg object-cover ring-1 ring-void/30 shrink-0" />
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">{game.name}</h1>
          <div className="text-xs text-muted">#{game.num} · {game.tagline}</div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {practice ? <span className="chip bg-sky-500/15 text-sky-300 border border-sky-400/30">Practice — no Gold at stake</span> : null}
          <button className={`btn-sm ${practice ? 'btn-void' : 'btn-ghost'}`} onClick={() => setPractice(!practice)} aria-pressed={practice}>Practice</button>
          <button className="btn-ghost btn-sm" onClick={() => setRules(true)}><BookOpen className="w-4 h-4" /> Rules & odds</button>
          <button className="btn-ghost btn-sm" aria-label={sound ? 'Mute sound' : 'Unmute sound'} onClick={() => patch((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }))}>{sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}</button>
          <button className="btn-ghost btn-sm" aria-label="Favourite" onClick={() => toggleFavorite(game.id)}><Heart className={`w-4 h-4 ${fav ? 'fill-red-500 text-red-500' : ''}`} /></button>
        </div>
      </div>

      {!practice && balance < game.minBet && (
        <div className="panel p-4 flex flex-wrap items-center gap-3 border-void/30">
          <p className="text-sm flex-1 min-w-[220px]">
            {stateful && onlineUser
              ? 'Real-Gold play for this game is coming soon. It is free to play in Practice mode.'
              : `You have ${gold(balance)}. Deposit EarthMC Gold at the Socotra Bank to play for real, or play free in Practice mode.`}
          </p>
          <button className="btn-void btn-sm" onClick={() => setPractice(true)}>Play in Practice mode</button>
          {!(stateful && onlineUser) && <Link to="/wallet" className="btn-ghost btn-sm">Deposit Gold</Link>}
        </div>
      )}
      {disabled ? (
        <div className="panel p-10 text-center text-muted">This game has been temporarily disabled by staff. Please try another game.</div>
      ) : (
        <div className="grid lg:grid-cols-[1fr_300px] gap-4">
          <div className="min-w-0">{children}</div>
          <aside className="space-y-4">
            {side}
            <div className="panel p-4">
              <h2 className="label flex items-center gap-2 mb-3"><History className="w-4 h-4" /> Your recent rounds</h2>
              {mine.length === 0 ? (
                <p className="text-sm text-muted">No rounds yet. Practice rounds are not recorded.</p>
              ) : (
                <ul className="space-y-1.5 text-sm max-h-72 overflow-y-auto pr-1">
                  {mine.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-muted" title={r.summary}>{r.summary}</span>
                      <span className={`tabular-nums font-semibold ${r.payout > r.bet ? 'text-emerald' : r.payout === r.bet ? 'text-white' : 'text-red-400'}`}>{r.payout - r.bet >= 0 ? '+' : ''}{gold(r.payout - r.bet)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {mine[0] && <div className="text-[11px] text-muted mt-2">Last played {ago(mine[0].ts)}</div>}
            </div>
          </aside>
        </div>
      )}
      <RulesModal game={game} open={rules} onClose={() => setRules(false)} />
    </div>
  );
}
