/** Keno, Bingo, Gold Scratch Cards, Treasure Chests. */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '../hooks/useGame';
import { GameShell } from '../components/GameShell';
import { BetInput } from '../components/BetInput';
import { Pixel } from '../components/Pixel';
import { KENO_POOL, KENO_TABLE, BINGO_PAYS, SCRATCH_SYMBOLS, CHEST_PRIZES } from './logic/instant';
import { secureRng, shuffle } from './logic/rng';
import { useResult, ResultLine, Stage, useWait } from './common';
import { play } from '../services/sound';

export function Keno({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(50);
  const [picks, setPicks] = useState<number[]>([]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const wait = useWait();
  const r = useResult();
  const toggle = (n: number) => {
    if (g.busy) return;
    play('click');
    setDrawn([]);
    setPicks((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= 10 ? p : [...p, n]));
  };
  async function play_() {
    const out = await g.instant(bet, { picks });
    if (!out) return;
    setDrawn([]);
    for (const n of out.detail.drawn as number[]) {
      setDrawn((d) => [...d, n]);
      play(picks.includes(n) ? 'coin' : 'tick');
      await wait(160);
    }
    out.finalize();
    r.show(out.stake, out.payout, `${out.summary} — ${out.detail.mult}x`);
  }
  const row = picks.length ? KENO_TABLE[picks.length] : [];
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">Pays for {picks.length || '—'} picks</h2>{picks.length ? <ul className="text-sm space-y-0.5">{row.map((m, h) => m ? <li key={h} className="flex justify-between"><span>{h} hits</span><span className="text-void">{m}x</span></li> : null)}</ul> : <p className="text-sm text-muted">Pick numbers to see the pay table.</p>}</div>}>
      <Stage style={{ background: 'linear-gradient(#0a1a4a,#050a1e)' }}>
        {r.burst}
        <div className="grid grid-cols-8 gap-1.5 max-w-lg mx-auto">
          {Array.from({ length: KENO_POOL }, (_, i) => i + 1).map((n) => {
            const p = picks.includes(n), d = drawn.includes(n);
            return (
              <motion.button key={n} type="button" onClick={() => toggle(n)} animate={d ? { scale: [1, 1.2, 1] } : {}} aria-pressed={p}
                className={`aspect-square rounded-lg text-sm font-bold border ${p && d ? 'bg-emerald text-black border-emerald' : p ? 'bg-void text-black border-void' : d ? 'bg-sky-500/40 border-sky-300' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>{n}</motion.button>
            );
          })}
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={g.busy} onClick={() => { setDrawn([]); setPicks(shuffle(secureRng, Array.from({ length: KENO_POOL }, (_, i) => i + 1)).slice(0, 8)); }}>Quick pick</button>
          <button className="btn-ghost" disabled={g.busy} onClick={() => { setPicks([]); setDrawn([]); }}>Clear</button>
          <button className="btn-void px-8" disabled={g.busy || !picks.length} onClick={() => void play_()}>DRAW</button>
        </div>
      </div>
    </GameShell>
  );
}

const BINGO_LETTERS = 'BINGO';
export function Bingo({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(50);
  const [card, setCard] = useState<number[]>([]);
  const [called, setCalled] = useState<number[]>([]);
  const wait = useWait();
  const r = useResult();
  async function go() {
    r.setMessage(null);
    const out = await g.instant(bet);
    if (!out) return;
    setCard(out.detail.card as number[]);
    setCalled([]);
    for (const n of out.detail.drawn as number[]) {
      setCalled((c) => [...c, n]);
      play('tick');
      await wait(110);
    }
    out.finalize();
    r.show(out.stake, out.payout, `${out.summary} — ${out.detail.mult}x`);
  }
  const set = new Set(called);
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}
      side={<div className="panel p-4"><h2 className="label mb-2">Pays</h2><ul className="text-sm">{BINGO_PAYS.map((m, i) => i ? <li key={i} className="flex justify-between"><span>{i}{i === BINGO_PAYS.length - 1 ? '+' : ''} line{i > 1 ? 's' : ''}</span><span className="text-void">{m}x</span></li> : null)}</ul></div>}>
      <Stage style={{ background: 'radial-gradient(circle,#5a0f2a,#16060c)' }}>
        {r.burst}
        <div className="grid sm:grid-cols-[auto_1fr] gap-4 items-start">
          <div className="mx-auto">
            <div className="grid grid-cols-5 gap-1 w-64">
              {BINGO_LETTERS.split('').map((l) => <div key={l} className="text-center font-pixel text-void text-xs py-1">{l}</div>)}
              {(card.length ? card : Array(25).fill(-1)).map((n, i) => (
                <div key={i} className={`aspect-square rounded-md flex items-center justify-center font-bold text-sm ${n === 0 || set.has(n) ? 'bg-void text-black' : 'bg-[#fbf7ea] text-zinc-900'}`}>{n === 0 ? <Pixel name="star" size={18} /> : n > 0 ? n : ''}</div>
              ))}
            </div>
          </div>
          <div>
            <div className="label mb-2">Called ({called.length}/40)</div>
            <div className="flex flex-wrap gap-1">{called.map((n) => <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${card.includes(n) ? 'bg-emerald text-black' : 'bg-white/10'}`}>{n}</motion.span>)}</div>
          </div>
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput label="Card price" value={bet} onChange={setBet} gameId={id} disabled={g.busy} />
        <button className="btn-void px-10" disabled={g.busy} onClick={() => void go()}>BUY CARD & PLAY</button>
      </div>
    </GameShell>
  );
}

export function Scratch({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(50);
  const [cells, setCells] = useState<string[]>([]);
  const [open, setOpen] = useState<boolean[]>(Array(9).fill(false));
  const [pending, setPending] = useState<null | { finalize: () => void; stake: number; payout: number; summary: string; win: string | null }>(null);
  const [lastWin, setLastWin] = useState<string | null>(null);
  const r = useResult();
  async function buy() {
    r.setMessage(null);
    setLastWin(null);
    const out = await g.instant(bet);
    if (!out) return;
    setCells(out.detail.cells as string[]);
    setOpen(Array(9).fill(false));
    setPending({ finalize: out.finalize, stake: out.stake, payout: out.payout, summary: out.summary, win: out.detail.win as string | null });
  }
  function scratch(i: number) {
    if (!pending || open[i]) return;
    play('pop');
    const n = open.map((v, j) => v || j === i);
    setOpen(n);
    if (n.every(Boolean)) finish();
  }
  function finish() {
    if (!pending) return;
    setOpen(Array(9).fill(true));
    pending.finalize();
    setLastWin(pending.win);
    r.show(pending.stake, pending.payout, pending.summary);
    setPending(null);
  }
  const sprite = (id: string) => SCRATCH_SYMBOLS.find((s) => s.id === id)?.sprite ?? 'coal';
  const winId = pending ? null : lastWin;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'linear-gradient(135deg,#2a2a2a,#0a0a0a)' }}>
        {r.burst}
        <div className="mx-auto max-w-xs rounded-2xl p-4 bg-gradient-to-br from-void to-voiddeep shadow-void">
          <div className="text-center font-pixel text-[10px] text-black mb-3">MATCH 3 TO WIN</div>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 9 }, (_, i) => (
              <button key={i} type="button" onClick={() => scratch(i)} disabled={!pending || open[i]} aria-label={`Scratch panel ${i + 1}`}
                className={`aspect-square rounded-lg flex items-center justify-center ${open[i] || (!pending && cells.length) ? 'bg-[#fbf7ea]' : 'bg-gradient-to-br from-zinc-300 to-zinc-500 hover:brightness-110'} ${winId && cells[i] === winId && open[i] ? 'ring-4 ring-emerald' : ''}`}>
                {(open[i] || (!pending && cells.length > 0)) && cells[i] ? <Pixel name={sprite(cells[i])} size={36} /> : <span className="text-zinc-600 font-pixel text-[8px]">?</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-[1fr_auto] items-end">
        <BetInput label="Card price" value={bet} onChange={setBet} gameId={id} disabled={!!pending || g.busy} />
        {pending ? <button className="btn-emerald px-8" onClick={finish}>Reveal all</button> : <button className="btn-void px-10" disabled={g.busy} onClick={() => void buy()}>BUY CARD</button>}
      </div>
    </GameShell>
  );
}

export function Chests({ id }: { id: string }) {
  const g = useGame(id);
  const [bet, setBet] = useState(100);
  const [contents, setContents] = useState<string[] | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const wait = useWait();
  const r = useResult();
  async function open(i: number) {
    r.setMessage(null);
    setContents(null);
    setChosen(i);
    const out = await g.instant(bet, { choice: i });
    if (!out) { setChosen(null); return; }
    await wait(600);
    setContents(out.detail.contents as string[]);
    out.finalize();
    r.show(out.stake, out.payout, out.summary);
  }
  const prize = (pid: string) => CHEST_PRIZES.find((p) => p.id === pid)!;
  return (
    <GameShell game={g.meta} practice={g.practice} setPractice={g.setPractice}>
      <Stage style={{ background: 'radial-gradient(circle,#2b1656,#0a0518)' }}>
        {r.burst}
        <p className="text-center text-sm text-muted mb-4">Choose a chest to open it.</p>
        <div className="grid grid-cols-3 gap-4 max-w-lg mx-auto">
          {[0, 1, 2].map((i) => (
            <motion.button key={i} type="button" whileHover={{ y: -6 }} disabled={g.busy} onClick={() => void open(i)} aria-label={`Open chest ${i + 1}`}
              className={`panel-2 p-4 flex flex-col items-center gap-2 ${chosen === i ? 'ring-2 ring-void' : ''} ${contents && chosen !== i ? 'opacity-60' : ''}`}>
              <motion.div animate={chosen === i && !contents ? { rotate: [-5, 5, -5] } : {}} transition={{ repeat: Infinity, duration: 0.2 }}><Pixel name="chest" size={64} /></motion.div>
              {contents ? <div className="flex flex-col items-center"><Pixel name={prize(contents[i]).sprite} size={28} /><span className="text-xs mt-1">{prize(contents[i]).label}</span><span className="text-xs font-bold text-void">{prize(contents[i]).mult}x</span></div> : <span className="text-xs text-muted">Chest {i + 1}</span>}
            </motion.button>
          ))}
        </div>
        <div className="mt-4"><ResultLine message={r.message} /></div>
      </Stage>
      <div className="panel p-4 mt-4"><BetInput value={bet} onChange={setBet} gameId={id} disabled={g.busy} /></div>
    </GameShell>
  );
}
