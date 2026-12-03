/** Elytra Crash (canvas), Gold Plinko (canvas) and Ender Pearl Drop. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { crashPoint, PLINKO_TABLES, PLINKO_ROWS } from './logic/instant';
import { secureRng } from './logic/rng';
import { useResult, ResultLine, Stage, OptionButtons, useReducedMotion, useWait } from './common';
import { play } from '../services/sound';
import { gold } from '../utils/format';

const GROWTH = 0.12; // multiplier = e^(0.12·t)

export function ElytraCrash({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [auto, setAuto] = useState<string>('2.00');
  const [m, setM] = useState(1);
  const [phase, setPhase] = useState<'idle' | 'flying' | 'crashed' | 'cashed'>('idle');
  const [history, setHistory] = useState<number[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const run = useRef<{ crash: number; start: number; raf: number; cashed: boolean; m: number; stake: number } | null>(null);
  const r = useResult();
  const reduced = useReducedMotion();

  useEffect(() => {
    g.onAbandon(() => {
      const cur = run.current;
      if (!cur || cur.cashed || cur.m >= cur.crash) return null;
      return Math.floor(cur.stake * cur.m);
    });
    return () => { if (run.current) cancelAnimationFrame(run.current.raf); };
  }, [g]);

  function draw(mult: number, crashed: boolean) {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const w = (c.width = c.clientWidth * devicePixelRatio);
    const h = (c.height = c.clientHeight * devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(0, (h * i) / 6); ctx.lineTo(w, (h * i) / 6); ctx.stroke();
    }
    const tMax = Math.max(8, Math.log(mult) / GROWTH);
    const maxM = Math.max(2, mult * 1.1);
    ctx.lineWidth = 4 * devicePixelRatio;
    ctx.strokeStyle = crashed ? '#e03a3a' : '#B57BFF';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
    ctx.beginPath();
    const tNow = Math.log(mult) / GROWTH;
    for (let i = 0; i <= 60; i++) {
      const t = (tNow * i) / 60;
      const x = (t / tMax) * w * 0.9;
      const y = h - ((Math.exp(GROWTH * t) - 1) / (maxM - 1)) * h * 0.85 - 6;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  function launch() {
    r.setMessage(null);
    const target = parseFloat(auto);
    if (!g.start(bet)) return;
    const crash = crashPoint(secureRng);
    const st = { crash, start: performance.now(), raf: 0, cashed: false, m: 1, stake: bet };
    run.current = st;
    setPhase('flying');
    const tick = () => {
      const t = (performance.now() - st.start) / 1000;
      let mult = Math.floor(Math.exp(GROWTH * t * (reduced ? 4 : 1)) * 100) / 100;
      if (Number.isFinite(target) && target >= 1.01 && mult >= target && target <= crash) {
        mult = target;
        st.m = mult; setM(mult); draw(mult, false);
        return cashOut();
      }
      if (mult >= crash) {
        st.m = crash; setM(crash); draw(crash, true);
        setPhase('crashed'); play('boom');
        setHistory((h) => [crash, ...h].slice(0, 12));
        g.finish(0, `Crashed at ${crash.toFixed(2)}x`);
        r.show(bet, 0, `Crashed at ${crash.toFixed(2)}x`);
        run.current = null;
        return;
      }
      st.m = mult; setM(mult); draw(mult, false);
      if (Math.floor(mult * 10) !== Math.floor((mult - 0.01) * 10)) play('tick');
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }
  function cashOut() {
    const st = run.current;
    if (!st || st.cashed) return;
    st.cashed = true;
    cancelAnimationFrame(st.raf);
    const payout = Math.floor(st.stake * st.m);
    setPhase('cashed');
    setHistory((h) => [st.crash, ...h].slice(0, 12));
    g.finish(payout, `Cashed out at ${st.m.toFixed(2)}x (flight crashed at ${st.crash.toFixed(2)}x)`);
    r.show(st.stake, payout, `Cashed out at ${st.m.toFixed(2)}x — flight would have crashed at ${st.crash.toFixed(2)}x`);
    run.current = null;
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">Recent flights</h2><div className="flex flex-wrap gap-1.5">{history.length ? history.map((x, i) => <span key={i} className={`chip ${x >= 2 ? 'bg-emerald/20 text-emerald' : 'bg-red-500/20 text-red-300'}`}>{x.toFixed(2)}x</span>) : <span className="text-sm text-muted">No flights yet.</span>}</div></div>}>
      <Stage className="h-[340px] p-0" style={{ background: 'linear-gradient(#1a0b2e,#05030a)' }}>
        {r.burst}
        <canvas ref={canvas} className="absolute inset-0 w-full h-full" aria-hidden />
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <motion.div animate={phase === 'flying' ? { y: [0, -6, 0] } : {}} transition={{ repeat: Infinity, duration: 0.8 }}><Pixel name={phase === 'crashed' ? 'fire' : 'elytra'} size={56} /></motion.div>
          <div className={`text-5xl font-extrabold tabular-nums ${phase === 'crashed' ? 'text-red-400' : 'void-text'}`}>{m.toFixed(2)}x</div>
          <div className="mt-2 px-4"><ResultLine message={r.message} /></div>
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={phase === 'flying'} />
        <div>
          <label className="label" htmlFor="auto">Auto cash-out (leave blank for manual)</label>
          <input id="auto" className="input mt-1" inputMode="decimal" value={auto} disabled={phase === 'flying'} onChange={(e) => setAuto(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        <div className="sm:col-span-2 flex justify-end">
          {phase === 'flying' ? <button className="btn-emerald px-10 text-lg" onClick={cashOut}>CASH OUT {gold(Math.floor(bet * m))}</button> : <button className="btn-void px-10 text-lg" onClick={launch}>LAUNCH</button>}
        </div>
      </div>
    </GameShell>
  );
}

export function Plinko({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(50);
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [lastSlot, setLastSlot] = useState<number | null>(null);
  const [inFlight, setInFlight] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const balls = useRef<{ path: number[]; t0: number; done: () => void }[]>([]);
  const raf = useRef(0);
  const reduced = useReducedMotion();
  const r = useResult();
  const table = PLINKO_TABLES[risk];
  const ROW_MS = reduced ? 20 : 150;

  useEffect(() => {
    const loop = () => {
      const c = canvas.current;
      if (c) {
        const ctx = c.getContext('2d')!;
        const w = (c.width = c.clientWidth * devicePixelRatio);
        const h = (c.height = c.clientHeight * devicePixelRatio);
        ctx.clearRect(0, 0, w, h);
        const gap = w / (PLINKO_ROWS + 3);
        const top = gap;
        const pegY = (row: number) => top + row * ((h - top - gap * 0.6) / (PLINKO_ROWS + 1));
        ctx.fillStyle = '#dcc7ff99';
        for (let row = 0; row < PLINKO_ROWS; row++) {
          for (let k = 0; k <= row + 2; k++) {
            const x = w / 2 + (k - (row + 2) / 2) * gap;
            ctx.beginPath(); ctx.arc(x, pegY(row), 3 * devicePixelRatio, 0, Math.PI * 2); ctx.fill();
          }
        }
        const now = performance.now();
        balls.current = balls.current.filter((b) => {
          const prog = (now - b.t0) / ROW_MS;
          const i = Math.min(PLINKO_ROWS, Math.floor(prog));
          const f = Math.min(1, prog - i);
          const offset = (n: number) => b.path.slice(0, n).reduce((s, d) => s + (d ? 0.5 : -0.5), 0);
          const x0 = offset(i), x1 = offset(Math.min(PLINKO_ROWS, i + 1));
          const x = w / 2 + (x0 + (x1 - x0) * f) * gap;
          const y = pegY(i - 1 < 0 ? -0.6 : i - 1) + (pegY(i) - pegY(i - 1 < 0 ? -0.6 : i - 1)) * f - Math.sin(f * Math.PI) * gap * 0.25;
          ctx.fillStyle = '#3EE6D2'; ctx.shadowColor = '#B57BFF'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(x, y, 6 * devicePixelRatio, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          if (prog >= PLINKO_ROWS + 0.2) { b.done(); return false; }
          return true;
        });
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [ROW_MS]);

  async function drop() {
    const out = await g.instant(bet, { risk });
    if (!out) return;
    setInFlight((n) => n + 1);
    balls.current.push({
      path: out.detail.path as number[], t0: performance.now(), done: () => {
        out.finalize();
        setInFlight((n) => n - 1);
        setLastSlot(out.detail.slot as number);
        r.show(out.stake, out.payout, out.summary);
      },
    });
  }
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="p-2" style={{ background: 'radial-gradient(circle at 50% 0%,#2b1656,#0a0518)' }}>
        {r.burst}
        <canvas ref={canvas} className="w-full h-[360px] sm:h-[420px]" aria-label="Plinko board" />
        <div className="grid gap-0.5 px-2" style={{ gridTemplateColumns: `repeat(${table.length},1fr)` }}>
          {table.map((m, i) => (
            <div key={i} className={`rounded text-[10px] sm:text-xs font-bold text-center py-1 ${lastSlot === i ? 'ring-2 ring-white' : ''}`} style={{ background: m >= 3 ? '#e03a3a' : m >= 1 ? '#d88a1a' : '#5a4a1a', color: '#fff' }}>{m}x</div>
          ))}
        </div>
        <div className="mt-2"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} />
        <OptionButtons label="Risk" value={risk} onChange={setRisk} disabled={inFlight > 0} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} />
        <button className="btn-void px-10" disabled={g.busy} onClick={() => void drop()}>DROP</button>
      </div>
    </GameShell>
  );
}

export function PearlDrop({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [target, setTarget] = useState(2);
  const [result, setResult] = useState<number | null>(null);
  const [flying, setFlying] = useState(false);
  const wait = useWait();
  const r = useResult();
  const chance = 0.97 / target;
  async function throwPearl() {
    r.setMessage(null);
    const out = await g.instant(bet, { target });
    if (!out) return;
    setFlying(true);
    setResult(null);
    await wait(900);
    setFlying(false);
    setResult(out.detail.result as number);
    out.finalize();
    r.show(out.stake, out.payout, out.summary + (out.payout ? ` — beat ${target}x!` : ` — needed ${target}x`));
  }
  const dist = result ? Math.min(100, (Math.log(result) / Math.log(1000)) * 100) : 0;
  const tdist = Math.min(100, (Math.log(target) / Math.log(1000)) * 100);
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage className="h-[300px]" style={{ background: 'linear-gradient(#0a0614,#1a0f2e 60%,#e8e6b0 60%,#c8c690)' }}>
        {r.burst}
        <div className="absolute left-0 right-0 top-[60%] h-1 bg-black/20" />
        <div className="absolute top-[60%] -translate-y-full" style={{ left: `calc(${4 + tdist * 0.9}% )` }}>
          <div className="w-0.5 h-24 bg-emerald" /><span className="absolute -top-5 -translate-x-1/2 text-xs font-bold text-emerald">{target}x</span>
        </div>
        <motion.div className="absolute" style={{ top: '48%' }} initial={false}
          animate={flying ? { left: ['4%', '50%', '90%'], top: ['48%', '10%', '48%'], rotate: 720 } : { left: `${4 + dist * 0.9}%`, top: '48%' }} transition={{ duration: flying ? 0.9 : 0.3 }}>
          <Pixel name="pearl" size={36} />
        </motion.div>
        <div className="absolute inset-x-0 bottom-6 text-center">
          <div className="text-4xl font-extrabold void-text tabular-nums">{result ? `${result.toFixed(2)}x` : '—'}</div>
          <ResultLine message={r.message} />
        </div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <div>
          <label className="label" htmlFor="target">Target {target.toFixed(2)}x · win chance {(chance * 100).toFixed(2)}%</label>
          <input id="target" type="range" min={0} max={1000} value={Math.round((Math.log(target) / Math.log(1000)) * 1000)} onChange={(e) => setTarget(Math.max(1.01, Math.floor(Math.pow(1000, +e.target.value / 1000) * 100) / 100))} className="w-full accent-emerald-400" />
          <div className="flex gap-1 mt-1">{[1.5, 2, 5, 10, 100].map((t) => <button key={t} className="chip border border-white/10 hover:border-void" onClick={() => setTarget(t)}>{t}x</button>)}</div>
        </div>
        <div className="sm:col-span-2 flex justify-end"><button className="btn-void px-10" disabled={g.busy || flying} onClick={() => void throwPearl()}>THROW · win {gold(Math.floor(bet * target))}</button></div>
      </div>
    </GameShell>
  );
}
