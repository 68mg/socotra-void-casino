import { ReactNode, useCallback, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { WinBurst } from '../components/Effects';
import { play } from '../services/sound';
import { sleep } from '../utils/format';

export function useReducedMotion(): boolean {
  const pref = useStore((s) => s.settings.reducedMotion);
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Returns a sleep that is skipped when reduced motion is on. */
export function useWait() {
  const reduced = useReducedMotion();
  return useCallback((ms: number) => sleep(reduced ? Math.min(ms, 60) : ms), [reduced]);
}

/** Win/lose feedback shared by every game. */
export function useResult() {
  const [win, setWin] = useState<{ amount: number; mult: number; key: number } | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: 'win' | 'lose' | 'push' | 'info' } | null>(null);
  const show = useCallback((stake: number, payout: number, summary: string) => {
    if (payout > stake) {
      setWin({ amount: payout - stake, mult: stake ? payout / stake : 0, key: Date.now() });
      play(payout / stake >= 10 ? 'bigwin' : 'win');
      setMessage({ text: summary, tone: 'win' });
      setTimeout(() => setWin(null), 1800);
    } else if (payout === stake && payout > 0) {
      play('coin');
      setMessage({ text: `${summary} — stake returned`, tone: 'push' });
    } else {
      play('lose');
      setMessage({ text: summary, tone: 'lose' });
    }
  }, []);
  const burst = <WinBurst show={!!win} amount={win?.amount ?? 0} mult={win?.mult} />;
  return { show, burst, message, setMessage };
}

export function ResultLine({ message }: { message: { text: string; tone: 'win' | 'lose' | 'push' | 'info' } | null }) {
  if (!message) return <div className="h-6" />;
  const c = message.tone === 'win' ? 'text-emerald' : message.tone === 'lose' ? 'text-red-400' : message.tone === 'push' ? 'text-void' : 'text-muted';
  return (
    <div className={`h-6 text-center font-semibold ${c}`} role="status" aria-live="polite">
      {message.text}
    </div>
  );
}

/** Standard two-column game layout: stage + controls. */
export function Stage({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`relative panel overflow-hidden p-4 sm:p-6 ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Controls({ children }: { children: ReactNode }) {
  return <div className="panel p-4 mt-4 grid gap-4 sm:grid-cols-2 items-end">{children}</div>;
}

export function OptionButtons<T extends string | number>({ options, value, onChange, disabled, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; disabled?: boolean; label?: string }) {
  return (
    <div>
      {label && <div className="label mb-1">{label}</div>}
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} disabled={disabled} onClick={() => onChange(o.value)}
            className={`btn-sm btn ${value === o.value ? 'bg-void text-black' : 'bg-white/5 border border-white/10 hover:bg-white/10'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
