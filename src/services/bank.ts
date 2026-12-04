/**
 * Socotra Bank client. Every action goes through the `bank` Edge Function or narrow database
 * functions; the browser can never change a balance itself. See supabase/functions/bank.
 */
import { supabase } from './supabase';
import { onlineSession } from './session';
import type { BANK_LIMITS } from '../games/logic/bank';

export type BankKind = 'verify' | 'deposit' | 'withdrawal';
export type BankState = 'pending' | 'credited' | 'review' | 'expired' | 'cancelled' | 'queued' | 'sending' | 'paid' | 'rejected';

export interface BankTransfer {
  id: string;
  kind: BankKind;
  status: BankState;
  amount: number;
  mc_name: string;
  mc_uuid?: string;
  user_id?: string;
  created_at: string;
  expires_at: string | null;
  completed_at: string | null;
  note: string | null;
}

export interface BankInfo {
  bankName: string | null;
  link: { mc_name: string; mc_uuid: string; verified_at: string | null } | null;
  transfers: BankTransfer[];
  balance: number;
  limits: typeof BANK_LIMITS;
}

export interface StaffOverview {
  bankName: string | null;
  bankBalance: number | null;
  ledger: number | null;
  lastCheck: string | null;
  playerGold: number;
  held: number;
  transfers: BankTransfer[];
}

async function errorText(error: unknown): Promise<string> {
  const e = error as { message?: string; context?: Response };
  try {
    const body = e.context ? await e.context.json() : null;
    if (body?.error) return body.error as string;
  } catch {
    /* fall through */
  }
  return e.message ?? 'Something went wrong.';
}

async function call<T>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error('The Socotra Bank is not open on this site yet.');
  const { data, error } = await supabase.functions.invoke('bank', { body: { action, ...extra } });
  if (error) throw new Error(await errorText(error));
  return data as T;
}

/** Keep the header balance in sync with the server wallet. */
function sync(info: BankInfo): BankInfo {
  onlineSession.set({ ...onlineSession.get(), balance: info.balance });
  return info;
}

export const bankStatus = () => call<BankInfo>('status').then(sync);
export const bankLink = (mcName: string) => call<BankInfo>('link', { mcName }).then(sync);
export const bankVerify = () => call<BankInfo>('verify').then(sync);
export const bankDeposit = (amount: number) => call<BankInfo>('deposit', { amount }).then(sync);
export const bankWithdraw = (amount: number) => call<BankInfo>('withdraw', { amount }).then(sync);
export const bankCheck = () => call<BankInfo>('check').then(sync);

export async function bankCancel(id: string) {
  if (!supabase) return;
  const { error } = await supabase.rpc('bank_cancel', { p_id: id });
  if (error) throw new Error(error.message);
}

export const staffOverview = () => call<StaffOverview>('staff-overview');
export const staffRebaseline = () => call<{ ok: boolean; ledger: number }>('staff-rebaseline');

export type StaffAction = 'approve' | 'reject' | 'claim' | 'unclaim' | 'paid';
export async function staffAction(id: string, action: StaffAction, reason = '') {
  if (!supabase) return;
  const { error } = await supabase.rpc('staff_bank_action', { p_id: id, p_action: action, p_reason: reason });
  if (error) throw new Error(error.message);
}

export const STATUS_LABEL: Record<BankState, string> = {
  pending: 'Waiting for payment',
  credited: 'Credited',
  review: 'Staff checking',
  expired: 'Expired',
  cancelled: 'Cancelled',
  queued: 'In payout queue',
  sending: 'Being paid',
  paid: 'Paid in-game',
  rejected: 'Rejected',
};
export const STATUS_TONE: Record<BankState, string> = {
  pending: 'bg-amber-400/15 text-amber-200',
  credited: 'bg-emerald/15 text-emerald',
  review: 'bg-sky-400/15 text-sky-200',
  expired: 'bg-white/10 text-muted',
  cancelled: 'bg-white/10 text-muted',
  queued: 'bg-amber-400/15 text-amber-200',
  sending: 'bg-violet-400/15 text-violet-200',
  paid: 'bg-emerald/15 text-emerald',
  rejected: 'bg-red-500/15 text-red-300',
};
