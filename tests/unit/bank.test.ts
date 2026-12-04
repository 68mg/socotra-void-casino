import { describe, it, expect } from 'vitest';
import { reconcile, depositAmount, verifyAmount, BANK_LIMITS, OpenDeposit, payCommand, isWholeAmount } from '../../src/games/logic/bank';
import { seededRng } from '../../src/games/logic/rng';

const NOW = 1_000_000;
const dep = (id: string, amount: number, paid: boolean | 'unknown', opts: Partial<OpenDeposit> = {}): OpenDeposit => ({
  id,
  amount,
  playerBefore: 5_000,
  playerNow: paid === 'unknown' ? null : paid ? 5_000 - amount : 5_000,
  createdAt: NOW - 60_000,
  expiresAt: NOW + 10 * 60_000,
  ...opts,
});

describe('Socotra Bank deposit matching', () => {
  it('credits a deposit proven on both sides', () => {
    const r = reconcile(1037, [dep('a', 1037, true)], NOW);
    expect(r.credit).toEqual(['a']);
    expect(r.explained).toBe(true);
  });

  it('does not credit a player who paid someone else (no matching bank rise)', () => {
    const r = reconcile(0, [dep('a', 1037, true)], NOW);
    expect(r.credit).toEqual([]);
    expect(r.explained).toBe(false);
  });

  it('does not credit when the bank rose but the player never paid', () => {
    const r = reconcile(1037, [dep('a', 1037, false)], NOW);
    expect(r.credit).toEqual([]);
  });

  it('a payment reaching the bank is only counted once', () => {
    // Attacker paid a friend 1,042 at the same time as a real depositor paid 1,037.
    const r = reconcile(1037, [dep('attacker', 1042, true), dep('real', 1037, true)], NOW);
    expect(r.credit).toEqual(['real']);
  });

  it('several deposits confirmed together must add up exactly', () => {
    expect(reconcile(1037 + 512, [dep('a', 1037, true), dep('b', 512, true), dep('c', 77, false)], NOW).credit.sort()).toEqual(['a', 'b']);
    // Bank noise (owner spent 5 Gold) means nothing adds up exactly: wait rather than guess.
    const noisy = reconcile(1037 + 512 - 5, [dep('a', 1037, true), dep('b', 512, true)], NOW);
    expect(noisy.credit).toEqual([]);
    expect(noisy.explained).toBe(false);
  });

  it('ambiguous combinations are never auto-credited', () => {
    const r = reconcile(300, [dep('a', 100, true), dep('b', 200, true), dep('c', 300, true)], NOW);
    expect(r.ambiguous).toBe(true);
    expect(r.credit).toEqual([]);
  });

  it('large deposits are matched but always go to staff review', () => {
    const big = BANK_LIMITS.autoCreditMax + 50;
    const r = reconcile(big, [dep('big', big, true)], NOW);
    expect(r.credit).toEqual([]);
    expect(r.review).toEqual(['big']);
    expect(r.explained).toBe(true);
  });

  it('expired requests go to review if the player paid, otherwise lapse', () => {
    const expired = { expiresAt: NOW - 1 };
    const r = reconcile(0, [dep('paid', 1037, true, expired), dep('unpaid', 512, false, expired), dep('unknown', 300, 'unknown', expired)], NOW);
    expect(r.review).toEqual(['paid']);
    expect(r.expire.sort()).toEqual(['unknown', 'unpaid']);
  });

  it('tolerates EarthMC decimal balances', () => {
    const r = reconcile(1037.0000001, [dep('a', 1037, true, { playerBefore: 5000.25, playerNow: 3963.25 })], NOW);
    expect(r.credit).toEqual(['a']);
  });

  it('does nothing without a bank baseline', () => {
    expect(reconcile(null, [dep('a', 1037, true)], NOW).credit).toEqual([]);
  });
});

describe('Socotra Bank amounts', () => {
  it('deposit amounts add a unique 1–99 tag that is credited too', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 500; i++) {
      const a = depositAmount(1000, [1001, 1002, 1003], () => rng.float());
      expect(a).toBeGreaterThanOrEqual(1001);
      expect(a).toBeLessThanOrEqual(1099);
      expect([1001, 1002, 1003]).not.toContain(a);
    }
  });
  it('verification amounts are small and unique', () => {
    const rng = seededRng(3);
    for (let i = 0; i < 200; i++) {
      const a = verifyAmount([2, 3, 4], () => rng.float());
      expect(a).toBeGreaterThanOrEqual(5);
      expect(a).toBeLessThanOrEqual(BANK_LIMITS.verifyMax);
    }
  });
  it('validates whole amounts and builds the in-game command', () => {
    expect(isWholeAmount(10, 10, 100)).toBe(true);
    expect(isWholeAmount(10.5, 10, 100)).toBe(false);
    expect(isWholeAmount('10', 10, 100)).toBe(false);
    expect(isWholeAmount(9, 10, 100)).toBe(false);
    expect(payCommand('SocotraOwner', 1037)).toBe('/pay SocotraOwner 1037');
  });
});
