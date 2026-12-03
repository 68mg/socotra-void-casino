import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { RED, RouletteBet, RouletteBetType, rouletteWins } from './logic/instant';
import { useResult, ResultLine, useWait, Stage, OptionButtons } from './common';
import { play } from '../services/sound';
import { gold } from '../utils/format';

const EU_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const US_ORDER = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, 37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const label = (n: number) => (n === 37 ? '00' : String(n));
const colorOf = (n: number) => (n === 0 || n === 37 ? '#0a8a4a' : RED.has(n) ? '#c62828' : '#1b1b1b');
const key = (b: { type: RouletteBetType; value: number }) => `${b.type}:${b.value}`;

export default function Roulette({ id }: { id: string }) {
  const american = id === 'american-roulette';
  const g = useGame(id);
  const order = american ? US_ORDER : EU_ORDER;
  const [chip, setChip] = useState(10);
  const [bets, setBets] = useState<Record<string, RouletteBet>>({});
  const [angle, setAngle] = useState(0);
  const [last, setLast] = useState<number | null>(null);
  const [historyN, setHistoryN] = useState<number[]>([]);
  const wait = useWait();
  const r = useResult();
  const total = useMemo(() => Object.values(bets).reduce((s, b) => s + b.amount, 0), [bets]);

  const place = (type: RouletteBetType, value = 0) => {
    if (g.busy) return;
    play('click');
    setBets((prev) => {
      const k = key({ type, value });
      const cur = prev[k];
      return { ...prev, [k]: { type, value, amount: (cur?.amount ?? 0) + chip } };
    });
  };

  async function spin() {
    if (!total) return;
    const list = Object.values(bets);
    const out = await g.instant(total, { bets: list });
    if (!out) return;
    const pocket = out.detail.pocket as number;
    const idx = order.indexOf(pocket);
    const seg = 360 / order.length;
    const target = 360 * 6 + (360 - idx * seg);
    setAngle((a) => a - (a % 360) + target);
    await wait(3200);
    setLast(pocket);
    setHistoryN((h) => [pocket, ...h].slice(0, 14));
    out.finalize();
    r.show(out.stake, out.payout, `${out.summary} — ${out.payout ? `paid ${gold(out.payout)}` : 'no winning bets'}`);
  }

  const amountAt = (type: RouletteBetType, value = 0) => bets[key({ type, value })]?.amount;
  const Spot = ({ type, value = 0, children, className = '', bg }: { type: RouletteBetType; value?: number; children: React.ReactNode; className?: string; bg?: string }) => {
    const a = amountAt(type, value);
    const hit = last !== null && rouletteWins({ type, value, amount: 1 }, last);
    return (
      <button type="button" onClick={() => place(type, value)} className={`relative border border-white/20 text-xs sm:text-sm font-bold flex items-center justify-center hover:brightness-125 ${hit ? 'ring-2 ring-void z-10' : ''} ${className}`} style={{ background: bg }}>
        {children}
        {a ? <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-void text-black text-[10px] flex items-center justify-center shadow">{a >= 1000 ? `${Math.floor(a / 1000)}k` : a}</span> : null}
      </button>
    );
  };

  const rows = [3, 2, 1];
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">Last results</h2><div className="flex flex-wrap gap-1.5">{historyN.length ? historyN.map((n, i) => <span key={i} className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: colorOf(n) }}>{label(n)}</span>) : <span className="text-sm text-muted">No spins yet.</span>}</div></div>}>
      <Stage className="table-felt">
        {r.burst}
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-56 h-56 sm:w-64 sm:h-64">
            <div className="absolute left-1/2 -top-2 -translate-x-1/2 z-10 w-0 h-0 border-l-8 border-r-8 border-t-[14px] border-l-transparent border-r-transparent border-t-gold" />
            <motion.svg viewBox="-100 -100 200 200" className="w-full h-full drop-shadow-xl" animate={{ rotate: angle }} transition={{ duration: 3, ease: [0.15, 0.6, 0.2, 1] }}>
              <circle r="98" fill="#5a3a1a" />
              {order.map((n, i) => {
                const seg = (2 * Math.PI) / order.length;
                const a0 = i * seg - Math.PI / 2 - seg / 2;
                const a1 = a0 + seg;
                const p = (a: number, rr: number) => `${Math.cos(a) * rr} ${Math.sin(a) * rr}`;
                const mid = a0 + seg / 2;
                return (
                  <g key={n}>
                    <path d={`M ${p(a0, 92)} A 92 92 0 0 1 ${p(a1, 92)} L ${p(a1, 60)} A 60 60 0 0 0 ${p(a0, 60)} Z`} fill={colorOf(n)} stroke="#B8860B" strokeWidth="0.5" />
                    <text x={Math.cos(mid) * 80} y={Math.sin(mid) * 80} fill="#fff" fontSize="7" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform={`rotate(${(mid * 180) / Math.PI + 90} ${Math.cos(mid) * 80} ${Math.sin(mid) * 80})`}>{label(n)}</text>
                  </g>
                );
              })}
              <circle r="58" fill="#1a0f30" stroke="#6D28D9" strokeWidth="2" />
              <circle r="18" fill="#B57BFF" />
            </motion.svg>
          </div>
          <ResultLine message={r.message} />
          <div className="w-full overflow-x-auto pb-2">
            <div className="min-w-[560px] grid grid-cols-[48px_repeat(12,1fr)_48px] gap-0.5 text-white">
              <div className="row-span-3 grid gap-0.5" style={{ gridTemplateRows: american ? '1fr 1fr' : '1fr' }}>
                <Spot type="straight" value={0} bg={colorOf(0)} className="h-full">0</Spot>
                {american && <Spot type="straight" value={37} bg={colorOf(37)} className="h-full">00</Spot>}
              </div>
              {rows.map((row) => (
                <div key={row} className="contents">
                  {Array.from({ length: 12 }, (_, c) => c * 3 + row).map((n) => <Spot key={n} type="straight" value={n} bg={colorOf(n)} className="h-11">{n}</Spot>)}
                  <Spot type="column" value={row} bg="#0d4d2a" className="h-11">2:1</Spot>
                </div>
              ))}
              <div />
              {[1, 2, 3].map((d) => <Spot key={d} type="dozen" value={d} bg="#0d4d2a" className="col-span-4 h-10">{d === 1 ? '1st' : d === 2 ? '2nd' : '3rd'} 12</Spot>)}
              <div />
              <div />
              <Spot type="low" bg="#0d4d2a" className="col-span-2 h-10">1–18</Spot>
              <Spot type="even" bg="#0d4d2a" className="col-span-2 h-10">EVEN</Spot>
              <Spot type="red" bg="#c62828" className="col-span-2 h-10">RED</Spot>
              <Spot type="black" bg="#1b1b1b" className="col-span-2 h-10">BLACK</Spot>
              <Spot type="odd" bg="#0d4d2a" className="col-span-2 h-10">ODD</Spot>
              <Spot type="high" bg="#0d4d2a" className="col-span-2 h-10">19–36</Spot>
            </div>
          </div>
        </div>
      </Stage>
      <div className="panel p-4 mt-4 flex flex-wrap items-end gap-4">
        <OptionButtons label="Chip value" value={chip} onChange={setChip} options={[1, 10, 50, 100, 500, 1000].map((v) => ({ value: v, label: v.toLocaleString() }))} />
        <div className="ml-auto flex items-center gap-3">
          <div className="text-sm"><span className="text-muted">Total bet </span><span className="font-bold text-void tabular-nums">{gold(total)}</span></div>
          <button className="btn-ghost" disabled={g.busy || !total} onClick={() => setBets({})}>Clear</button>
          <button className="btn-void px-8" disabled={g.busy || !total} onClick={() => void spin()}>SPIN</button>
        </div>
      </div>
    </GameShell>
  );
}
