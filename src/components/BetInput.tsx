import { useStore } from '../hooks/useStore';
import { effectiveMaxBet } from '../services/wallet';
import { Pixel } from './Pixel';

export function BetInput({ value, onChange, gameId, disabled, label = 'Bet' }: { value: number; onChange: (n: number) => void; gameId: string; disabled?: boolean; label?: string }) {
  const balance = useStore((s) => s.balance);
  const max = useStore((s) => effectiveMaxBet(s, gameId));
  const clamp = (n: number) => Math.max(1, Math.min(max, Math.floor(Number.isFinite(n) ? n : 1)));
  return (
    <div>
      <label className="label" htmlFor={`bet-${gameId}`}>{label}</label>
      <div className="mt-1 flex items-center gap-1.5">
        <div className="relative flex-1 min-w-[110px]">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2"><Pixel name="voidcoin" size={16} /></span>
          <input id={`bet-${gameId}`} className="input pl-8 tabular-nums" inputMode="numeric" value={value} disabled={disabled}
            onChange={(e) => onChange(clamp(parseInt(e.target.value.replace(/\D/g, '') || '1', 10)))} />
        </div>
        <button type="button" className="btn-ghost btn-sm" disabled={disabled} onClick={() => onChange(clamp(value / 2))}>½</button>
        <button type="button" className="btn-ghost btn-sm" disabled={disabled} onClick={() => onChange(clamp(value * 2))}>2×</button>
        <button type="button" className="btn-ghost btn-sm" disabled={disabled} onClick={() => onChange(clamp(Math.min(balance, max)))}>Max</button>
      </div>
      <div className="mt-1 flex gap-1 flex-wrap">
        {[10, 50, 100, 500, 1000].map((v) => (
          <button key={v} type="button" disabled={disabled} onClick={() => onChange(clamp(v))} className={`chip border ${value === v ? 'border-void text-void bg-void/10' : 'border-white/10 text-muted hover:text-white'}`}>{v.toLocaleString()}</button>
        ))}
      </div>
    </div>
  );
}
