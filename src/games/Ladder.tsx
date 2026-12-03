/** Gold Mines, TNT Mines, Diamond Tower and Block Drop: cash-out-any-time ladder games. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { minesMultiplier, placeMines, TOWER_MODES, TOWER_FLOORS, towerMultiplier, BLOCK_SURVIVE, blockDropMultiplier } from './logic/ladder';
import { secureRng } from './logic/rng';
import { useResult, ResultLine, Stage, OptionButtons } from './common';
import { setFlag } from '../services/actions';
import { play } from '../services/sound';
import { gold } from '../utils/format';

function useAbandon(g: ReturnType<typeof useGame>, get: () => number | null) {
  const ref = useRef(get);
  ref.current = get;
  useEffect(() => g.onAbandon(() => ref.current()), [g]);
}

export function Mines({ id }: { id: string }) {
  const tnt = id === 'tnt-mines';
  const size = tnt ? 6 : 5;
  const tiles = size * size;
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [mineCount, setMineCount] = useState(tnt ? 6 : 3);
  const [mines, setMines] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [active, setActive] = useState(false);
  const [boom, setBoom] = useState<number | null>(null);
  const r = useResult();
  const safe = revealed.size;
  const mult = minesMultiplier(tiles, mineCount, safe);
  const nextMult = minesMultiplier(tiles, mineCount, safe + 1);
  useAbandon(g, () => (active && safe > 0 ? Math.floor(bet * mult) : null));

  function start() {
    r.setMessage(null);
    if (!g.start(bet)) return;
    setMines(placeMines(secureRng, tiles, mineCount));
    setRevealed(new Set());
    setBoom(null);
    setActive(true);
  }
  function dig(i: number) {
    if (!active || revealed.has(i)) return;
    if (mines.has(i)) {
      setBoom(i);
      setActive(false);
      play('boom');
      g.finish(0, `${tnt ? 'TNT' : 'Lava'} after ${safe} safe tiles`);
      r.show(bet, 0, tnt ? 'BOOM! You lit a TNT.' : 'You struck lava!');
      return;
    }
    play('coin');
    const n = new Set(revealed).add(i);
    setRevealed(n);
    if (n.size >= 10) setFlag('mines-10');
    if (n.size === tiles - mineCount) cashOut(n.size);
  }
  function cashOut(count = safe) {
    const m = minesMultiplier(tiles, mineCount, count);
    const payout = Math.floor(bet * m);
    setActive(false);
    g.finish(payout, `Cashed out ${m.toFixed(2)}x after ${count} tiles`);
    r.show(bet, payout, `Cashed out at ${m.toFixed(2)}x`);
  }
  const done = !active && (boom !== null || revealed.size > 0);
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: tnt ? 'radial-gradient(circle,#3a0a0a,#100404)' : 'radial-gradient(circle,#3a2a10,#120c04)' }}>
        {r.burst}
        <div className="flex items-center justify-between mb-3 text-sm">
          <span className="text-muted">Current <b className="text-void tabular-nums">{mult.toFixed(2)}x</b></span>
          <span className="text-muted">Next tile <b className="text-emerald tabular-nums">{nextMult.toFixed(2)}x</b></span>
        </div>
        <div className="mx-auto grid gap-1.5 sm:gap-2 max-w-md" style={{ gridTemplateColumns: `repeat(${size}, minmax(0,1fr))` }}>
          {Array.from({ length: tiles }, (_, i) => {
            const isMine = mines.has(i);
            const open = revealed.has(i) || (done && true);
            return (
              <motion.button key={i} type="button" whileTap={{ scale: 0.9 }} onClick={() => dig(i)} disabled={!active || revealed.has(i)} aria-label={`Tile ${i + 1}`}
                className={`aspect-square rounded-lg flex items-center justify-center border ${revealed.has(i) ? 'bg-void/20 border-void/50' : open ? 'bg-black/40 border-white/5' : 'bg-gradient-to-b from-stone-500 to-stone-700 border-stone-400/40 hover:brightness-125'} ${boom === i ? 'ring-4 ring-red-500' : ''}`}>
                {open && (isMine ? <Pixel name={tnt ? 'tnt' : 'fire'} size={28} className={revealed.has(i) || boom === i ? '' : 'opacity-50'} /> : <Pixel name="ingot" size={26} className={revealed.has(i) ? '' : 'opacity-30'} />)}
              </motion.button>
            );
          })}
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={active} />
        <div>
          <label className="label" htmlFor="mines-count">{tnt ? 'TNT blocks' : 'Lava pockets'}: {mineCount}</label>
          <input id="mines-count" type="range" min={tnt ? 2 : 1} max={tnt ? 30 : 24} value={mineCount} disabled={active} onChange={(e) => setMineCount(+e.target.value)} className="w-full accent-yellow-400" />
        </div>
        <div className="sm:col-span-2 flex justify-end gap-2">
          {active ? <button className="btn-void px-8" disabled={safe === 0} onClick={() => cashOut()}>Cash out {gold(Math.floor(bet * mult))}</button> : <button className="btn-void px-10" onClick={start}>START DIGGING</button>}
        </div>
      </div>
    </GameShell>
  );
}

export function Tower({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [mode, setMode] = useState<keyof typeof TOWER_MODES>('medium');
  const [traps, setTraps] = useState<number[][]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [active, setActive] = useState(false);
  const [lost, setLost] = useState(false);
  const r = useResult();
  const { cols, bad } = TOWER_MODES[mode];
  const floor = picks.length;
  const mult = floor ? towerMultiplier(mode, floor) : 1;
  useAbandon(g, () => (active && floor > 0 ? Math.floor(bet * mult) : null));
  function start() {
    r.setMessage(null);
    if (!g.start(bet)) return;
    setTraps(Array.from({ length: TOWER_FLOORS }, () => {
      const s = new Set<number>();
      while (s.size < bad) s.add(secureRng.int(cols));
      return [...s];
    }));
    setPicks([]);
    setLost(false);
    setActive(true);
  }
  function pick(c: number) {
    if (!active) return;
    if (traps[floor].includes(c)) {
      setPicks((p) => [...p, c]);
      setActive(false);
      setLost(true);
      play('boom');
      g.finish(0, `Trap on floor ${floor + 1}`);
      r.show(bet, 0, `Trap on floor ${floor + 1}!`);
      return;
    }
    play('coin');
    const np = [...picks, c];
    setPicks(np);
    if (np.length === TOWER_FLOORS) {
      setFlag('tower-top');
      cash(np.length);
    }
  }
  function cash(n = floor) {
    const m = towerMultiplier(mode, n);
    const payout = Math.floor(bet * m);
    setActive(false);
    g.finish(payout, `Cashed out on floor ${n} (${m}x)`);
    r.show(bet, payout, `Cashed out at ${m}x`);
  }
  const over = !active && traps.length > 0;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'linear-gradient(#082a30,#030c0e)' }}>
        {r.burst}
        <div className="max-w-sm mx-auto flex flex-col-reverse gap-1.5">
          {Array.from({ length: TOWER_FLOORS }, (_, f) => (
            <div key={f} className={`flex items-center gap-2 ${f === floor && active ? '' : 'opacity-80'}`}>
              <span className="w-14 text-right text-xs tabular-nums text-muted">{towerMultiplier(mode, f + 1)}x</span>
              <div className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols},1fr)` }}>
                {Array.from({ length: cols }, (_, c) => {
                  const chosen = picks[f] === c;
                  const isTrap = traps[f]?.includes(c);
                  const show = f < picks.length || over;
                  return (
                    <button key={c} type="button" disabled={!active || f !== floor} onClick={() => pick(c)} aria-label={`Floor ${f + 1} tile ${c + 1}`}
                      className={`h-10 rounded-lg border flex items-center justify-center ${f === floor && active ? 'bg-cyan-700/50 border-cyan-300/60 hover:bg-cyan-600/60' : 'bg-black/30 border-white/10'} ${chosen ? 'ring-2 ring-void' : ''}`}>
                      {show && (isTrap ? <Pixel name="skeleton" size={22} className={chosen ? '' : 'opacity-40'} /> : <Pixel name="diamond" size={22} className={chosen ? '' : 'opacity-40'} />)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
        {lost && <span className="sr-only">Round lost</span>}
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={active} />
        <OptionButtons label="Difficulty" value={mode} onChange={setMode} disabled={active} options={(Object.keys(TOWER_MODES) as (keyof typeof TOWER_MODES)[]).map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1) }))} />
        <div className="sm:col-span-2 flex justify-end">
          {active ? <button className="btn-void px-8" disabled={floor === 0} onClick={() => cash()}>Cash out {gold(Math.floor(bet * mult))}</button> : <button className="btn-void px-10" onClick={start}>CLIMB</button>}
        </div>
      </div>
    </GameShell>
  );
}

const BLOCKS = ['block', 'debris', 'netherrack', 'tnt', 'chest', 'lapis', 'emerald', 'diamond'];
export function BlockDrop({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [stack, setStack] = useState<{ sprite: string; off: number }[]>([]);
  const [active, setActive] = useState(false);
  const [fell, setFell] = useState(false);
  const r = useResult();
  const n = stack.length;
  const mult = n ? blockDropMultiplier(n) : 1;
  useAbandon(g, () => (active && n > 0 ? Math.floor(bet * mult) : null));
  function start() {
    r.setMessage(null);
    if (!g.start(bet)) return;
    setStack([]);
    setFell(false);
    setActive(true);
  }
  function drop() {
    const ok = secureRng.float() < BLOCK_SURVIVE;
    const block = { sprite: BLOCKS[secureRng.int(BLOCKS.length)], off: (secureRng.int(9) - 4) * 2 };
    if (ok) {
      play('pop');
      setStack((s) => [...s, block]);
    } else {
      setFell(true);
      setActive(false);
      play('boom');
      g.finish(0, `Tower toppled at ${n} blocks`);
      r.show(bet, 0, `The tower toppled at ${n} block${n === 1 ? '' : 's'}!`);
    }
  }
  function cash() {
    const payout = Math.floor(bet * mult);
    setActive(false);
    g.finish(payout, `Cashed out at ${n} blocks (${mult}x)`);
    r.show(bet, payout, `Cashed out at ${mult}x`);
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="min-h-[380px]" style={{ background: 'linear-gradient(#5fa8e8,#a8d8ff 70%,#5cb85c 70%,#1e5e20)' }}>
        {r.burst}
        <div className="absolute top-3 left-4 text-2xl font-extrabold text-black/80 tabular-nums">{mult.toFixed(2)}x</div>
        <div className="absolute top-4 right-4 text-xs text-black/70">Next block: {blockDropMultiplier(n + 1)}x</div>
        <div className="flex flex-col-reverse items-center justify-start h-[320px] pt-8 overflow-hidden">
          {stack.map((b, i) => (
            <motion.div key={i} initial={{ y: -300 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} style={{ marginLeft: b.off }}>
              <Pixel name={b.sprite} size={34} />
            </motion.div>
          ))}
          {fell && <motion.div initial={{ rotate: 0, x: 0 }} animate={{ rotate: 70, x: 120, y: 80, opacity: 0 }} transition={{ duration: 0.8 }} className="absolute bottom-24"><Pixel name="tnt" size={34} /></motion.div>}
        </div>
        <div className="relative"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={active} />
        {active ? (
          <div className="flex gap-2"><button className="btn-emerald" onClick={drop}>Drop block</button><button className="btn-void" disabled={n === 0} onClick={cash}>Cash out {gold(Math.floor(bet * mult))}</button></div>
        ) : <button className="btn-void px-10" onClick={start}>START</button>}
      </div>
    </GameShell>
  );
}
