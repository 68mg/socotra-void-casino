/**
 * Gold wallet. Integer-only, atomic, idempotent.
 * - placeBet() debits the stake and opens a round.
 * - settleRound() credits the payout exactly once (duplicate settlements are rejected).
 * - Responsible-play limits are enforced before any Gold moves.
 */
import { GAME_BY_ID } from '../games/catalog';
import { ACHIEVEMENTS, rankFor } from './progression';
import { AppState, STARTING_BALANCE, Store, store as defaultStore, today, uid } from './store';
import type { GameStats, Transaction } from '../types';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const err = (error: string): { ok: false; error: string } => ({ ok: false, error });

const MAX_TX = 1000;
const MAX_ROUNDS = 1000;
export const MAX_MULTIPLIER = 10_000;
const MIN_BET_INTERVAL_MS = 120;
const BURST_WINDOW_MS = 10_000;
const BURST_LIMIT = 80;

function pushTx(s: AppState, tx: Omit<Transaction, 'id' | 'ts' | 'balanceAfter'>, balanceAfter: number): Transaction[] {
  const t: Transaction = { id: uid(), ts: Date.now(), balanceAfter, ...tx };
  return [t, ...s.transactions].slice(0, MAX_TX);
}

function rollDaily(s: AppState): AppState['daily'] {
  return s.daily.date === today() ? s.daily : { date: today(), wagered: 0, returned: 0 };
}

export function dailyNetLoss(s: AppState): number {
  const d = rollDaily(s);
  return Math.max(0, d.wagered - d.returned);
}

export function sessionMinutes(st: Store = defaultStore): number {
  return (Date.now() - st.sessionStart) / 60000;
}

export function effectiveMaxBet(s: AppState, gameId: string): number {
  const g = GAME_BY_ID[gameId];
  let max = g?.maxBet ?? 100_000;
  if (s.admin.maxBetOverride[gameId]) max = Math.min(max, s.admin.maxBetOverride[gameId]);
  if (s.limits.maxBet) max = Math.min(max, s.limits.maxBet);
  return max;
}

/** Validates everything that must hold before a stake can be taken. */
export function canBet(s: AppState, gameId: string, amount: number, st: Store = defaultStore): string | null {
  const g = GAME_BY_ID[gameId];
  if (!g) return 'Unknown game.';
  if (!s.ageConfirmed) return 'Please confirm your age first.';
  if (s.admin.restricted.includes(s.profile.username)) return 'Your account is restricted. Contact support.';
  if (s.admin.maintenance && s.admin.role === 'Player') return 'The casino is in maintenance mode.';
  if (s.admin.disabledGames.includes(gameId)) return `${g.name} is temporarily unavailable.`;
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Bet must be a whole number of Gold.';
  if (amount < g.minBet) return `Minimum bet is ${g.minBet} G.`;
  if (amount > effectiveMaxBet(s, gameId)) return `Maximum bet is ${effectiveMaxBet(s, gameId).toLocaleString()} G.`;
  if (s.limits.coolOffUntil && Date.now() < s.limits.coolOffUntil)
    return `You are on a cool-off break until ${new Date(s.limits.coolOffUntil).toLocaleString()}.`;
  if (s.limits.sessionMinutes && sessionMinutes(st) >= s.limits.sessionMinutes)
    return `Session time limit (${s.limits.sessionMinutes} min) reached. Take a break and reload later.`;
  if (s.limits.dailyLossLimit !== null && dailyNetLoss(s) + amount > s.limits.dailyLossLimit)
    return `This bet would exceed your daily loss limit of ${s.limits.dailyLossLimit.toLocaleString()} G.`;
  if (amount > s.balance) return 'Not enough Gold. Reset your balance from the Wallet page.';
  return null;
}

export function placeBet(gameId: string, amount: number, st: Store = defaultStore): Result<string> {
  const now = Date.now();
  // Rate limiting: per-game minimum interval and a global burst limit.
  if (now - (st.lastBetAt[gameId] ?? 0) < MIN_BET_INTERVAL_MS) return err('Slow down a little!');
  st.recentBets = st.recentBets.filter((t) => now - t < BURST_WINDOW_MS);
  if (st.recentBets.length >= BURST_LIMIT) {
    st.set((s) => ({ ...s, admin: { ...s.admin, alerts: [{ ts: now, message: `Rate limit hit by ${s.profile.username}` }, ...s.admin.alerts].slice(0, 100) } }));
    return err('Too many bets in a short time. Please wait a few seconds.');
  }
  const s = st.get();
  const problem = canBet(s, gameId, amount, st);
  if (problem) return err(problem);

  const roundId = uid();
  st.lastBetAt[gameId] = now;
  st.recentBets.push(now);
  st.set((prev) => {
    const balance = prev.balance - amount;
    const daily = rollDaily(prev);
    return {
      ...prev,
      balance,
      openRounds: { ...prev.openRounds, [roundId]: { id: roundId, gameId, bet: amount, ts: now } },
      transactions: pushTx(prev, { type: 'bet', amount: -amount, gameId, roundId }, balance),
      daily: { ...daily, wagered: daily.wagered + amount },
      recent: [gameId, ...prev.recent.filter((g) => g !== gameId)].slice(0, 12),
    };
  });
  return { ok: true, value: roundId };
}

export interface SettleResult {
  newAchievements: string[];
}

/** Settles a round exactly once. Returns an error for unknown or already-settled rounds. */
export function settleRound(
  roundId: string,
  payout: number,
  summary: string,
  detail?: Record<string, unknown>,
  st: Store = defaultStore,
  opts: { forfeit?: boolean } = {},
): Result<SettleResult> {
  const s = st.get();
  const open = s.openRounds[roundId];
  if (!open) return err('Round already settled or unknown.');
  if (!Number.isSafeInteger(payout) || payout < 0) return err('Invalid payout.');
  if (payout > open.bet * MAX_MULTIPLIER) return err('Payout exceeds the maximum multiplier.');

  let unlocked: string[] = [];
  st.set((prev) => {
    if (!prev.openRounds[roundId]) return prev; // double-settle guard inside the atomic update
    const { [roundId]: _closed, ...rest } = prev.openRounds;
    void _closed;
    const balance = prev.balance + payout;
    const daily = rollDaily(prev);
    const g: GameStats = prev.stats[open.gameId] ?? { plays: 0, wagered: 0, returned: 0, wins: 0, biggestWin: 0, bestMult: 0 };
    const mult = open.bet > 0 ? payout / open.bet : 0;
    const stats = {
      ...prev.stats,
      [open.gameId]: {
        plays: g.plays + 1,
        wagered: g.wagered + open.bet,
        returned: g.returned + payout,
        wins: g.wins + (payout > open.bet ? 1 : 0),
        biggestWin: Math.max(g.biggestWin, payout - open.bet),
        bestMult: Math.max(g.bestMult, Math.floor(mult * 100) / 100),
      },
    };
    const firstTimeGame = g.plays === 0;
    let next: AppState = {
      ...prev,
      balance,
      openRounds: rest,
      stats,
      daily: { ...daily, returned: daily.returned + payout },
      // Participation XP: flat per round (never scaled by stake), bonus for trying new games.
      xp: prev.xp + 10 + (firstTimeGame ? 50 : 0),
      points: prev.points + 1,
      rounds: [{ id: roundId, ts: Date.now(), gameId: open.gameId, bet: open.bet, payout, summary, detail }, ...prev.rounds].slice(0, MAX_ROUNDS),
      transactions:
        payout > 0 || opts.forfeit
          ? pushTx(prev, { type: opts.forfeit ? 'forfeit' : 'win', amount: payout, gameId: open.gameId, roundId, note: summary }, balance)
          : prev.transactions,
    };
    const res = unlockAchievements(next);
    next = res.state;
    unlocked = res.unlocked;
    return next;
  });
  return { ok: true, value: { newAchievements: unlocked } };
}

export function unlockAchievements(s: AppState): { state: AppState; unlocked: string[] } {
  const unlocked: string[] = [];
  let state = s;
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id] && a.check(state)) {
      unlocked.push(a.id);
      const before = rankFor(state.xp).index;
      state = {
        ...state,
        achievements: { ...state.achievements, [a.id]: Date.now() },
        points: state.points + a.points,
        xp: state.xp + a.points,
        notifications: [
          { id: uid(), ts: Date.now(), title: `Achievement: ${a.name}`, body: `${a.desc} +${a.points} achievement points.`, read: false, kind: 'achievement' as const },
          ...state.notifications,
        ].slice(0, 100),
      };
      const after = rankFor(state.xp);
      if (after.index > before)
        state = {
          ...state,
          notifications: [
            { id: uid(), ts: Date.now(), title: `Rank up: ${after.rank.name}!`, body: 'Ranks are cosmetic and never change game odds.', read: false, kind: 'achievement' as const },
            ...state.notifications,
          ],
        };
    }
  }
  return { state, unlocked };
}

/** Any round left open by a page reload or navigation is forfeited (published in each game's rules). */
export function forfeitOpenRounds(gameId?: string, st: Store = defaultStore) {
  for (const r of Object.values(st.get().openRounds)) {
    if (!gameId || r.gameId === gameId) settleRound(r.id, 0, 'Round abandoned (forfeited)', undefined, st, { forfeit: true });
  }
}

export function resetBalance(st: Store = defaultStore): Result<number> {
  const s = st.get();
  if (Object.keys(s.openRounds).length) return err('Finish your open rounds first.');
  st.set((prev) => ({
    ...prev,
    balance: STARTING_BALANCE,
    transactions: pushTx(prev, { type: 'reset', amount: STARTING_BALANCE - prev.balance, note: 'Balance reset' }, STARTING_BALANCE),
  }));
  return { ok: true, value: STARTING_BALANCE };
}

/** Staff-only balance adjustment. A reason is mandatory and every adjustment is audit-logged. */
export function adminAdjust(target: string, delta: number, reason: string, st: Store = defaultStore): Result<number> {
  const s = st.get();
  if (!['Owner', 'Administrator'].includes(s.admin.role)) return err('Only Owners and Administrators can adjust balances.');
  if (!Number.isSafeInteger(delta) || delta === 0) return err('Adjustment must be a non-zero whole number.');
  if (reason.trim().length < 5) return err('A reason of at least 5 characters is required.');
  if (target !== s.profile.username) return err('Without the online backend only the local player wallet exists.');
  if (s.balance + delta < 0) return err('Balances cannot go negative.');
  st.set((prev) => {
    const balance = prev.balance + delta;
    return {
      ...prev,
      balance,
      transactions: pushTx(prev, { type: 'admin', amount: delta, note: `Staff adjustment: ${reason}` }, balance),
      admin: {
        ...prev.admin,
        audit: [
          { id: uid(), ts: Date.now(), actor: prev.profile.username, role: prev.admin.role, action: `Wallet adjustment ${delta > 0 ? '+' : ''}${delta} G`, target, reason },
          ...prev.admin.audit,
        ].slice(0, 500),
      },
    };
  });
  return { ok: true, value: st.get().balance };
}
