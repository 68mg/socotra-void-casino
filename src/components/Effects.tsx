import { AnimatePresence, motion } from 'framer-motion';
import { useMemo } from 'react';
import { Pixel } from './Pixel';
import { useStore } from '../hooks/useStore';

/** Void particle burst + win label. Respects the particles and reduced-motion settings. */
export function WinBurst({ show, amount, mult, onDone }: { show: boolean; amount: number; mult?: number; onDone?: () => void }) {
  const particles = useStore((s) => s.settings.particles);
  const bits = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ i, x: (Math.random() - 0.5) * 360, y: -80 - Math.random() * 160, r: Math.random() * 360 })), [show]);
  return (
    <AnimatePresence onExitComplete={onDone}>
      {show && (
        <motion.div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          {particles && bits.map((b) => (
            <motion.div key={b.i} className="absolute" initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: b.x, y: [0, b.y, b.y + 240], opacity: [1, 1, 0], rotate: b.r }} transition={{ duration: 1.4, ease: 'easeOut' }}>
              <Pixel name={['voidcoin', 'pearl', 'voidstar'][b.i % 3]} size={22} />
            </motion.div>
          ))}
          <motion.div initial={{ scale: 0.4, y: 10 }} animate={{ scale: [0.4, 1.15, 1], y: 0 }} className="panel px-6 py-3 text-center border-void/50 shadow-void bg-black/80">
            <div className="h-pixel text-[10px] text-void mb-1">{mult && mult >= 10 ? 'BIG WIN!' : 'WIN!'}</div>
            <div className="text-2xl font-extrabold void-text tabular-nums">+{amount.toLocaleString()} G</div>
            {mult ? <div className="text-xs text-muted">{mult.toFixed(2)}x</div> : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Drifting End relics and void motes for hero sections. */
export function FloatingRelics({ count = 10 }: { count?: number }) {
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({ i, left: 55 + Math.random() * 42, top: 5 + Math.random() * 85, d: 3 + Math.random() * 4, s: 16 + Math.random() * 20, sp: ['pearl', 'eye', 'voidcoin', 'crystal', 'chorus', 'voidstar'][i % 6] })), [count]);
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {items.map((b) => (
        <div key={b.i} className="absolute floaty opacity-60" style={{ left: `${b.left}%`, top: `${b.top}%`, animationDuration: `${b.d}s`, animationDelay: `${-b.i}s` }}>
          <Pixel name={b.sp} size={b.s} />
        </div>
      ))}
    </div>
  );
}

export function LoadingScreen({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24" role="status">
      <div className="glow animate-pulse"><Pixel name="logo" size={64} /></div>
      <div className="h-pixel text-[10px] text-void">{label}…</div>
    </div>
  );
}
