/**
 * Socotra Bank — the pure rules for EarthMC Gold deposits and withdrawals.
 * Shared by the website and the `bank` Edge Function (copied by `npm run sync:functions`).
 *
 * Why it works this way
 * ---------------------
 * The official EarthMC API is read-only. It shows every player's live balance, but not who paid whom,
 * and it can't move Gold. EarthMC also forbids alt accounts and automation clients, so the bank is the
 * owner's own account and payouts are made by a person typing /pay in-game.
 *
 * Deposits are therefore confirmed by evidence on BOTH sides:
 *   1. the depositor's own balance dropped by at least the deposit amount, and
 *   2. the bank's balance rose by EXACTLY the total of the deposits being confirmed together.
 * Exact matching means a player who pays someone else (so their balance drops) can't claim a deposit,
 * and Gold that reaches the bank is never counted twice. Anything that doesn't add up exactly, or is
 * large, goes to staff review instead of being guessed.
 */

export const BANK_LIMITS = {
  minDeposit: 10,
  maxDeposit: 100_000,
  /** Deposits above this are always checked by staff before they are credited. */
  autoCreditMax: 10_000,
  /** How long a deposit request stays open for the in-game payment. */
  depositWindowMinutes: 15,
  /** Responsible-play cap on deposits per player per day. */
  dailyDepositCap: 250_000,
  minWithdrawal: 10,
  maxWithdrawal: 100_000,
  /** Range of the small random payment that proves a player owns their Minecraft account. */
  verifyMin: 2,
  verifyMax: 19,
  /** Most open deposits considered in one reconciliation (keeps the exact-sum search fast). */
  maxCandidates: 16,
} as const;

export const MC_USERNAME = /^[A-Za-z0-9_]{3,16}$/;

/** EarthMC reports balances as decimals; compare with a small tolerance. */
export const EPS = 0.001;

export function isWholeAmount(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}

/** The exact in-game command a player types. */
export const payCommand = (bankName: string, amount: number) => `/pay ${bankName} ${amount}`;

/**
 * The exact amount a player is asked to pay: what they asked for plus a random 1–99 Gold "tag"
 * that no other open request is using. The whole amount is credited. The tag means an unrelated
 * round-number payment to the bank can't be mistaken for someone's deposit, and players can't pick
 * an amount to collide with someone else's.
 */
export function depositAmount(wanted: number, open: number[], rand: () => number): number {
  const taken = new Set(open);
  for (let i = 0; i < 200; i++) {
    const a = wanted + 1 + Math.floor(rand() * 99);
    if (!taken.has(a)) return a;
  }
  return wanted + 100 + Math.floor(rand() * 900);
}

/** Random verification amount in [verifyMin, verifyMax] that isn't already open. */
export function verifyAmount(open: number[], rand: () => number): number {
  const taken = new Set(open);
  const span = BANK_LIMITS.verifyMax - BANK_LIMITS.verifyMin + 1;
  for (let i = 0; i < 100; i++) {
    const a = BANK_LIMITS.verifyMin + Math.floor(rand() * span);
    if (!taken.has(a)) return a;
  }
  return BANK_LIMITS.verifyMin + Math.floor(rand() * span);
}

export interface OpenDeposit {
  id: string;
  amount: number;
  /** Depositor's EarthMC balance when the request was opened. */
  playerBefore: number;
  /** Depositor's EarthMC balance now (null if the API didn't return the player). */
  playerNow: number | null;
  createdAt: number;
  expiresAt: number;
}

export interface Reconciliation {
  /** The one combination of paid deposits that exactly explains the bank's change. */
  matched: string[];
  /** Matched deposits small enough to credit automatically. */
  credit: string[];
  /** Matched-but-large deposits, plus expired requests the player seems to have paid: a person confirms. */
  review: string[];
  /** Expired requests with no sign of payment. */
  expire: string[];
  /** True when the bank change was fully explained, so the bank baseline can move to the new balance. */
  explained: boolean;
  /** True when more than one combination of deposits matched (nothing is auto-credited). */
  ambiguous: boolean;
}

export const playerPaid = (d: OpenDeposit) => d.playerNow !== null && d.playerBefore - d.playerNow >= d.amount - EPS;

/**
 * Decide open deposits given how much the bank balance changed since the last reconciled baseline.
 * @param bankDelta  bank balance now minus the reconciled baseline (null if there is no baseline yet)
 */
export function reconcile(bankDelta: number | null, deposits: OpenDeposit[], now: number): Reconciliation {
  const out: Reconciliation = { matched: [], credit: [], review: [], expire: [], explained: false, ambiguous: false };
  const paid = deposits.filter(playerPaid).sort((a, b) => a.createdAt - b.createdAt).slice(0, BANK_LIMITS.maxCandidates);

  let matched: OpenDeposit[] | null = null;
  if (bankDelta !== null && bankDelta > EPS && paid.length) {
    const matches: OpenDeposit[][] = [];
    const n = paid.length;
    for (let mask = 1; mask < 1 << n && matches.length < 2; mask++) {
      let sum = 0;
      for (let i = 0; i < n; i++) if (mask & (1 << i)) sum += paid[i].amount;
      if (Math.abs(sum - bankDelta) <= EPS) matches.push(paid.filter((_, i) => mask & (1 << i)));
    }
    if (matches.length === 1) matched = matches[0];
    else if (matches.length > 1) out.ambiguous = true;
  }

  const done = new Set<string>();
  if (matched) {
    out.explained = true;
    for (const d of matched) {
      out.matched.push(d.id);
      (d.amount <= BANK_LIMITS.autoCreditMax ? out.credit : out.review).push(d.id);
      done.add(d.id);
    }
  }
  for (const d of deposits) {
    if (done.has(d.id) || now < d.expiresAt) continue;
    // Expired: if the player's balance shows they paid, a person checks it; otherwise it lapses.
    (playerPaid(d) ? out.review : out.expire).push(d.id);
  }
  return out;
}
