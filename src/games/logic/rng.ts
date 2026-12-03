/**
 * Cryptographically secure randomness.
 * Uses the Web Crypto API (available in browsers, Node 19+ and Deno),
 * never Math.random. Integer draws use rejection sampling so there is no modulo bias.
 * This file has no DOM dependencies so it is shared with the Supabase Edge Functions.
 */

export interface Rng {
  /** Uniform integer in [0, n) */
  int(n: number): number;
  /** Uniform float in [0, 1) with 53 bits of precision */
  float(): number;
}

const TWO32 = 0x1_0000_0000;

function u32(): number {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0];
}

export const secureRng: Rng = {
  int(n: number): number {
    if (!Number.isInteger(n) || n <= 0 || n > TWO32) throw new RangeError(`invalid range ${n}`);
    const limit = TWO32 - (TWO32 % n);
    let x = u32();
    while (x >= limit) x = u32();
    return x % n;
  },
  float(): number {
    const a = new Uint32Array(2);
    globalThis.crypto.getRandomValues(a);
    return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53;
  },
};

/** Deterministic RNG for tests and simulations only (mulberry32). Never used for real rounds. */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / TWO32;
  };
  return { int: (n) => Math.floor(next() * n), float: next };
}

export function pickWeighted<T extends { weight: number }>(rng: Rng, items: readonly T[]): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng.int(total);
  for (const it of items) {
    if (r < it.weight) return it;
    r -= it.weight;
  }
  return items[items.length - 1];
}

export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Multipliers are stored as integer basis points (1x = 10_000) so payouts never use floating point. */
export const BP = 10_000;
export function toBp(mult: number): number {
  return Math.round(mult * BP);
}
export function payoutFromBp(bet: number, bp: number): number {
  return Math.floor((bet * bp) / BP);
}
