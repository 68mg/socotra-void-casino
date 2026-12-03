import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { SLOT_THEMES } from './catalog';
import { SLOT_MODELS } from './logic/slots';
import { SLOT_GAME_MODEL } from './logic/instant';
import { useResult, ResultLine, useWait, Stage } from './common';
import { play } from '../services/sound';
import { secureRng } from './logic/rng';

export default function SlotGame({ id }: { id: string }) {
  const g = useGame(id);
  const theme = SLOT_THEMES[id];
  const model = SLOT_MODELS[SLOT_GAME_MODEL[id]];
  const [bet, setBet] = useState(100);
  const [grid, setGrid] = useState<number[][]>([[0, 3, 1], [2, 4, 0], [1, 5, 2]]);
  const [spinning, setSpinning] = useState<boolean[]>([false, false, false]);
  const [winLine, setWinLine] = useState(false);
  const [auto, setAuto] = useState(0);
  const wait = useWait();
  const r = useResult();

  async function spin(): Promise<boolean> {
    setWinLine(false);
    r.setMessage(null);
    const out = await g.instant(bet);
    if (!out) return false;
    const final = out.detail.grid as number[][];
    setSpinning([true, true, true]);
    const spinningRef = [true, true, true];
    const ticker = setInterval(() => {
      setGrid((prev) => prev.map((reel, i) => (spinningRef[i] ? [0, 1, 2].map(() => secureRng.int(7)) : reel)));
      play('spin');
    }, 70);
    for (let i = 0; i < 3; i++) {
      await wait(450 + i * 250);
      spinningRef[i] = false;
      setGrid((prev) => prev.map((reel, j) => (j === i ? final[i] : reel)));
      setSpinning((s) => s.map((v, j) => (j === i ? false : v)));
      play('tick');
    }
    clearInterval(ticker);
    setGrid(final);
    out.finalize();
    if (out.payout > 0) setWinLine(true);
    r.show(out.stake, out.payout, out.summary);
    return true;
  }

  async function autoSpin(n: number) {
    setAuto(n);
    for (let i = 0; i < n; i++) {
      setAuto(n - i);
      const ok = await spin();
      if (!ok) break;
      await wait(500);
    }
    setAuto(0);
  }

  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={
        <div className="panel p-4">
          <h2 className="label mb-2">Pay table</h2>
          <ul className="space-y-1 text-sm">
            {theme.symbols.map((s, i) => (
              <li key={s.name} className="flex items-center gap-2">
                <Pixel name={s.sprite} size={18} />
                <span className="flex-1 truncate">{s.name}</span>
                <span className="text-muted tabular-nums">2: {model.pay2[i]}x</span>
                <span className="text-void tabular-nums w-14 text-right">3: {model.pay3[i]}x</span>
              </li>
            )).reverse()}
          </ul>
        </div>
      }>
      <Stage className={`bg-gradient-to-b ${theme.bg}`}>
        {r.burst}
        <div className="mx-auto max-w-md rounded-2xl p-3 sm:p-4" style={{ background: '#0b0f15', boxShadow: `0 0 0 3px ${theme.frame}, 0 0 30px ${theme.frame}55` }}>
          <div className="grid grid-cols-3 gap-2 relative">
            {grid.map((reel, i) => (
              <div key={i} className="rounded-xl bg-gradient-to-b from-zinc-900 via-zinc-800 to-zinc-900 overflow-hidden">
                {reel.map((sym, row) => (
                  <motion.div key={row} animate={spinning[i] ? { y: [0, 8, 0] } : { y: 0 }} transition={{ duration: 0.1, repeat: spinning[i] ? Infinity : 0 }}
                    className={`h-20 sm:h-24 flex items-center justify-center ${row === 1 ? 'bg-white/5' : 'opacity-60'} ${spinning[i] ? 'blur-[1px]' : ''}`}>
                    <Pixel name={theme.symbols[sym].sprite} size={row === 1 ? 56 : 44} title={theme.symbols[sym].name} />
                  </motion.div>
                ))}
              </div>
            ))}
            <div className={`pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[3px] ${winLine ? 'bg-void shadow-void' : 'bg-white/15'}`} />
          </div>
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy || auto > 0} />
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={g.busy || auto > 0} onClick={() => autoSpin(10)}>{auto > 0 ? `Auto ${auto}` : 'Auto ×10'}</button>
          <button className="btn-void px-8 text-lg" disabled={g.busy || auto > 0 || spinning.some(Boolean)} onClick={() => void spin()}>SPIN</button>
        </div>
      </div>
    </GameShell>
  );
}
