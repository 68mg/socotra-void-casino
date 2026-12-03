/** Lucky Dice, Double Dice, Coin Flip, Lucky Wheel, Gold Wheel. */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { luckyDiceBp, DOUBLE_DICE, COIN_PAY, LUCKY_WHEEL, LUCKY_WHEEL_SEGMENTS, GOLD_WHEEL } from './logic/instant';
import { useResult, ResultLine, Stage, OptionButtons, useWait } from './common';
import { useStore } from '../hooks/useStore';
import { COSMETICS } from '../services/progression';
import { play } from '../services/sound';
import { gold } from '../utils/format';

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  const skin = useStore((s) => COSMETICS.find((c) => c.id === s.equipped.dice)?.value ?? '#f5f5f5');
  const dots: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <motion.div animate={rolling ? { rotate: [0, 90, 180, 270, 360], y: [0, -30, 0] } : { rotate: 0 }} transition={{ duration: 0.5, repeat: rolling ? Infinity : 0 }}
      className="w-20 h-20 rounded-xl grid grid-cols-3 grid-rows-3 p-2.5 shadow-xl border-2 border-black/30" style={{ background: skin }} aria-label={`Die showing ${value}`}>
      {Array.from({ length: 9 }, (_, i) => <div key={i} className="flex items-center justify-center">{dots[value]?.includes(i) && <div className="w-3 h-3 rounded-sm bg-zinc-900" />}</div>)}
    </motion.div>
  );
}

export function LuckyDice({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [target, setTarget] = useState(50);
  const [dir, setDir] = useState<'under' | 'over'>('under');
  const [roll, setRoll] = useState<number | null>(null);
  const wait = useWait();
  const r = useResult();
  const m = luckyDiceBp(target) / 10000;
  async function go() {
    const out = await g.instant(bet, { target, dir });
    if (!out) return;
    for (let i = 0; i < 8; i++) { setRoll(1 + Math.floor(Math.random() * 100)); play('tick'); await wait(50); }
    setRoll(out.detail.roll as number);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const lo = dir === 'under' ? 0 : 100 - target;
  const hi = dir === 'under' ? target : 100;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'linear-gradient(#0a1a4a,#050a1e)' }}>
        {r.burst}
        <div className="text-center text-6xl font-extrabold tabular-nums void-text h-20">{roll ?? '—'}</div>
        <div className="relative h-4 rounded-full bg-red-500/50 my-6">
          <div className="absolute h-4 rounded-full bg-emerald" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
          {roll !== null && <motion.div className="absolute -top-2 w-2 h-8 rounded bg-white shadow" animate={{ left: `calc(${roll}% - 4px)` }} />}
        </div>
        <div className="grid grid-cols-3 text-center text-sm">
          <div><div className="label">Win chance</div><div className="font-bold">{target}%</div></div>
          <div><div className="label">Multiplier</div><div className="font-bold text-void">{m.toFixed(4)}x</div></div>
          <div><div className="label">Win</div><div className="font-bold">{gold(Math.floor(bet * m))}</div></div>
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <div>
          <label className="label" htmlFor="chance">Win chance: {target}%</label>
          <input id="chance" type="range" min={2} max={95} value={target} onChange={(e) => setTarget(+e.target.value)} className="w-full accent-yellow-400" />
        </div>
        <OptionButtons label="Direction" value={dir} onChange={setDir} options={[{ value: 'under', label: `Roll ≤ ${target}` }, { value: 'over', label: `Roll > ${100 - target}` }]} />
        <div className="flex justify-end"><button className="btn-void px-10" disabled={g.busy} onClick={() => void go()}>ROLL</button></div>
      </div>
    </GameShell>
  );
}

export function DoubleDice({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState<keyof typeof DOUBLE_DICE>('over7');
  const [dice, setDice] = useState([3, 4]);
  const [rolling, setRolling] = useState(false);
  const wait = useWait();
  const r = useResult();
  async function go() {
    const out = await g.instant(bet, { pick });
    if (!out) return;
    setRolling(true);
    await wait(800);
    setRolling(false);
    setDice([out.detail.a as number, out.detail.b as number]);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="table-felt">
        {r.burst}
        <div className="flex justify-center gap-6 py-8"><Die value={dice[0]} rolling={rolling} /><Die value={dice[1]} rolling={rolling} /></div>
        <ResultLine message={r.message} />
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <OptionButtons label="Bet on" value={pick} onChange={setPick} options={(Object.keys(DOUBLE_DICE) as (keyof typeof DOUBLE_DICE)[]).map((k) => ({ value: k, label: `${DOUBLE_DICE[k].label} · ${DOUBLE_DICE[k].pay}x` }))} />
        <div className="sm:col-span-2 flex justify-end"><button className="btn-void px-10" disabled={g.busy} onClick={() => void go()}>ROLL</button></div>
      </div>
    </GameShell>
  );
}

export function CoinFlip({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [side, setSide] = useState<'heads' | 'tails'>('heads');
  const [face, setFace] = useState<'heads' | 'tails'>('heads');
  const [spins, setSpins] = useState(0);
  const [streak, setStreak] = useState(0);
  const wait = useWait();
  const r = useResult();
  async function flip() {
    const out = await g.instant(bet, { side });
    if (!out) return;
    const res = out.detail.result as 'heads' | 'tails';
    setSpins((s) => s + 5 + (res !== face ? 0.5 : 0));
    await wait(1100);
    setFace(res);
    out.finalize();
    setStreak((s) => (out.payout ? s + 1 : 0));
    r.show(out.stake, out.payout, out.summary);
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice} side={<div className="panel p-4 text-sm"><div className="label mb-1">Win streak</div><div className="text-2xl font-bold text-void">{streak}</div><p className="text-muted mt-2">Streaks are just for fun — every flip is independent and still 50/50.</p></div>}>
      <Stage style={{ background: 'radial-gradient(circle,#2b1656,#0a0518)' }}>
        {r.burst}
        <div className="flex justify-center py-10" style={{ perspective: 600 }}>
          <motion.div animate={{ rotateY: spins * 360 }} transition={{ duration: 1.1, ease: 'easeOut' }} className="relative w-32 h-32" style={{ transformStyle: 'preserve-3d' }}>
            <div className="absolute inset-0 rounded-full flex items-center justify-center bg-gradient-to-br from-yellow-200 via-gold to-darkgold border-4 border-darkgold" style={{ backfaceVisibility: 'hidden' }}><Pixel name="ingot" size={64} /></div>
            <div className="absolute inset-0 rounded-full flex items-center justify-center bg-gradient-to-br from-zinc-100 via-zinc-400 to-zinc-600 border-4 border-zinc-500" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}><Pixel name="iron" size={64} /></div>
          </motion.div>
        </div>
        <ResultLine message={r.message} />
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <OptionButtons label={`Pick a side · pays ${COIN_PAY}x`} value={side} onChange={setSide} options={[{ value: 'heads', label: 'Gold (heads)' }, { value: 'tails', label: 'Iron (tails)' }]} />
        <div className="sm:col-span-2 flex justify-end"><button className="btn-void px-10" disabled={g.busy} onClick={() => void flip()}>FLIP</button></div>
      </div>
    </GameShell>
  );
}

const ORE_COLORS: Record<string, string> = { coal: '#3a3a3a', iron: '#a8a8a8', gold: '#d8a800', emerald: '#00a060', diamond: '#2ac0c0', netherite: '#5a2a2a' };
const ORE_SPRITE: Record<string, string> = { coal: 'coal', iron: 'iron', gold: 'ingot', emerald: 'emerald', diamond: 'diamond', netherite: 'netherite' };

function WheelSvg({ segments, angle, color, labelFor }: { segments: (string | number)[]; angle: number; color: (s: string | number, i: number) => string; labelFor: (s: string | number) => string }) {
  const n = segments.length;
  return (
    <div className="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto">
      <div className="absolute left-1/2 -top-2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-white drop-shadow" />
      <motion.svg viewBox="-100 -100 200 200" className="w-full h-full" animate={{ rotate: angle }} transition={{ duration: 3.2, ease: [0.12, 0.6, 0.2, 1] }}>
        {segments.map((s, i) => {
          const seg = (2 * Math.PI) / n;
          const a0 = i * seg - Math.PI / 2 - seg / 2;
          const a1 = a0 + seg;
          const p = (a: number, r: number) => `${Math.cos(a) * r} ${Math.sin(a) * r}`;
          const mid = a0 + seg / 2;
          return (
            <g key={i}>
              <path d={`M 0 0 L ${p(a0, 96)} A 96 96 0 0 1 ${p(a1, 96)} Z`} fill={color(s, i)} stroke="#05030B" strokeWidth="0.6" />
              {n <= 24 && <text x={Math.cos(mid) * 74} y={Math.sin(mid) * 74} fill="#fff" fontSize="9" fontWeight="800" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(mid * 180) / Math.PI + 90} ${Math.cos(mid) * 74} ${Math.sin(mid) * 74})`}>{labelFor(s)}</text>}
            </g>
          );
        })}
        <circle r="18" fill="#B57BFF" stroke="#6D28D9" strokeWidth="3" />
      </motion.svg>
    </div>
  );
}

export function LuckyWheel({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState('iron');
  const [angle, setAngle] = useState(0);
  const wait = useWait();
  const r = useResult();
  async function spin() {
    const out = await g.instant(bet, { pick });
    if (!out) return;
    const idx = out.detail.index as number;
    setAngle((a) => a - (a % 360) + 360 * 5 + (360 - (idx * 360) / LUCKY_WHEEL_SEGMENTS.length));
    await wait(3300);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'radial-gradient(circle,#004a2c,#06150f)' }}>
        {r.burst}
        <WheelSvg segments={LUCKY_WHEEL_SEGMENTS} angle={angle} color={(s) => ORE_COLORS[s as string]} labelFor={() => ''} />
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 items-end">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup" aria-label="Pick an ore">
          {LUCKY_WHEEL.map((s) => (
            <button key={s.id} role="radio" aria-checked={pick === s.id} disabled={g.busy} onClick={() => setPick(s.id)} className={`panel-2 p-2 flex flex-col items-center gap-1 ${pick === s.id ? 'ring-2 ring-void' : ''}`}>
              <Pixel name={ORE_SPRITE[s.id]} size={28} /><span className="text-xs capitalize">{s.id}</span><span className="text-xs font-bold text-void">{s.pay}x</span>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-end">
          <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
          <button className="btn-void px-10" disabled={g.busy} onClick={() => void spin()}>SPIN</button>
        </div>
      </div>
    </GameShell>
  );
}

export function GoldWheel({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [angle, setAngle] = useState(0);
  const wait = useWait();
  const r = useResult();
  async function spin() {
    const out = await g.instant(bet);
    if (!out) return;
    const idx = out.detail.index as number;
    setAngle((a) => a - (a % 360) + 360 * 5 + (360 - (idx * 360) / GOLD_WHEEL.length));
    await wait(3300);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const color = (m: number) => (m === 0 ? '#1a1426' : m < 2 ? '#4c1d95' : m < 3 ? '#7c3aed' : m < 5 ? '#B57BFF' : '#2EE6A8');
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'radial-gradient(circle,#2b1656,#0a0518)' }}>
        {r.burst}
        <WheelSvg segments={GOLD_WHEEL} angle={angle} color={(m) => color(m as number)} labelFor={(m) => `${m}x`} />
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <button className="btn-void px-10" disabled={g.busy} onClick={() => void spin()}>SPIN</button>
      </div>
    </GameShell>
  );
}
