import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, ShieldAlert } from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { GoldAmount } from '../components/Pixel';
import { resetBalance, dailyNetLoss } from '../services/wallet';
import { STARTING_BALANCE } from '../services/store';
import { toast } from '../components/Toast';
import { GAME_BY_ID } from '../games/catalog';
import { dateTime, gold, num } from '../utils/format';
import type { TxType } from '../types';

export function TransactionTable({ limit }: { limit?: number }) {
  const txs = useStore((s) => s.transactions);
  const [type, setType] = useState<TxType | 'all'>('all');
  const list = useMemo(() => txs.filter((t) => type === 'all' || t.type === type).slice(0, limit ?? 200), [txs, type, limit]);
  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-3">{(['all', 'bet', 'win', 'reset', 'admin', 'bonus', 'forfeit'] as const).map((t) => <button key={t} className={`tab ${type === t ? 'tab-active' : ''}`} onClick={() => setType(t)}>{t}</button>)}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="py-2 pr-3 font-medium">Time</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium">Game / note</th><th className="pr-3 font-medium text-right">Amount</th><th className="font-medium text-right">Balance</th></tr></thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.id} className="border-t border-white/5">
                <td className="py-2 pr-3 whitespace-nowrap text-muted">{dateTime(t.ts)}</td>
                <td className="pr-3 capitalize">{t.type}</td>
                <td className="pr-3 max-w-[260px] truncate">{t.gameId ? GAME_BY_ID[t.gameId]?.name : ''}{t.note ? <span className="text-muted"> {t.gameId ? '· ' : ''}{t.note}</span> : null}</td>
                <td className={`pr-3 text-right tabular-nums font-semibold ${t.amount > 0 ? 'text-emerald' : t.amount < 0 ? 'text-red-400' : ''}`}>{t.amount > 0 ? '+' : ''}{num(t.amount)}</td>
                <td className="text-right tabular-nums">{num(t.balanceAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="text-muted text-sm py-4">No transactions.</p>}
      </div>
    </div>
  );
}

export default function Wallet() {
  const balance = useStore((s) => s.balance);
  const stats = useStore((s) => s.stats);
  const limits = useStore((s) => s.limits);
  const daily = useStore((s) => s.daily);
  const loss = useStore((s) => dailyNetLoss(s));
  const totals = useMemo(() => Object.values(stats).reduce((a, s) => ({ plays: a.plays + s.plays, wagered: a.wagered + s.wagered, returned: a.returned + s.returned }), { plays: 0, wagered: 0, returned: 0 }), [stats]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Wallet</h1>
      <div className="grid md:grid-cols-[1.2fr_1fr] gap-4">
        <div className="panel p-6 relative overflow-hidden">
          <div className="label">Gold balance</div>
          <div className="text-4xl font-extrabold mt-2"><GoldAmount value={balance} size={32} className="void-text" /></div>
          <p className="text-sm text-muted mt-3">Free, non-transferable, non-redeemable virtual Gold. It is not EarthMC server Gold and can never be exchanged for it, for money or for anything of value.</p>
          <div className="flex flex-wrap gap-2 mt-4">
            <button className="btn-void" onClick={() => { const r = resetBalance(); r.ok ? toast(`Balance reset to ${gold(STARTING_BALANCE)}`, 'success') : toast(r.error, 'error'); }}><RotateCcw className="w-4 h-4" /> Reset balance</button>
            <Link to="/games" className="btn-ghost">Free practice mode: open any game and press “Practice”</Link>
          </div>
        </div>
        <div className="panel p-6 space-y-3">
          <div className="label flex items-center gap-1.5"><ShieldAlert className="w-4 h-4" /> Responsible play</div>
          <div className="text-sm grid grid-cols-2 gap-y-1.5">
            <span className="text-muted">Today wagered</span><span className="text-right tabular-nums">{gold(daily.wagered)}</span>
            <span className="text-muted">Today returned</span><span className="text-right tabular-nums">{gold(daily.returned)}</span>
            <span className="text-muted">Today net loss</span><span className="text-right tabular-nums">{gold(loss)}</span>
            <span className="text-muted">Daily loss limit</span><span className="text-right">{limits.dailyLossLimit !== null ? gold(limits.dailyLossLimit) : 'Not set'}</span>
            <span className="text-muted">Session limit</span><span className="text-right">{limits.sessionMinutes ? `${limits.sessionMinutes} min` : 'Not set'}</span>
            <span className="text-muted">Max bet</span><span className="text-right">{limits.maxBet ? gold(limits.maxBet) : 'Not set'}</span>
          </div>
          <Link to="/settings#limits" className="btn-ghost btn-sm w-full">Set spending & time limits</Link>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel p-4"><div className="label">Rounds played</div><div className="text-xl font-bold">{num(totals.plays)}</div></div>
        <div className="panel p-4"><div className="label">Total wagered</div><div className="text-xl font-bold">{gold(totals.wagered)}</div></div>
        <div className="panel p-4"><div className="label">Total returned</div><div className="text-xl font-bold">{gold(totals.returned)}</div></div>
        <div className="panel p-4"><div className="label">Your actual return</div><div className="text-xl font-bold">{totals.wagered ? `${((totals.returned / totals.wagered) * 100).toFixed(1)}%` : '—'}</div></div>
      </div>
      <section className="panel p-4"><h2 className="font-bold mb-3">Transaction history</h2><TransactionTable /></section>
    </div>
  );
}
