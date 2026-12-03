/** Baccarat, Video Poker and Higher or Lower. */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { PlayingCard } from '../components/PlayingCard';
import { Card, newShoe, jacksOrBetter, JOB_PAYS, Suit } from './logic/cards';
import { secureRng } from './logic/rng';
import { hiloChance, hiloStepMultiplier } from './logic/ladder';
import { useResult, ResultLine, Stage, useWait, OptionButtons } from './common';
import { setFlag } from '../services/actions';
import { gold } from '../utils/format';
import { play } from '../services/sound';

export function Baccarat({ id }: { id: string }) {
  const g = useGame(id);
  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState({ player: 0, banker: 0, tie: 0 });
  const [hands, setHands] = useState<{ player: Card[]; banker: Card[]; p: number; b: number } | null>(null);
  const [shown, setShown] = useState(0);
  const wait = useWait();
  const r = useResult();
  const total = bets.player + bets.banker + bets.tie;
  async function deal() {
    r.setMessage(null);
    const out = await g.instant(total, { bets });
    if (!out) return;
    const d = out.detail as unknown as { player: Card[]; banker: Card[]; p: number; b: number };
    setHands(d);
    const n = d.player.length + d.banker.length;
    for (let i = 1; i <= n; i++) {
      setShown(i);
      play('card');
      await wait(350);
    }
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const order = hands ? [...hands.player.slice(0, 2).map((c) => ['p', c] as const), ...hands.banker.slice(0, 2).map((c) => ['b', c] as const), ...hands.player.slice(2).map((c) => ['p', c] as const), ...hands.banker.slice(2).map((c) => ['b', c] as const)] : [];
  const visible = order.slice(0, shown);
  const Zone = ({ k, label, pays }: { k: 'player' | 'banker' | 'tie'; label: string; pays: string }) => (
    <button type="button" disabled={g.busy} onClick={() => { play('click'); setBets((b) => ({ ...b, [k]: b[k] + chip })); }}
      className={`rounded-2xl border-2 p-4 text-center hover:brightness-125 ${k === 'player' ? 'border-sky-400/60 bg-sky-900/30' : k === 'banker' ? 'border-red-400/60 bg-red-900/30' : 'border-emerald/60 bg-emerald/10'}`}>
      <div className="font-bold">{label}</div><div className="text-xs text-muted">{pays}</div>
      <div className="mt-1 font-bold text-void tabular-nums">{bets[k] ? gold(bets[k]) : '—'}</div>
    </button>
  );
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="min-h-[360px]" style={{ background: 'radial-gradient(ellipse at center,#5a0f2a,#16060c)' }}>
        {r.burst}
        <div className="grid grid-cols-2 gap-4 mb-6">
          {(['p', 'b'] as const).map((side) => (
            <div key={side} className="text-center">
              <div className="label mb-2">{side === 'p' ? 'Player' : 'Banker'} {hands && shown >= order.length ? `· ${side === 'p' ? hands.p : hands.b}` : ''}</div>
              <div className="flex gap-1.5 justify-center min-h-24 flex-wrap">{visible.filter(([s]) => s === side).map(([, c], i) => <PlayingCard key={i} card={c} small />)}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3"><Zone k="player" label="PLAYER" pays="1:1" /><Zone k="tie" label="TIE" pays="8:1" /><Zone k="banker" label="BANKER" pays="0.95:1" /></div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 flex flex-wrap items-end gap-4">
        <OptionButtons label="Chip" value={chip} onChange={setChip} options={[10, 50, 100, 500, 1000].map((v) => ({ value: v, label: v.toLocaleString() }))} />
        <div className="ml-auto flex gap-2">
          <button className="btn-ghost" disabled={g.busy || !total} onClick={() => setBets({ player: 0, banker: 0, tie: 0 })}>Clear</button>
          <button className="btn-void px-8" disabled={g.busy || !total} onClick={() => void deal()}>DEAL {total ? gold(total) : ''}</button>
        </div>
      </div>
    </GameShell>
  );
}

export function VideoPoker({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(20);
  const [deck, setDeck] = useState<Card[]>([]);
  const [hand, setHand] = useState<Card[]>([]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [phase, setPhase] = useState<'bet' | 'hold' | 'done'>('bet');
  const [result, setResult] = useState<string | null>(null);
  const r = useResult();
  function deal() {
    r.setMessage(null);
    setResult(null);
    if (!g.start(bet)) return;
    const d = newShoe(secureRng, 1);
    setHand(d.slice(0, 5));
    setDeck(d.slice(5));
    setHeld([false, false, false, false, false]);
    setPhase('hold');
  }
  function drawCards() {
    let i = 0;
    const final = hand.map((c, k) => (held[k] ? c : deck[i++]));
    setHand(final);
    const res = jacksOrBetter(final);
    const payout = res ? bet * res.pay : 0;
    if (res?.name === 'Royal Flush') setFlag('royal-flush');
    setResult(res?.name ?? null);
    g.finish(payout, res ? res.name : 'No win', { hand: final });
    r.show(bet, payout, res ? `${res.name}!` : 'No winning hand');
    setPhase('done');
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">Pay table (× bet)</h2><ul className="text-sm space-y-0.5">{JOB_PAYS.map((p) => <li key={p.name} className={`flex justify-between ${result === p.name ? 'text-void font-bold' : ''}`}><span>{p.name}</span><span className="tabular-nums">{p.pay}</span></li>)}</ul></div>}>
      <Stage className="min-h-[300px]" style={{ background: 'linear-gradient(#0a1a4a,#050a1e)' }}>
        {r.burst}
        <div className="flex gap-2 sm:gap-3 justify-center pt-6 pb-8 flex-wrap">
          {hand.length ? hand.map((c, i) => <PlayingCard key={`${i}-${c.rank}-${c.suit}`} card={c} held={held[i]} onClick={phase === 'hold' ? () => { play('click'); setHeld((h) => h.map((v, j) => (j === i ? !v : v))); } : undefined} delay={i * 0.06} />)
            : Array.from({ length: 5 }, (_, i) => <PlayingCard key={i} hidden />)}
        </div>
        {phase === 'hold' && <p className="text-center text-sm text-muted">Tap cards to hold, then Draw.</p>}
        <ResultLine message={r.message} />
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={phase === 'hold'} />
        {phase === 'hold' ? <button className="btn-void px-10" onClick={drawCards}>DRAW</button> : <button className="btn-void px-10" onClick={deal}>DEAL</button>}
      </div>
    </GameShell>
  );
}

const randomCard = (): Card => ({ rank: secureRng.int(13) + 2, suit: secureRng.int(4) as Suit });

export function HigherLower({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(50);
  const [card, setCard] = useState<Card>(randomCard);
  const [trail, setTrail] = useState<Card[]>([]);
  const [mult, setMult] = useState(1);
  const [active, setActive] = useState(false);
  const r = useResult();
  const stateRef = useRef({ active, mult, bet });
  stateRef.current = { active, mult, bet };
  useEffect(() => {
    g.onAbandon(() => (stateRef.current.active && stateRef.current.mult > 1 ? Math.floor(stateRef.current.bet * stateRef.current.mult) : null));
  }, [g]);

  function startRound() {
    r.setMessage(null);
    if (!g.start(bet)) return;
    setActive(true);
    setMult(1);
    setTrail([]);
    setCard(randomCard());
  }
  function guess(dir: 'higher' | 'lower') {
    const next = randomCard();
    const ok = dir === 'higher' ? next.rank >= card.rank : next.rank <= card.rank;
    play('card');
    setTrail((t) => [card, ...t].slice(0, 8));
    setCard(next);
    if (ok) {
      const m = Math.floor(mult * hiloStepMultiplier(card.rank, dir) * 100) / 100;
      setMult(m);
      play('coin');
      r.setMessage({ text: `Correct! ${m.toFixed(2)}x`, tone: 'win' });
    } else {
      setActive(false);
      g.finish(0, `Wrong guess at ${mult.toFixed(2)}x`);
      r.show(bet, 0, 'Wrong guess — round lost');
    }
  }
  function cashOut() {
    const payout = Math.floor(bet * mult);
    setActive(false);
    g.finish(payout, `Cashed out at ${mult.toFixed(2)}x`);
    r.show(bet, payout, `Cashed out ${mult.toFixed(2)}x`);
  }
  const hiP = hiloChance(card.rank, 'higher');
  const loP = hiloChance(card.rank, 'lower');
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="min-h-[320px]" style={{ background: 'radial-gradient(ellipse at center,#5a3d00,#1a1200)' }}>
        {r.burst}
        <div className="flex flex-col items-center gap-4">
          <div className="text-3xl font-extrabold void-text tabular-nums">{mult.toFixed(2)}x</div>
          <div className="scale-125 my-4"><PlayingCard key={`${card.rank}-${card.suit}-${trail.length}`} card={card} /></div>
          <div className="flex gap-1 opacity-70 min-h-16">{trail.map((c, i) => <PlayingCard key={i} card={c} small />)}</div>
          <ResultLine message={r.message} />
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={active} />
        {active ? (
          <div className="flex flex-wrap gap-2">
            <button className="btn-emerald" disabled={hiP >= 1} onClick={() => guess('higher')}>▲ Higher/Same {(hiP * 100).toFixed(0)}% · {hiloStepMultiplier(card.rank, 'higher')}x</button>
            <button className="btn-danger" disabled={loP >= 1} onClick={() => guess('lower')}>▼ Lower/Same {(loP * 100).toFixed(0)}% · {hiloStepMultiplier(card.rank, 'lower')}x</button>
            <button className="btn-void" disabled={mult <= 1} onClick={cashOut}>Cash out {gold(Math.floor(bet * mult))}</button>
          </div>
        ) : <button className="btn-void px-10" onClick={startRound}>START</button>}
      </div>
    </GameShell>
  );
}
