/** Texas Hold'em (heads-up vs house) and Three Card Poker. */
import { useState } from 'react';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { PlayingCard } from '../components/PlayingCard';
import { Card, newShoe, bestOf, HAND_NAMES, eval3, THREE_NAMES } from './logic/cards';
import { secureRng } from './logic/rng';
import { useResult, ResultLine, Stage, useWait } from './common';

export function Holdem({ id }: { id: string }) {
  const g = useGame(id);
  const [ante, setAnte] = useState(50);
  const [deck, setDeck] = useState<Card[]>([]);
  const [phase, setPhase] = useState<'bet' | 'decide' | 'done'>('bet');
  const [info, setInfo] = useState<{ p: string; d: string } | null>(null);
  const wait = useWait();
  const r = useResult();
  const hole = deck.slice(0, 2);
  const dealer = deck.slice(2, 4);
  const board = deck.slice(4, 9);

  function deal() {
    r.setMessage(null);
    setInfo(null);
    if (!g.start(ante)) return;
    setDeck(newShoe(secureRng, 1).slice(0, 9));
    setPhase('decide');
  }
  function fold() {
    g.finish(0, 'Folded');
    r.show(ante, 0, 'You folded — ante lost');
    setPhase('done');
  }
  async function call() {
    if (!g.raise(ante * 2)) return;
    setPhase('done');
    await wait(400);
    const p = bestOf([...hole, ...board]);
    const d = bestOf([...dealer, ...board]);
    setInfo({ p: HAND_NAMES[p.cat], d: HAND_NAMES[d.cat] });
    const st = ante * 3;
    const payout = p.score > d.score ? st * 2 : p.score === d.score ? st : 0;
    const msg = p.score > d.score ? `${HAND_NAMES[p.cat]} beats ${HAND_NAMES[d.cat]}` : p.score === d.score ? 'Split pot — push' : `Dealer's ${HAND_NAMES[d.cat]} wins`;
    g.finish(payout, msg);
    r.show(st, payout, msg);
  }
  const reveal = phase === 'done' && info;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="table-felt min-h-[380px]">
        {r.burst}
        <div className="flex flex-col items-center gap-5">
          <div className="text-center"><div className="label mb-2">Dealer {reveal ? `· ${info!.d}` : ''}</div>
            <div className="flex gap-2 min-h-24">{dealer.map((c, i) => <PlayingCard key={i} card={c} hidden={!reveal} />)}</div></div>
          <div className="flex gap-2 min-h-24">{board.map((c, i) => <PlayingCard key={i} card={c} hidden={i >= 3 && phase !== 'done'} delay={i * 0.08} />)}</div>
          <div className="text-center"><div className="flex gap-2 min-h-24 justify-center">{hole.map((c, i) => <PlayingCard key={i} card={c} />)}</div>
            <div className="label mt-2">You {reveal ? `· ${info!.p}` : ''}</div></div>
          <ResultLine message={r.message} />
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput label="Ante" value={ante} onChange={setAnte} gameId={id} disabled={phase === 'decide'} />
        {phase === 'decide' ? (
          <div className="flex gap-2"><button className="btn-ghost" onClick={fold}>Fold</button><button className="btn-void" onClick={() => void call()}>Call ({(ante * 2).toLocaleString()})</button></div>
        ) : <button className="btn-void px-10" onClick={deal}>DEAL</button>}
      </div>
    </GameShell>
  );
}

const ANTE_BONUS: Record<number, number> = { 3: 1, 4: 4, 5: 5 };
export function ThreeCard({ id }: { id: string }) {
  const g = useGame(id);
  const [ante, setAnte] = useState(50);
  const [cards, setCards] = useState<Card[]>([]);
  const [phase, setPhase] = useState<'bet' | 'decide' | 'done'>('bet');
  const [names, setNames] = useState<{ p: string; d: string } | null>(null);
  const r = useResult();
  const mine = cards.slice(0, 3);
  const dealer = cards.slice(3, 6);
  function deal() {
    r.setMessage(null);
    setNames(null);
    if (!g.start(ante)) return;
    setCards(newShoe(secureRng, 1).slice(0, 6));
    setPhase('decide');
  }
  function fold() {
    g.finish(0, 'Folded');
    r.show(ante, 0, 'Folded — ante lost');
    setPhase('done');
  }
  function playHand() {
    if (!g.raise(ante)) return;
    const p = eval3(mine);
    const d = eval3(dealer);
    setNames({ p: THREE_NAMES[p.cat], d: THREE_NAMES[d.cat] });
    const qualifies = d.cat > 0 || dealer.some((c) => c.rank >= 12);
    let payout = 0;
    let msg: string;
    if (!qualifies) {
      payout = ante * 2 + ante;
      msg = 'Dealer does not qualify — ante pays, play pushes';
    } else if (p.score > d.score) {
      payout = ante * 4;
      msg = `${THREE_NAMES[p.cat]} beats ${THREE_NAMES[d.cat]}`;
    } else if (p.score === d.score) {
      payout = ante * 2;
      msg = 'Tie — push';
    } else msg = `Dealer's ${THREE_NAMES[d.cat]} wins`;
    const bonus = (ANTE_BONUS[p.cat] ?? 0) * ante;
    if (bonus) msg += ` + ante bonus ${ANTE_BONUS[p.cat]}:1`;
    payout += bonus;
    g.finish(payout, msg);
    r.show(ante * 2, payout, msg);
    setPhase('done');
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="table-felt min-h-[340px]" style={{ background: 'radial-gradient(ellipse at center,#4a1a6a,#1a0a2a)' }}>
        {r.burst}
        <div className="flex flex-col items-center gap-6">
          <div className="text-center"><div className="label mb-2">Dealer {names ? `· ${names.d}` : ''} (qualifies with Queen-high)</div>
            <div className="flex gap-2 min-h-24">{dealer.map((c, i) => <PlayingCard key={i} card={c} hidden={phase !== 'done'} />)}</div></div>
          <div className="text-center"><div className="flex gap-2 min-h-24 justify-center">{mine.map((c, i) => <PlayingCard key={i} card={c} delay={i * 0.1} />)}</div>
            <div className="label mt-2">You {names ? `· ${names.p}` : mine.length ? `· ${THREE_NAMES[eval3(mine).cat]}` : ''}</div></div>
          <ResultLine message={r.message} />
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput label="Ante" value={ante} onChange={setAnte} gameId={id} disabled={phase === 'decide'} />
        {phase === 'decide' ? (
          <div className="flex gap-2"><button className="btn-ghost" onClick={fold}>Fold</button><button className="btn-void" onClick={playHand}>Play ({ante.toLocaleString()})</button></div>
        ) : <button className="btn-void px-10" onClick={deal}>DEAL</button>}
      </div>
    </GameShell>
  );
}
