import { describe, it, expect, beforeEach } from 'vitest';
import { createStore, memoryStorage, Store, STARTING_BALANCE } from '../../src/services/store';
import { placeBet, settleRound, adminAdjust, dailyNetLoss, forfeitOpenRounds } from '../../src/services/wallet';

/** Tests fund the wallet explicitly (real players start at 0 and must deposit). */
const FUNDS = 10_000;

let st: Store;
beforeEach(() => {
  st = createStore(memoryStorage());
  st.set((s) => ({ ...s, ageConfirmed: true, balance: FUNDS, transactions: [{ id: 'fund', ts: Date.now(), type: 'admin', amount: FUNDS, balanceAfter: FUNDS, note: 'Test funds' }] }));
});
const bet = (game: string, amount: number) => {
  st.lastBetAt = {}; // bypass per-game interval for test speed
  return placeBet(game, amount, st);
};

describe('wallet accuracy', () => {
  it('debits stake and credits payout exactly once', () => {
    const r = bet('coin-flip', 100);
    expect(r.ok).toBe(true);
    expect(st.get().balance).toBe(FUNDS - 100);
    const id = (r as { value: string }).value;
    expect(settleRound(id, 196, 'win', undefined, st).ok).toBe(true);
    expect(st.get().balance).toBe(FUNDS + 96);
    // Duplicate settlement is rejected and changes nothing.
    expect(settleRound(id, 196, 'win', undefined, st).ok).toBe(false);
    expect(st.get().balance).toBe(FUNDS + 96);
  });
  it('never allows negative balances', () => {
    expect(bet('coin-flip', FUNDS + 1).ok).toBe(false);
    expect(st.get().balance).toBe(FUNDS);
  });
  it('rejects fractional, zero and negative bets', () => {
    for (const a of [0, -5, 1.5, NaN]) expect(bet('coin-flip', a).ok).toBe(false);
  });
  it('rejects bets before age confirmation', () => {
    st.set((s) => ({ ...s, ageConfirmed: false }));
    expect(bet('coin-flip', 10).ok).toBe(false);
  });
  it('rejects payouts above the max multiplier and invalid payouts', () => {
    const id = (bet('coin-flip', 10) as { value: string }).value;
    expect(settleRound(id, 10 * 10_001, 'x', undefined, st).ok).toBe(false);
    expect(settleRound(id, -1, 'x', undefined, st).ok).toBe(false);
    expect(settleRound(id, 1.5, 'x', undefined, st).ok).toBe(false);
  });
  it('concurrent bets cannot overspend the balance', () => {
    const results = Array.from({ length: 20 }, (_, i) => {
      st.lastBetAt = {};
      return placeBet(`coin-flip`, 1000, st).ok || i < 0;
    });
    expect(results.filter(Boolean).length).toBe(10);
    expect(st.get().balance).toBe(0);
  });
  it('rate limits rapid bets on the same game', () => {
    expect(placeBet('coin-flip', 1, st).ok).toBe(true);
    expect(placeBet('coin-flip', 1, st).ok).toBe(false);
  });
  it('transaction ledger reconciles with the balance', () => {
    for (let i = 0; i < 25; i++) {
      const r = bet('lucky-dice', 37);
      if (r.ok) settleRound(r.value, i % 3 === 0 ? 72 : 0, 'r', undefined, st);
    }
    const s = st.get();
    const sum = s.transactions.reduce((a, t) => a + t.amount, 0);
    expect(sum).toBe(s.balance);
    expect(s.transactions[0].balanceAfter).toBe(s.balance);
  });
});

describe('responsible play limits', () => {
  it('daily loss limit blocks bets that would exceed it', () => {
    st.set((s) => ({ ...s, limits: { ...s.limits, dailyLossLimit: 150 } }));
    const r = bet('coin-flip', 100);
    settleRound((r as { value: string }).value, 0, 'lose', undefined, st);
    expect(dailyNetLoss(st.get())).toBe(100);
    expect(bet('coin-flip', 100).ok).toBe(false);
    expect(bet('coin-flip', 50).ok).toBe(true);
  });
  it('max bet and cool-off are enforced', () => {
    st.set((s) => ({ ...s, limits: { ...s.limits, maxBet: 20 } }));
    expect(bet('coin-flip', 21).ok).toBe(false);
    st.set((s) => ({ ...s, limits: { ...s.limits, maxBet: null, coolOffUntil: Date.now() + 60_000 } }));
    expect(bet('coin-flip', 5).ok).toBe(false);
  });
  it('session time limit is enforced', () => {
    st.set((s) => ({ ...s, limits: { ...s.limits, sessionMinutes: 1 } }));
    st.sessionStart = Date.now() - 61_000;
    expect(bet('coin-flip', 5).ok).toBe(false);
  });
});

describe('permissions & admin', () => {
  it('disabled games and maintenance block play for players', () => {
    st.set((s) => ({ ...s, admin: { ...s.admin, disabledGames: ['keno'] } }));
    expect(bet('keno', 5).ok).toBe(false);
    st.set((s) => ({ ...s, admin: { ...s.admin, maintenance: true, role: 'Player' } }));
    expect(bet('coin-flip', 5).ok).toBe(false);
  });
  it('balance adjustments need an authorised role and a reason, and are audit-logged', () => {
    st.set((s) => ({ ...s, admin: { ...s.admin, role: 'Moderator' } }));
    expect(adminAdjust(st.get().profile.username, 100, 'because reasons', st).ok).toBe(false);
    st.set((s) => ({ ...s, admin: { ...s.admin, role: 'Owner' } }));
    expect(adminAdjust(st.get().profile.username, 100, 'x', st).ok).toBe(false);
    expect(adminAdjust(st.get().profile.username, -999_999, 'too much', st).ok).toBe(false);
    expect(adminAdjust(st.get().profile.username, 100, 'Event prize', st).ok).toBe(true);
    expect(st.get().admin.audit[0].reason).toBe('Event prize');
    expect(st.get().transactions[0].type).toBe('admin');
  });
  it('restricted accounts cannot bet', () => {
    st.set((s) => ({ ...s, admin: { ...s.admin, restricted: [s.profile.username] } }));
    expect(bet('coin-flip', 5).ok).toBe(false);
  });
  it('abandoned rounds are forfeited once', () => {
    bet('gold-mines', 100);
    forfeitOpenRounds(undefined, st);
    forfeitOpenRounds(undefined, st);
    expect(Object.keys(st.get().openRounds)).toHaveLength(0);
    expect(st.get().balance).toBe(FUNDS - 100);
  });
  it('new players start with 0 Gold and no free bonus', () => {
    const fresh = createStore(memoryStorage());
    fresh.set((s) => ({ ...s, ageConfirmed: true }));
    expect(STARTING_BALANCE).toBe(0);
    expect(fresh.get().balance).toBe(0);
    expect(fresh.get().transactions).toHaveLength(0);
    fresh.lastBetAt = {};
    const r = placeBet('coin-flip', 1, fresh);
    expect(r.ok).toBe(false);
    expect((r as { error: string }).error).toMatch(/Deposit EarthMC Gold/);
  });
  it('XP is per round, independent of stake', () => {
    const a = (bet('coin-flip', 1) as { value: string }).value;
    settleRound(a, 0, 'x', undefined, st);
    const xp1 = st.get().xp;
    const b = (bet('coin-flip', 5000) as { value: string }).value;
    settleRound(b, 0, 'x', undefined, st);
    expect(st.get().xp - xp1).toBe(10);
  });
});
