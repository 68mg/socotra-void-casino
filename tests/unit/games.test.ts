import { describe, it, expect } from 'vitest';
import {
  resolveInstant, INSTANT, simulateRtp, kenoRtp, plinkoRtp, tableRtp, CHEST_PRIZES, FISH_PRIZES, VILLAGER_PRIZES,
  scratchRtp, GOLD_WHEEL, LUCKY_WHEEL, LUCKY_WHEEL_SEGMENTS, rouletteWins, RED, GameInputError, crashPoint, RACES, racerPay,
} from '../../src/games/logic/instant';
import { SLOT_MODELS, slotRtp } from '../../src/games/logic/slots';
import { bjValue, isBlackjack, eval5, bestOf, eval3, jacksOrBetter, baccaratDeal, bacValue, Card } from '../../src/games/logic/cards';
import { minesMultiplier, towerMultiplier, blockDropMultiplier, hiloChance } from '../../src/games/logic/ladder';
import { seededRng } from '../../src/games/logic/rng';
import { GAMES } from '../../src/games/catalog';
import { GAME_COMPONENTS } from '../../src/games';

const c = (rank: number, suit = 0): Card => ({ rank, suit: suit as 0 });

describe('catalog', () => {
  it('has exactly 40 unique games, each with a screen, rules and odds', () => {
    expect(GAMES).toHaveLength(40);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(40);
    for (const g of GAMES) {
      expect(GAME_COMPONENTS[g.id], g.id).toBeDefined();
      expect(g.howToPlay.length).toBeGreaterThan(0);
      expect(g.odds().length).toBeGreaterThan(0);
    }
  });
  it('every instant game is registered with a resolver', () => {
    for (const g of GAMES.filter((x) => x.mode === 'instant')) expect(INSTANT[g.id], g.id).toBeDefined();
  });
});

describe('published RTP is below 100% for every game (no player-advantage bugs)', () => {
  it('slots', () => Object.values(SLOT_MODELS).forEach((m) => expect(slotRtp(m)).toBeLessThan(0.98)));
  it('keno', () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((n) => expect(kenoRtp(n)).toBeLessThan(0.95)));
  it('plinko', () => (['low', 'medium', 'high'] as const).forEach((r) => expect(plinkoRtp(r)).toBeLessThan(0.98)));
  it('prize tables', () => [CHEST_PRIZES, FISH_PRIZES, VILLAGER_PRIZES].forEach((t) => expect(tableRtp(t)).toBeLessThan(0.97)));
  it('scratch & wheels', () => {
    expect(scratchRtp()).toBeLessThan(0.96);
    expect(GOLD_WHEEL.reduce((a, b) => a + b, 0) / GOLD_WHEEL.length).toBeCloseTo(0.95, 5);
    LUCKY_WHEEL.forEach((s) => expect((s.count / 54) * s.pay).toBeLessThan(0.97));
    expect(LUCKY_WHEEL_SEGMENTS).toHaveLength(54);
  });
  it('racers', () => Object.values(RACES).forEach((race) => race.forEach((_, i) => {
    const total = race.reduce((a, r) => a + r.weight, 0);
    expect((race[i].weight / total) * racerPay(race, i)).toBeLessThanOrEqual(0.95);
  })));
});

describe('random outcome distributions match the published odds (seeded simulation)', () => {
  const rng = seededRng(42);
  const cases: [string, Record<string, unknown>, number][] = [
    ['coin-flip', { side: 'heads' }, 0.98],
    ['lucky-dice', { target: 50, dir: 'under' }, 0.98],
    ['double-dice', { pick: 'seven' }, 0.9667],
    ['european-roulette', { bets: [{ type: 'red', value: 0, amount: 1000 }] }, 36 / 37],
    ['rock-paper-scissors', { move: 'rock' }, 0.96],
    ['ender-pearl-drop', { target: 2 }, 0.97],
    ['gold-wheel', {}, 0.95],
  ];
  for (const [id, params, rtp] of cases)
    it(`${id} ≈ ${(rtp * 100).toFixed(1)}%`, () => {
      expect(Math.abs(simulateRtp(id, rng, 60_000, params) - rtp)).toBeLessThan(0.02);
    });
  it('crash point P(≥2x) ≈ 48.5%', () => {
    let n = 0;
    for (let i = 0; i < 50_000; i++) if (crashPoint(rng) >= 2) n++;
    expect(Math.abs(n / 50_000 - 0.485)).toBeLessThan(0.01);
  });
});

describe('invalid inputs are rejected', () => {
  const rng = seededRng(1);
  it.each([
    ['coin-flip', 100, { side: 'edge' }],
    ['lucky-dice', 100, { target: 99, dir: 'under' }],
    ['keno', 100, { picks: [1, 1, 2] }],
    ['keno', 100, { picks: Array.from({ length: 11 }, (_, i) => i + 1) }],
    ['european-roulette', 100, { bets: [{ type: 'straight', value: 37, amount: 100 }] }],
    ['european-roulette', 100, { bets: [{ type: 'red', value: 0, amount: 50 }] }],
    ['treasure-chests', 100, { choice: 3 }],
    ['mob-battles', 100, { a: 1, b: 1, pick: 0 }],
    ['ender-pearl-drop', 100, { target: 0.5 }],
    ['baccarat', 100, { bets: { player: -100, banker: 200 } }],
  ])('%s rejects bad params', (id, stake, params) => {
    expect(() => resolveInstant(id, rng, stake, params)).toThrow(GameInputError);
  });
  it('rejects non-integer or negative stakes', () => {
    expect(() => resolveInstant('coin-flip', rng, 1.5, { side: 'heads' })).toThrow();
    expect(() => resolveInstant('coin-flip', rng, -5, { side: 'heads' })).toThrow();
  });
});

describe('game rules', () => {
  it('blackjack values', () => {
    expect(bjValue([c(14), c(13)]).total).toBe(21);
    expect(isBlackjack([c(14), c(10)])).toBe(true);
    expect(bjValue([c(14), c(14), c(9)]).total).toBe(21);
    expect(bjValue([c(10), c(9), c(5)]).total).toBe(24);
  });
  it('poker hand ranking', () => {
    expect(eval5([c(14), c(13), c(12), c(11), c(10)]).cat).toBe(9);
    expect(eval5([c(14), c(2, 1), c(3), c(4), c(5)]).cat).toBe(4); // wheel straight
    expect(eval5([c(9), c(9, 1), c(9, 2), c(4), c(4, 1)]).cat).toBe(6);
    expect(bestOf([c(2), c(2, 1), c(7), c(9, 2), c(11, 3), c(13), c(5, 1)]).cat).toBe(1);
    expect(eval5([c(10), c(10, 1), c(3), c(4, 2), c(5)]).score).toBeGreaterThan(eval5([c(9), c(9, 1), c(14), c(13, 2), c(12)]).score);
  });
  it('three card poker', () => {
    expect(eval3([c(14), c(2), c(3)]).cat).toBe(5);
    expect(eval3([c(5), c(5, 1), c(5, 2)]).cat).toBe(4);
    expect(eval3([c(5), c(6, 1), c(7, 2)]).cat).toBe(3);
  });
  it('jacks or better', () => {
    expect(jacksOrBetter([c(11), c(11, 1), c(3), c(4, 2), c(8)])?.pay).toBe(1);
    expect(jacksOrBetter([c(10), c(10, 1), c(3), c(4, 2), c(8)])).toBeNull();
    expect(jacksOrBetter([c(14), c(13), c(12), c(11), c(10)])?.pay).toBe(800);
  });
  it('baccarat naturals stand and totals are mod 10', () => {
    expect(bacValue([c(13), c(9)])).toBe(9);
    const deck = [c(4), c(5), c(10), c(2)]; // player 4+5 = natural 9, banker 10+2 = 2
    let i = 0;
    const r = baccaratDeal(() => deck[i++]);
    expect(r.player.length).toBe(2);
    expect(r.banker.length).toBe(2); // a natural ends the hand
    expect(r.p).toBe(9);
    expect(r.b).toBe(2);
  });
  it('roulette bet resolution', () => {
    expect(rouletteWins({ type: 'red', value: 0, amount: 1 }, 1)).toBe(RED.has(1));
    expect(rouletteWins({ type: 'red', value: 0, amount: 1 }, 0)).toBe(false);
    expect(rouletteWins({ type: 'dozen', value: 3, amount: 1 }, 36)).toBe(true);
    expect(rouletteWins({ type: 'column', value: 1, amount: 1 }, 34)).toBe(true);
    expect(rouletteWins({ type: 'straight', value: 37, amount: 1 }, 37)).toBe(true);
  });
  it('ladder multipliers keep a 97% return at every step', () => {
    for (let k = 1; k <= 10; k++) {
      let p = 1;
      for (let i = 0; i < k; i++) p *= (25 - 3 - i) / (25 - i);
      expect(p * minesMultiplier(25, 3, k)).toBeLessThanOrEqual(0.9701);
    }
    expect(towerMultiplier('hard', 1)).toBe(1.94);
    expect(blockDropMultiplier(1)).toBeCloseTo(1.18, 2);
    expect(hiloChance(2, 'higher')).toBe(1);
    expect(hiloChance(14, 'higher')).toBeCloseTo(1 / 13);
  });
});
