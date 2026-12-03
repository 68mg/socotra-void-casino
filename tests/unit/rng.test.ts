import { describe, it, expect } from 'vitest';
import { secureRng, seededRng, shuffle, payoutFromBp, toBp } from '../../src/games/logic/rng';

describe('secure RNG', () => {
  it('int(n) stays in range and covers every value', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const v = secureRng.int(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
      seen.add(v);
    }
    expect(seen.size).toBe(7);
  });
  it('rejects invalid ranges', () => {
    expect(() => secureRng.int(0)).toThrow();
    expect(() => secureRng.int(1.5)).toThrow();
  });
  it('is roughly uniform (chi-square, 10 buckets, 50k draws)', () => {
    const counts = Array(10).fill(0);
    const N = 50_000;
    for (let i = 0; i < N; i++) counts[secureRng.int(10)]++;
    const exp = N / 10;
    const chi = counts.reduce((s, c) => s + (c - exp) ** 2 / exp, 0);
    expect(chi).toBeLessThan(33.7); // p ≈ 0.0001 critical value for 9 dof
  });
  it('float() is in [0,1)', () => {
    for (let i = 0; i < 1000; i++) {
      const f = secureRng.float();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });
  it('shuffle keeps all elements', () => {
    const a = Array.from({ length: 52 }, (_, i) => i);
    expect(shuffle(seededRng(3), a).sort((x, y) => x - y)).toEqual(a);
  });
  it('payouts are integers and never rounded up', () => {
    expect(payoutFromBp(100, toBp(1.96))).toBe(196);
    expect(payoutFromBp(100, toBp(0.29))).toBe(29);
    expect(payoutFromBp(3, toBp(1.5))).toBe(4);
    expect(payoutFromBp(1, toBp(0.5))).toBe(0);
    expect(Number.isInteger(payoutFromBp(12345, toBp(3.33)))).toBe(true);
  });
});
