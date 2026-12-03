/** Races (pig, horse, minecart, boat), Mob Battles, Rock Paper Scissors, Fishing Fortune, Villager's Mystery. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { RACES, racerPay, MOBS, mobOdds, RPS_PAY, FISH_PRIZES, VILLAGER_PRIZES, Prize } from './logic/instant';
import { useResult, ResultLine, Stage, useWait, useReducedMotion } from './common';
import { play } from '../services/sound';

const TRACKS: Record<string, { bg: string; lane: string }> = {
  pig: { bg: 'linear-gradient(#7a5a3a,#4a3420)', lane: 'rgba(0,0,0,.18)' },
  horse: { bg: 'linear-gradient(#5cb85c,#2e7d32)', lane: 'rgba(255,255,255,.12)' },
  minecart: { bg: 'linear-gradient(#3a3a3a,#1a1a1a)', lane: 'repeating-linear-gradient(90deg,#8b5a2b 0 6px,transparent 6px 18px)' },
  boat: { bg: 'linear-gradient(#2a6ac8,#123a7a)', lane: 'rgba(255,255,255,.08)' },
};

export function Race({ id }: { id: string }) {
  const kind = id.replace('-racing', '');
  const race = RACES[kind];
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState(0);
  const [pos, setPos] = useState<number[]>(race.map(() => 0));
  const [running, setRunning] = useState(false);
  const raf = useRef(0);
  const reduced = useReducedMotion();
  const r = useResult();
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  async function start() {
    r.setMessage(null);
    const out = await g.instant(bet, { pick });
    if (!out) return;
    const order = out.detail.order as number[];
    // Finish times follow the drawn order; the jitter is cosmetic only.
    const finish = race.map((_, i) => 4000 + order.indexOf(i) * 380 + Math.random() * 120);
    const speed = reduced ? 12 : 1;
    setRunning(true);
    const t0 = performance.now();
    let lastTick = 0;
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = (performance.now() - t0) * speed;
        setPos(finish.map((f, i) => {
          const p = Math.min(1, t / f);
          return p + Math.sin(t / 200 + i) * 0.01 * (1 - p);
        }));
        if (t - lastTick > 400) { lastTick = t; play('tick'); }
        if (t < Math.max(...finish)) raf.current = requestAnimationFrame(tick);
        else resolve();
      };
      raf.current = requestAnimationFrame(tick);
    });
    setRunning(false);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const t = TRACKS[kind];
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="p-0" style={{ background: t.bg }}>
        {r.burst}
        <div className="relative py-3">
          <div className="absolute right-[6%] top-0 bottom-0 w-2" style={{ background: 'repeating-linear-gradient(#fff 0 8px,#000 8px 16px)' }} />
          {race.map((racer, i) => (
            <div key={racer.name} className="relative h-14 border-b border-black/20" style={{ background: t.lane }}>
              <span className="absolute left-2 top-1 text-[10px] font-bold text-white/80 drop-shadow">{i + 1}. {racer.name}</span>
              <div className="absolute top-3" style={{ left: `calc(${pos[i] * 86}% + 4px)`, transform: kind === 'horse' ? 'scaleX(-1)' : undefined }}>
                <motion.div animate={running ? { y: [0, -4, 0] } : {}} transition={{ repeat: Infinity, duration: 0.25 + i * 0.03 }}><Pixel name={racer.sprite} size={34} /></motion.div>
              </div>
              {pick === i && <span className="absolute right-2 top-1 chip bg-void text-black">YOUR PICK</span>}
            </div>
          ))}
        </div>
        <div className="px-4 pb-3"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Pick a racer">
          {race.map((racer, i) => (
            <button key={racer.name} role="radio" aria-checked={pick === i} disabled={running || g.busy} onClick={() => setPick(i)} className={`panel-2 p-2 flex items-center gap-2 text-left ${pick === i ? 'ring-2 ring-void' : ''}`}>
              <Pixel name={racer.sprite} size={24} /><span className="flex-1 text-sm truncate">{racer.name}</span><span className="text-void font-bold text-sm">{racerPay(race, i)}x</span>
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-end">
          <BetInput value={bet} onChange={setBet} gameId={id} disabled={running || g.busy} />
          <button className="btn-void px-10" disabled={running || g.busy} onClick={() => void start()}>START RACE</button>
        </div>
      </div>
    </GameShell>
  );
}

export function MobBattle({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [a, setA] = useState(0);
  const [b, setB] = useState(4);
  const [pick, setPick] = useState<0 | 1>(0);
  const [hp, setHp] = useState([100, 100]);
  const [fighting, setFighting] = useState(false);
  const wait = useWait();
  const r = useResult();
  const odds = mobOdds(a, b);
  async function fight() {
    r.setMessage(null);
    const out = await g.instant(bet, { a, b, pick });
    if (!out) return;
    const winner = out.detail.winner as number;
    setFighting(true);
    let h = [100, 100];
    setHp(h);
    // Cosmetic exchange of blows that always ends with the drawn winner standing.
    for (let i = 0; i < 6; i++) {
      const hitLoser = i % 2 === 0;
      const target = hitLoser ? 1 - winner : winner;
      const dmg = hitLoser ? 18 + (i === 4 ? 30 : 0) : 12;
      h = h.map((v, j) => (j === target ? Math.max(i === 4 && hitLoser ? 0 : 5, v - dmg) : v));
      setHp([...h]);
      play(hitLoser ? 'pop' : 'tick');
      await wait(350);
      if (h[1 - winner] === 0) break;
    }
    setHp(h.map((v, j) => (j === winner ? Math.max(v, 10) : 0)));
    setFighting(false);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const Mob = ({ idx, side }: { idx: number; side: 0 | 1 }) => (
    <div className="flex flex-col items-center gap-2 w-36">
      <motion.div animate={fighting ? { x: side === 0 ? [0, 30, 0] : [0, -30, 0] } : {}} transition={{ repeat: Infinity, duration: 0.7, delay: side * 0.35 }}>
        <Pixel name={MOBS[idx].sprite} size={72} />
      </motion.div>
      <div className="font-bold">{MOBS[idx].name}</div>
      <div className="w-full h-2 rounded bg-black/50"><div className="h-2 rounded bg-red-500 transition-all" style={{ width: `${hp[side]}%` }} /></div>
      <select className="input py-1 text-sm" value={idx} disabled={fighting || g.busy} onChange={(e) => (side === 0 ? setA(+e.target.value) : setB(+e.target.value))} aria-label={`Fighter ${side + 1}`}>
        {MOBS.map((m, i) => <option key={m.id} value={i} disabled={i === (side === 0 ? b : a)}>{m.name} (power {m.power})</option>)}
      </select>
      <button className={`btn-sm w-full btn ${pick === side ? 'bg-void text-black' : 'bg-white/5 border border-white/10'}`} disabled={fighting} onClick={() => setPick(side)}>
        Back · {(side === 0 ? odds.payA : odds.payB)}x ({((side === 0 ? odds.pa : odds.pb) * 100).toFixed(0)}%)
      </button>
    </div>
  );
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'radial-gradient(circle,#2a1a1a,#0a0606)' }}>
        {r.burst}
        <div className="flex items-start justify-center gap-4 sm:gap-10">
          <Mob idx={a} side={0} />
          <div className="font-pixel text-void mt-8">VS</div>
          <Mob idx={b} side={1} />
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={fighting || g.busy} />
        <button className="btn-void px-10" disabled={fighting || g.busy} onClick={() => void fight()}>FIGHT!</button>
      </div>
    </GameShell>
  );
}

const MOVES = [
  { id: 'rock', label: 'Rock', sprite: 'coal' },
  { id: 'paper', label: 'Paper', sprite: 'book' },
  { id: 'scissors', label: 'Scissors', sprite: 'sword' },
];
export function Rps({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [mine, setMine] = useState<string | null>(null);
  const [cpu, setCpu] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const wait = useWait();
  const r = useResult();
  async function go(move: string) {
    r.setMessage(null);
    setMine(move);
    setCpu(null);
    const out = await g.instant(bet, { move });
    if (!out) return;
    setShaking(true);
    await wait(900);
    setShaking(false);
    setCpu(out.detail.cpu as string);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const sp = (m: string | null) => MOVES.find((x) => x.id === m)?.sprite ?? 'rps';
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'radial-gradient(circle,#2a2a2a,#0a0a0a)' }}>
        {r.burst}
        <div className="flex items-center justify-around py-6">
          <div className="text-center"><div className="label mb-2">You</div><motion.div animate={shaking ? { y: [0, -16, 0] } : {}} transition={{ repeat: Infinity, duration: 0.3 }}><Pixel name={sp(mine)} size={80} /></motion.div></div>
          <div className="font-pixel text-void">VS</div>
          <div className="text-center"><div className="label mb-2">Iron Golem</div><motion.div animate={shaking ? { y: [0, -16, 0] } : {}} transition={{ repeat: Infinity, duration: 0.3 }}><Pixel name={cpu ? sp(cpu) : 'golem'} size={80} /></motion.div></div>
        </div>
        <ResultLine message={r.message} />
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy || shaking} />
        <div className="flex gap-2">{MOVES.map((m) => <button key={m.id} className="btn-void" disabled={g.busy || shaking} onClick={() => void go(m.id)}><Pixel name={m.sprite} size={18} />{m.label}</button>)}</div>
      </div>
      <p className="text-xs text-muted mt-2">Win pays {RPS_PAY}x · tie returns your stake.</p>
    </GameShell>
  );
}

function PrizeGame({ id, table, title, action, scene }: { id: string; table: Prize[]; title: string; action: string; scene: 'fish' | 'villager' }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [prize, setPrize] = useState<Prize | null>(null);
  const [waiting, setWaiting] = useState(false);
  const wait = useWait();
  const r = useResult();
  async function go() {
    r.setMessage(null);
    setPrize(null);
    const out = await g.instant(bet);
    if (!out) return;
    setWaiting(true);
    await wait(scene === 'fish' ? 1600 : 1200);
    setWaiting(false);
    setPrize(table.find((p) => p.id === out.detail.prize) ?? null);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">{title}</h2><ul className="text-sm space-y-1">{table.map((p) => <li key={p.id} className={`flex items-center gap-2 ${prize?.id === p.id ? 'text-void font-bold' : ''}`}><Pixel name={p.sprite} size={16} /><span className="flex-1 truncate">{p.label}</span><span>{p.mult}x</span></li>)}</ul></div>}>
      <Stage className="min-h-[300px]" style={{ background: scene === 'fish' ? 'linear-gradient(#7ab8ff 0%,#7ab8ff 35%,#1d4a9a 35%,#0a1a4a)' : 'linear-gradient(#a8d8ff,#e8d8a8 65%,#8b5a2b 65%)' }}>
        {r.burst}
        <div className="flex flex-col items-center justify-center h-[240px] relative">
          {scene === 'fish' ? (
            <>
              <div className="absolute top-2 left-[20%]"><Pixel name="boat" size={64} /></div>
              <div className="absolute top-14 left-[calc(20%+48px)] w-px bg-white/70" style={{ height: waiting ? 120 : 70 }} />
              <motion.div className="absolute" style={{ top: waiting ? 175 : 125, left: 'calc(20% + 40px)' }} animate={waiting ? { y: [0, 6, 0] } : {}} transition={{ repeat: Infinity, duration: 0.4 }}>
                {prize ? <motion.div initial={{ y: 60, scale: 0.5 }} animate={{ y: -40, scale: 1.4 }}><Pixel name={prize.sprite} size={40} /></motion.div> : <div className="w-3 h-3 rounded-full bg-red-500 border border-white" />}
              </motion.div>
            </>
          ) : (
            <div className="flex items-end gap-8">
              <motion.div animate={waiting ? { rotate: [-8, 8, -8] } : {}} transition={{ repeat: Infinity, duration: 0.3 }}><Pixel name="villager" size={96} /></motion.div>
              {prize && <motion.div initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} className="panel px-3 py-2 flex items-center gap-2"><Pixel name={prize.sprite} size={32} /><span className="text-sm font-semibold">{prize.label}</span></motion.div>}
            </div>
          )}
        </div>
        <ResultLine message={r.message} />
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy || waiting} />
        <button className="btn-void px-10" disabled={g.busy || waiting} onClick={() => void go()}>{action}</button>
      </div>
    </GameShell>
  );
}
export const Fishing = ({ id }: { id: string }) => <PrizeGame id={id} table={FISH_PRIZES} title="Catch table" action="CAST LINE" scene="fish" />;
export const Villager = ({ id }: { id: string }) => <PrizeGame id={id} table={VILLAGER_PRIZES} title="Possible trades" action="RING THE BELL" scene="villager" />;
