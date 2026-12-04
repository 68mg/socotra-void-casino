import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Copy, RefreshCw, ArrowDownToLine, ArrowUpFromLine, ShieldCheck, AlertTriangle, Link2, Clock } from 'lucide-react';
import { isOnline } from '../services/supabase';
import { useOnlineSession } from '../services/session';
import { useStore } from '../hooks/useStore';
import {
  BankInfo, BankTransfer, StaffOverview, bankCancel, bankCheck, bankDeposit, bankLink, bankStatus, bankVerify, bankWithdraw,
  staffAction, staffOverview, staffRebaseline, STATUS_LABEL, STATUS_TONE,
} from '../services/bank';
import { BANK_LIMITS, MC_USERNAME, payCommand } from '../games/logic/bank';
import { McHead } from './McHead';
import { GoldAmount } from './Pixel';
import { toast } from './Toast';
import { ago, dateTime, gold, num } from '../utils/format';

const KIND_LABEL = { verify: 'Verification', deposit: 'Deposit', withdrawal: 'Withdrawal' } as const;

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast('Copied — paste it into Minecraft chat', 'success'),
    () => toast(text, 'info'),
  );
}

function PayCommand({ bank, amount }: { bank: string; amount: number }) {
  const cmd = payCommand(bank, amount);
  return (
    <div className="flex items-stretch gap-2">
      <code className="flex-1 min-w-0 rounded-xl bg-black/50 border border-void/40 px-3 py-2.5 font-mono text-base sm:text-lg text-violet-100 break-all">{cmd}</code>
      <button className="btn-void btn-sm shrink-0" onClick={() => copy(cmd)} aria-label="Copy command"><Copy className="w-4 h-4" /> Copy</button>
    </div>
  );
}

function StatusChip({ t }: { t: BankTransfer }) {
  return <span className={`chip ${STATUS_TONE[t.status]}`}>{STATUS_LABEL[t.status]}</span>;
}

function Countdown({ until }: { until: string | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!until) return null;
  const left = Math.max(0, Date.parse(until) - Date.now());
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return <span className="tabular-nums">{m}:{String(s).padStart(2, '0')}</span>;
}

const HOW_IT_WORKS = [
  ['Link', 'Connect your Minecraft account and prove it is yours with a tiny payment (it is added to your balance).'],
  ['Deposit', 'Type the /pay command we show you in EarthMC chat. Your Gold appears here within a minute.'],
  ['Play', 'Use your Gold in any game. Practice mode always stays free.'],
  ['Withdraw', 'Request a withdrawal and staff send the Gold back to you in-game with /pay.'],
];

function HowItWorks() {
  return (
    <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
      {HOW_IT_WORKS.map(([t, d], i) => (
        <li key={t} className="panel-2 p-3"><div className="font-bold text-violet-200">{i + 1}. {t}</div><p className="text-muted text-xs mt-1">{d}</p></li>
      ))}
    </ol>
  );
}

/** Player-facing bank: link, verify, deposit, withdraw and history. */
export function BankPanel() {
  const session = useOnlineSession();
  if (!isOnline()) {
    return (
      <section className="panel p-5 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2"><Landmark className="w-5 h-5 text-void" /> Socotra Bank <span className="chip bg-amber-400/15 text-amber-200">Opening soon</span></h2>
        <p className="text-sm text-muted">Deposits and withdrawals of EarthMC Gold open as soon as the casino's server goes live. Until then, every game is free to play in Practice mode.</p>
        <HowItWorks />
      </section>
    );
  }
  if (!session.user) {
    return (
      <section className="panel p-5 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2"><Landmark className="w-5 h-5 text-void" /> Socotra Bank</h2>
        <p className="text-sm text-muted">Log in to deposit EarthMC Gold and withdraw your winnings back in-game.</p>
        <div className="flex gap-2"><Link to="/login" className="btn-void">Log in</Link><Link to="/register" className="btn-ghost">Create account</Link></div>
        <HowItWorks />
      </section>
    );
  }
  return <BankOpen />;
}

function BankOpen() {
  const profileMc = useStore((s) => s.profile.mcName);
  const [info, setInfo] = useState<BankInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [mcName, setMcName] = useState(profileMc);
  const [dep, setDep] = useState('');
  const [wd, setWd] = useState('');

  const run = useCallback(async (fn: () => Promise<BankInfo>, ok?: string) => {
    setBusy(true);
    try {
      setInfo(await fn());
      if (ok) toast(ok, 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void run(bankStatus);
  }, [run]);

  const pending = info?.transfers.find((t) => t.status === 'pending' && t.kind !== 'withdrawal');
  const openWithdrawal = info?.transfers.find((t) => t.kind === 'withdrawal' && (t.status === 'queued' || t.status === 'sending'));
  const verified = !!info?.link?.verified_at;
  const bank = info?.bankName ?? '';

  // While a payment is expected, ask the server to check EarthMC every 20 seconds.
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => {
      bankCheck().then((i) => {
        const was = pending.id;
        setInfo(i);
        const now = i.transfers.find((t) => t.id === was);
        if (now?.status === 'credited') toast(`${gold(now.amount)} received — it's in your balance!`, 'success');
      }, () => undefined);
    }, 20_000);
    return () => clearInterval(id);
  }, [pending]);

  if (!info) return <section className="panel p-5 text-sm text-muted">Opening the Socotra Bank…</section>;
  if (!bank) return <section className="panel p-5 text-sm text-muted">The Socotra Bank is being set up. Check back soon.</section>;

  return (
    <section className="panel p-5 space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold flex items-center gap-2"><Landmark className="w-5 h-5 text-void" /> Socotra Bank</h2>
        <span className="chip bg-white/5 border border-white/10 gap-1.5"><McHead id={bank} name={bank} size={16} /> Bank account: <b>{bank}</b></span>
        <button className="btn-ghost btn-sm ml-auto" disabled={busy} onClick={() => run(bankCheck)}><RefreshCw className="w-4 h-4" /> Refresh</button>
      </div>

      {/* Step 1: link + verify */}
      {!verified && (
        <div className="panel-2 p-4 space-y-3">
          <h3 className="font-bold flex items-center gap-2"><Link2 className="w-4 h-4 text-void" /> Link your Minecraft account</h3>
          {!info.link || !pending ? (
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!MC_USERNAME.test(mcName)) return toast('Enter your Minecraft username (3–16 letters, numbers or underscores).', 'error'); void run(() => bankLink(mcName), 'Account linked. Now verify it.'); }}>
              <span className="flex items-center gap-2 flex-1 min-w-[220px]"><McHead id={MC_USERNAME.test(mcName) ? mcName : ''} name={mcName} size={40} /><input className="input" placeholder="Minecraft username" value={mcName} maxLength={16} onChange={(e) => setMcName(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))} aria-label="Minecraft username" /></span>
              <button className="btn-ghost" disabled={busy}>{info.link ? 'Change account' : 'Link account'}</button>
            </form>
          ) : null}
          {info.link && !pending && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="flex items-center gap-2"><McHead id={info.link.mc_uuid} name={info.link.mc_name} size={28} /> <b>{info.link.mc_name}</b> — not verified yet</span>
              <button className="btn-void btn-sm" disabled={busy} onClick={() => run(bankVerify)}><ShieldCheck className="w-4 h-4" /> Verify with a tiny payment</button>
            </div>
          )}
          <p className="text-xs text-muted">Verification proves the account is yours: you pay the bank a small random amount (2–19 Gold) from it, and that Gold is added to your balance.</p>
        </div>
      )}

      {/* Waiting for an in-game payment */}
      {pending && (
        <div className="rounded-2xl border border-void/40 bg-violet-500/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">{pending.kind === 'verify' ? 'Verify your account' : 'Finish your deposit'}: pay exactly <span className="text-gold">{gold(pending.amount)}</span></h3>
            <span className="chip bg-black/40 ml-auto"><Clock className="w-3 h-3" /> <Countdown until={pending.expires_at} /> left</span>
          </div>
          <p className="text-sm">In EarthMC, from <b>{pending.mc_name}</b>, type:</p>
          <PayCommand bank={bank} amount={pending.amount} />
          <p className="text-xs text-muted">Pay the exact amount in one payment. We check EarthMC every 20 seconds and add all {gold(pending.amount)} to your balance as soon as it arrives.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run(bankCheck)}><RefreshCw className="w-4 h-4" /> I've paid — check now</button>
            <button className="btn-ghost btn-sm" disabled={busy} onClick={() => { if (confirm('Cancel this request? Only cancel if you have NOT paid yet.')) void run(async () => { await bankCancel(pending.id); return bankStatus(); }, 'Request cancelled'); }}>Cancel (only if you haven't paid)</button>
          </div>
        </div>
      )}

      {verified && (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Deposit */}
          <div className="panel-2 p-4 space-y-3">
            <h3 className="font-bold flex items-center gap-2"><ArrowDownToLine className="w-4 h-4 text-emerald" /> Deposit EarthMC Gold</h3>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Math.trunc(Number(dep)); void run(() => bankDeposit(n)).then(() => setDep('')); }}>
              <input className="input" inputMode="numeric" placeholder={`${BANK_LIMITS.minDeposit}–${num(BANK_LIMITS.maxDeposit)}`} value={dep} onChange={(e) => setDep(e.target.value.replace(/\D/g, '').slice(0, 7))} disabled={!!pending} aria-label="Deposit amount" />
              <button className="btn-emerald shrink-0" disabled={busy || !!pending || !dep}>Deposit</button>
            </form>
            <p className="text-xs text-muted">You'll be asked to pay a unique amount, 1–99 Gold above what you asked for (for example 1,037 for 1,000), so we can recognise your payment. All of it is added to your balance. Deposits over {num(BANK_LIMITS.autoCreditMax)} Gold are confirmed by staff.</p>
          </div>
          {/* Withdraw */}
          <div className="panel-2 p-4 space-y-3">
            <h3 className="font-bold flex items-center gap-2"><ArrowUpFromLine className="w-4 h-4 text-void" /> Withdraw to EarthMC</h3>
            {openWithdrawal ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2"><b>{gold(openWithdrawal.amount)}</b> to {openWithdrawal.mc_name} <StatusChip t={openWithdrawal} /></div>
                <p className="text-xs text-muted">Staff send withdrawals in-game with /pay. You'll see it in your EarthMC balance once it's paid.</p>
                {openWithdrawal.status === 'queued' && <button className="btn-ghost btn-sm" disabled={busy} onClick={() => run(async () => { await bankCancel(openWithdrawal.id); return bankStatus(); }, 'Withdrawal cancelled and refunded')}>Cancel withdrawal</button>}
              </div>
            ) : (
              <>
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = Math.trunc(Number(wd)); if (!confirm(`Withdraw ${gold(n)} to ${info.link?.mc_name}? It leaves your balance now and staff pay it in-game.`)) return; void run(() => bankWithdraw(n), 'Withdrawal requested').then(() => setWd('')); }}>
                  <input className="input" inputMode="numeric" placeholder={`${BANK_LIMITS.minWithdrawal}+`} value={wd} onChange={(e) => setWd(e.target.value.replace(/\D/g, '').slice(0, 7))} aria-label="Withdrawal amount" />
                  <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => setWd(String(Math.min(info.balance, BANK_LIMITS.maxWithdrawal)))}>Max</button>
                  <button className="btn-void shrink-0" disabled={busy || !wd}>Withdraw</button>
                </form>
                <p className="text-xs text-muted">Available: <GoldAmount value={info.balance} size={12} />. The Gold is held as soon as you ask and paid to <b>{info.link?.mc_name}</b> by staff, usually within 24 hours.</p>
              </>
            )}
          </div>
        </div>
      )}

      {info.transfers.some((t) => t.status === 'review') && (
        <p className="text-sm panel-2 p-3 flex gap-2"><ShieldCheck className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" /> A staff member is checking one of your deposits against the in-game payment. You don't need to do anything.</p>
      )}

      <div>
        <h3 className="label mb-2">Bank history</h3>
        {info.transfers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted"><tr><th className="py-1.5 pr-3 font-medium">When</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium text-right">Amount</th><th className="pr-3 font-medium">Status</th><th className="font-medium">Note</th></tr></thead>
              <tbody>
                {info.transfers.map((t) => (
                  <tr key={t.id} className="border-t border-white/5">
                    <td className="py-2 pr-3 whitespace-nowrap text-muted">{dateTime(Date.parse(t.created_at))}</td>
                    <td className="pr-3">{KIND_LABEL[t.kind]}</td>
                    <td className={`pr-3 text-right tabular-nums font-semibold ${t.kind === 'withdrawal' ? 'text-violet-200' : 'text-emerald'}`}>{t.kind === 'withdrawal' ? '−' : '+'}{num(t.amount)}</td>
                    <td className="pr-3"><StatusChip t={t} /></td>
                    <td className="text-muted text-xs max-w-[240px] truncate" title={t.note ?? ''}>{t.note ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted">No deposits or withdrawals yet.</p>}
      </div>
    </section>
  );
}

/** Owner/Administrator payout queue and deposit reviews (Administration → Socotra Bank). */
export function StaffBank() {
  const [o, setO] = useState<StaffOverview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    staffOverview().then((v) => { setO(v); setErr(null); }, (e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load]);

  const act = async (t: BankTransfer, action: Parameters<typeof staffAction>[1], ask?: string) => {
    let reason = '';
    if (ask) {
      const r = prompt(ask);
      if (r === null) return;
      reason = r;
    }
    try {
      await staffAction(t.id, action, reason);
      toast('Done', 'success');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const groups = useMemo(() => {
    const list = o?.transfers ?? [];
    return {
      payouts: list.filter((t) => t.kind === 'withdrawal' && (t.status === 'queued' || t.status === 'sending')),
      review: list.filter((t) => t.kind !== 'withdrawal' && (t.status === 'review' || t.status === 'expired')),
      pending: list.filter((t) => t.kind !== 'withdrawal' && t.status === 'pending'),
    };
  }, [o]);

  if (err) return <div className="panel p-4 text-sm flex gap-2"><AlertTriangle className="w-4 h-4 text-red-400" /> {err}</div>;
  if (!o) return <div className="panel p-4 text-sm text-muted">Loading the bank…</div>;
  const owed = o.playerGold + o.held;
  const reserve = o.bankBalance === null ? null : o.bankBalance - owed;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel p-4"><div className="label">Bank balance ({o.bankName})</div><div className="text-xl font-bold">{o.bankBalance === null ? '—' : gold(Math.floor(o.bankBalance))}</div><div className="text-xs text-muted">live from EarthMC</div></div>
        <div className="panel p-4"><div className="label">Owed to players</div><div className="text-xl font-bold">{gold(owed)}</div><div className="text-xs text-muted">{gold(o.held)} waiting for payout</div></div>
        <div className="panel p-4"><div className="label">Reserve</div><div className={`text-xl font-bold ${reserve !== null && reserve < 0 ? 'text-red-400' : 'text-emerald'}`}>{reserve === null ? '—' : gold(Math.floor(reserve))}</div><div className="text-xs text-muted">{reserve !== null && reserve < 0 ? 'Bank holds less than players are owed!' : 'bank minus what players are owed'}</div></div>
        <div className="panel p-4"><div className="label">Last match check</div><div className="text-xl font-bold">{o.lastCheck ? ago(Date.parse(o.lastCheck)) : '—'}</div><div className="text-xs text-muted">{groups.pending.length} deposit(s) open</div></div>
      </div>
      {groups.pending.length > 0 && (
        <p className="panel p-3 text-sm flex gap-2 border-amber-400/30"><AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" /> Deposits are open: don't send or receive other payments on <b>{o.bankName}</b> until they're matched, or they'll need manual review.</p>
      )}

      <section className="panel p-4 space-y-3">
        <h2 className="font-bold">Payout queue ({groups.payouts.length})</h2>
        {groups.payouts.length ? groups.payouts.map((t) => (
          <div key={t.id} className="panel-2 p-3 flex flex-wrap items-center gap-3">
            <McHead id={t.mc_uuid} name={t.mc_name} size={32} />
            <div className="min-w-[140px]"><div className="font-semibold">{t.mc_name}</div><div className="text-xs text-muted">requested {ago(Date.parse(t.created_at))}</div></div>
            <div className="font-bold text-gold">{gold(t.amount)}</div>
            <StatusChip t={t} />
            <div className="flex flex-wrap gap-2 ml-auto">
              {t.status === 'queued' && <button className="btn-void btn-sm" onClick={() => act(t, 'claim')}>Start payout</button>}
              {t.status === 'sending' && (
                <>
                  <button className="btn-ghost btn-sm" onClick={() => copy(payCommand(t.mc_name, t.amount))}><Copy className="w-4 h-4" /> {payCommand(t.mc_name, t.amount)}</button>
                  <button className="btn-emerald btn-sm" onClick={() => act(t, 'paid', 'Optional note for the record (e.g. paid at 14:05):')}>Mark paid</button>
                  <button className="btn-ghost btn-sm" onClick={() => act(t, 'unclaim')}>Back to queue</button>
                </>
              )}
              <button className="btn-ghost btn-sm" onClick={() => act(t, 'reject', 'Reason for rejecting (the Gold is refunded to the player):')}>Reject & refund</button>
            </div>
          </div>
        )) : <p className="text-sm text-muted">No withdrawals waiting.</p>}
        <p className="text-xs text-muted">Press “Start payout” first (the player can no longer cancel), send the /pay in-game from {o.bankName}, then “Mark paid”.</p>
      </section>

      <section className="panel p-4 space-y-3">
        <h2 className="font-bold">Deposits to check ({groups.review.length})</h2>
        {groups.review.length ? groups.review.map((t) => (
          <div key={t.id} className="panel-2 p-3 flex flex-wrap items-center gap-3">
            <McHead id={t.mc_uuid} name={t.mc_name} size={32} />
            <div className="min-w-[140px]"><div className="font-semibold">{t.mc_name}</div><div className="text-xs text-muted">{KIND_LABEL[t.kind]} · {ago(Date.parse(t.created_at))}</div></div>
            <div className="font-bold text-gold">{gold(t.amount)}</div>
            <StatusChip t={t} />
            <span className="text-xs text-muted flex-1 min-w-[160px]">{t.note}</span>
            <div className="flex gap-2">
              <button className="btn-emerald btn-sm" onClick={() => act(t, 'approve', `Only approve if ${t.mc_name} paid ${t.amount} Gold in-game. How did you confirm it?`)}>Approve</button>
              <button className="btn-ghost btn-sm" onClick={() => act(t, 'reject', 'Reason for rejecting:')}>Reject</button>
            </div>
          </div>
        )) : <p className="text-sm text-muted">Nothing to check.</p>}
        <p className="text-xs text-muted">Check the in-game payment message (“{'<player>'} paid you …”) before approving. Every decision is written to the audit log.</p>
      </section>

      <section className="panel p-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="flex-1 min-w-[220px] text-muted">Matching baseline: {o.ledger === null ? 'not set' : gold(Math.floor(Number(o.ledger)))}. Reset it to the live bank balance after handling reviews if deposits stop matching.</span>
        <button className="btn-ghost btn-sm" disabled={groups.pending.length > 0} onClick={() => { if (confirm('Reset the matching baseline to the live bank balance?')) staffRebaseline().then(() => { toast('Baseline reset', 'success'); load(); }, (e: Error) => toast(e.message, 'error')); }}>Reset baseline</button>
      </section>
    </div>
  );
}
