/**
 * Optional online backend. Only the PUBLIC anon key is ever shipped to the browser.
 * All balance changes and game results go through Edge Functions using row-level security;
 * the browser cannot write balances, results or roles directly (see supabase/migrations).
 */
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon, { auth: { persistSession: true } }) : null;
export const isOnline = () => supabase !== null;

export interface OnlineRoundResult {
  roundId: string;
  payout: number;
  balance: number;
  summary: string;
  detail: Record<string, unknown>;
}

/** Server-authoritative instant round. A client-generated idempotency key prevents duplicate settlement on retries. */
export async function playOnline(gameId: string, stake: number, params: Record<string, unknown>): Promise<OnlineRoundResult> {
  if (!supabase) throw new Error('Backend not configured');
  const idempotencyKey = crypto.randomUUID();
  const { data, error } = await supabase.functions.invoke('play-round', { body: { gameId, stake, params, idempotencyKey } });
  if (error) throw new Error(error.message);
  return data as OnlineRoundResult;
}

export async function fetchOnlineWallet(): Promise<number | null> {
  if (!supabase) return null;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data } = await supabase.from('player_wallets').select('balance').eq('user_id', u.user.id).maybeSingle();
  return (data?.balance as number | undefined) ?? null;
}

export async function fetchLeaderboard(): Promise<{ username: string; xp: number; rounds: number }[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('public_leaderboard').select('username,xp,rounds').order('xp', { ascending: false }).limit(50);
  if (error) return null;
  return data as { username: string; xp: number; rounds: number }[];
}
