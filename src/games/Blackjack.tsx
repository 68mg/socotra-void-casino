import { useEffect, useRef, useState } from 'react';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { PlayingCard } from '../components/PlayingCard';
import { Card, newShoe, bjValue, isBlackjack } from './logic/cards';
import { secureRng } from './logic/rng';
import { useResult, ResultLine, useWait, Stage } from './common';
import { setFlag } from '../services/actions';
import { play } from '../services/sound';

type Phase = 'bet' | 'player' | 'dealer' | 'done';

export default function Blackjack({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [stake, setStake] = useState(0);
  const [player, setPlayer] = useState<Card[]>([]);
  const [dealer, setDealer] = useState<Card[]>([]);
  const [phase, setPhase] = useState<Phase>('bet');
  const shoe = useRef<Card[]>([]);
  const wait = useWait();
  const r = useResult();
  const draw = () => {
    if (shoe.current.length < 15) shoe.current = newShoe(secureRng, 6);
    play('card');
    return shoe.current.pop()!;
  };
  useEffect(() => g.onAbandon(null), [g]);

  async function deal() {
    r.setMessage(null);
    shoe.current = newShoe(secureRng, 6); // fresh shuffle every hand (published rule)
    if (!g.start(bet)) return;
    setStake(bet);
    const p = [draw(), draw()];
    const d = [draw(), draw()];
    setPlayer(p);
    setDealer(d);
    if (isBlackjack(p) || isBlackjack(d)) return settle(p, d, bet);
    setPhase('player');
  }

  async function settle(p: Card[], d: Card[], st: number) {
    setPhase('dealer');
    let dh = d;
    const pv = bjValue(p).total;
    if (pv <= 21 && !isBlackjack(p)) {
      dh = d.slice();
      setDealer(dh);
      await wait(500);
      while (bjValue(dh).total < 17) {
        dh = [...dh, draw()];
        setDealer(dh);
        await wait(500);
      }
    }
    const dv = bjValue(dh).total;
    let payout = 0;
    let msg = '';
    if (isBlackjack(p) && !isBlackjack(dh)) {
      payout = st + Math.floor((st * 3) / 2);
      msg = 'Blackjack! Pays 3:2';
      setFlag('natural-blackjack');
    } else if (isBlackjack(p) && isBlackjack(dh)) {
      payout = st;
      msg = 'Both blackjack — push';
    } else if (isBlackjack(dh)) msg = 'Dealer blackjack';
    else if (pv > 21) msg = `Bust with ${pv}`;
    else if (dv > 21) {
      payout = st * 2;
      msg = `Dealer busts with ${dv}`;
    } else if (pv > dv) {
      payout = st * 2;
      msg = `You win ${pv} to ${dv}`;
    } else if (pv === dv) {
      payout = st;
      msg = `Push at ${pv}`;
    } else msg = `Dealer wins ${dv} to ${pv}`;
    g.finish(payout, msg, { player: p, dealer: dh });
    r.show(st, payout, msg);
    setPhase('done');
  }

  function hit() {
    const p = [...player, draw()];
    setPlayer(p);
    if (bjValue(p).total >= 21) void settle(p, dealer, stake);
  }
  function double() {
    if (!g.raise(stake)) return;
    const st = stake * 2;
    setStake(st);
    const p = [...player, draw()];
    setPlayer(p);
    void settle(p, dealer, st);
  }

  const pv = bjValue(player);
  const showDealer = phase === 'dealer' || phase === 'done';
  const dv = showDealer ? bjValue(dealer).total : dealer[0] ? bjValue([dealer[0]]).total : 0;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="table-felt min-h-[360px]">
        {r.burst}
        <div className="flex flex-col items-center gap-6">
          <div className="text-center">
            <div className="label mb-2">Dealer {dealer.length ? `· ${dv}` : ''}</div>
            <div className="flex gap-2 justify-center min-h-28">{dealer.map((c, i) => <PlayingCard key={i} card={c} hidden={i === 1 && !showDealer} delay={i * 0.1} />)}</div>
          </div>
          <div className="h-pixel text-[9px] text-void/70">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</div>
          <div className="text-center">
            <div className="flex gap-2 justify-center min-h-28">{player.map((c, i) => <PlayingCard key={i} card={c} delay={i * 0.1} />)}</div>
            <div className="label mt-2">You {player.length ? `· ${pv.total}${pv.soft && pv.total < 21 ? ' (soft)' : ''}` : ''} {stake ? `· bet ${stake}` : ''}</div>
          </div>
          <ResultLine message={r.message} />
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={phase === 'player' || phase === 'dealer'} />
        {phase === 'player' ? (
          <div className="flex gap-2">
            <button className="btn-void" onClick={hit}>Hit</button>
            <button className="btn-emerald" onClick={() => void settle(player, dealer, stake)}>Stand</button>
            <button className="btn-ghost" disabled={player.length !== 2} onClick={double}>Double</button>
          </div>
        ) : (
          <button className="btn-void px-10" disabled={phase === 'dealer'} onClick={() => void deal()}>DEAL</button>
        )}
      </div>
    </GameShell>
  );
}
