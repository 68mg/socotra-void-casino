/**
 * Instant (single-request) game resolvers.
 * Pure functions, no DOM: the same file runs in the browser (local play) and in the
 * `play-round` Supabase Edge Function (online, server-authoritative).
 * Each resolver validates its own params and throws GameInputError on anything invalid.
 */
import { Rng, BP, payoutFromBp, pickWeighted, shuffle } from './rng';
import { SLOT_MODELS, spinSlot, slotRtp } from './slots';
import { newShoe, baccaratDeal, Card } from './cards';

export class GameInputError extends Error {}
const fail = (m: string): never => {
  throw new GameInputError(m);
};
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

export interface Resolved {
  payout: number; // integer Gold returned to the player (includes stake on a win)
  detail: Record<string, unknown>;
  summary: string;
}

// ---------------- Roulette ----------------
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export type RouletteBetType = 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen' | 'column';
export interface RouletteBet {
  type: RouletteBetType;
  value: number; // straight: pocket (37 means 00), dozen/column: 1..3
  amount: number;
}
export const ROULETTE_PAYS: Record<RouletteBetType, number> = {
  straight: 35,
  red: 1,
  black: 1,
  odd: 1,
  even: 1,
  low: 1,
  high: 1,
  dozen: 2,
  column: 2,
};
export function rouletteWins(b: RouletteBet, pocket: number): boolean {
  const n = pocket === 37 ? 0 : pocket; // 00 behaves like 0 for outside bets
  if (b.type === 'straight') return b.value === pocket;
  if (n === 0) return false;
  switch (b.type) {
    case 'red':
      return RED.has(n);
    case 'black':
      return !RED.has(n);
    case 'odd':
      return n % 2 === 1;
    case 'even':
      return n % 2 === 0;
    case 'low':
      return n <= 18;
    case 'high':
      return n >= 19;
    case 'dozen':
      return Math.ceil(n / 12) === b.value;
    case 'column':
      return ((n - 1) % 3) + 1 === b.value;
  }
  return false;
}
function resolveRoulette(rng: Rng, stake: number, p: { bets?: RouletteBet[] }, american: boolean): Resolved {
  const bets = Array.isArray(p.bets) ? p.bets : fail('bets required');
  if (bets.length === 0 || bets.length > 60) fail('1-60 bets');
  let sum = 0;
  for (const b of bets) {
    if (!(b.type in ROULETTE_PAYS)) fail('bad bet type');
    if (!isInt(b.amount) || b.amount <= 0) fail('bad amount');
    if (b.type === 'straight' && (!isInt(b.value) || b.value < 0 || b.value > (american ? 37 : 36))) fail('bad pocket');
    if ((b.type === 'dozen' || b.type === 'column') && (!isInt(b.value) || b.value < 1 || b.value > 3)) fail('bad value');
    sum += b.amount;
  }
  if (sum !== stake) fail('stake mismatch');
  const pocket = rng.int(american ? 38 : 37);
  let payout = 0;
  for (const b of bets) if (rouletteWins(b, pocket)) payout += b.amount * (ROULETTE_PAYS[b.type] + 1);
  return { payout, detail: { pocket }, summary: `Ball landed on ${pocket === 37 ? '00' : pocket}` };
}

// ---------------- Dice ----------------
function resolveLuckyDice(rng: Rng, stake: number, p: { target?: number; dir?: string }): Resolved {
  const t = p.target;
  if (!isInt(t) || t < 2 || t > 95) fail('target 2-95');
  if (p.dir !== 'under' && p.dir !== 'over') fail('dir');
  const roll = rng.int(100) + 1; // 1..100
  const win = p.dir === 'under' ? roll <= t! : roll > 100 - t!;
  const bp = luckyDiceBp(t!);
  return { payout: win ? payoutFromBp(stake, bp) : 0, detail: { roll, win }, summary: `Rolled ${roll}` };
}
/** Win chance is target%; multiplier = 98% / chance. */
export const luckyDiceBp = (target: number) => Math.floor((0.98 * 100 * BP) / target);

export const DOUBLE_DICE = {
  under7: { label: 'Under 7', p: 15 / 36, pay: 2.3 },
  over7: { label: 'Over 7', p: 15 / 36, pay: 2.3 },
  seven: { label: 'Exactly 7', p: 6 / 36, pay: 5.8 },
  doubles: { label: 'Doubles', p: 6 / 36, pay: 5.8 },
} as const;
function resolveDoubleDice(rng: Rng, stake: number, p: { pick?: string }): Resolved {
  const pick = p.pick as keyof typeof DOUBLE_DICE;
  if (!(pick in DOUBLE_DICE)) fail('pick');
  const a = rng.int(6) + 1;
  const b = rng.int(6) + 1;
  const s = a + b;
  const win = pick === 'under7' ? s < 7 : pick === 'over7' ? s > 7 : pick === 'seven' ? s === 7 : a === b;
  return {
    payout: win ? payoutFromBp(stake, Math.round(DOUBLE_DICE[pick].pay * BP)) : 0,
    detail: { a, b, win },
    summary: `Rolled ${a} + ${b} = ${s}`,
  };
}

// ---------------- Coin flip ----------------
export const COIN_PAY = 1.96;
function resolveCoin(rng: Rng, stake: number, p: { side?: string }): Resolved {
  if (p.side !== 'heads' && p.side !== 'tails') fail('side');
  const result = rng.int(2) === 0 ? 'heads' : 'tails';
  return {
    payout: result === p.side ? payoutFromBp(stake, COIN_PAY * BP) : 0,
    detail: { result },
    summary: `Landed ${result === 'heads' ? 'Gold (heads)' : 'Iron (tails)'}`,
  };
}

// ---------------- Wheels ----------------
export const LUCKY_WHEEL = [
  { id: 'coal', count: 24 },
  { id: 'iron', count: 15 },
  { id: 'gold', count: 7 },
  { id: 'emerald', count: 4 },
  { id: 'diamond', count: 2 },
  { id: 'netherite', count: 2 },
].map((s) => ({ ...s, pay: Math.floor((0.96 * 54 * 100) / s.count) / 100 }));
export const LUCKY_WHEEL_SEGMENTS: string[] = (() => {
  // Spread each symbol evenly around the wheel. Layout is fixed and public.
  const slots: { id: string; key: number }[] = [];
  LUCKY_WHEEL.forEach((s, si) => {
    for (let j = 0; j < s.count; j++) slots.push({ id: s.id, key: (j + 0.5) / s.count + si * 1e-4 });
  });
  return slots.sort((a, b) => a.key - b.key).map((s) => s.id);
})();
function resolveLuckyWheel(rng: Rng, stake: number, p: { pick?: string }): Resolved {
  const sym = LUCKY_WHEEL.find((s) => s.id === p.pick) ?? fail('pick');
  const index = rng.int(LUCKY_WHEEL_SEGMENTS.length);
  const landed = LUCKY_WHEEL_SEGMENTS[index];
  return {
    payout: landed === sym!.id ? payoutFromBp(stake, Math.round(sym!.pay * BP)) : 0,
    detail: { index, landed },
    summary: `Wheel stopped on ${landed}`,
  };
}

export const GOLD_WHEEL: number[] = [0, 1.5, 0, 2, 0, 1.5, 0, 3, 0, 1.5, 0, 2, 0, 6, 0, 1.5, 0, 0, 0, 0].map((_, i, a) => a[(i * 7) % 20]);
function resolveGoldWheel(rng: Rng, stake: number): Resolved {
  const index = rng.int(GOLD_WHEEL.length);
  const m = GOLD_WHEEL[index];
  return { payout: payoutFromBp(stake, Math.round(m * BP)), detail: { index, mult: m }, summary: `Landed ${m}x` };
}

// ---------------- Keno ----------------
export const KENO_POOL = 40;
export const KENO_DRAW = 10;
function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}
export function kenoHitProb(picks: number, hits: number): number {
  return (choose(KENO_DRAW, hits) * choose(KENO_POOL - KENO_DRAW, picks - hits)) / choose(KENO_POOL, picks);
}
/** Pay table generated from a published formula (see below). The exact RTP per pick count is computed by kenoRtp(). */
export const KENO_TABLE: Record<number, number[]> = (() => {
  const t: Record<number, number[]> = {};
  for (let n = 1; n <= 10; n++) {
    const min = n <= 2 ? n : n <= 4 ? 2 : n <= 7 ? 3 : 4;
    // Pay grows ×3 per extra hit, scaled so the table returns ~94%, then rounded down to 0.1x and capped at 10,000x.
    let norm = 0;
    for (let h = min; h <= n; h++) norm += 3 ** (h - min) * kenoHitProb(n, h);
    const row = Array(n + 1).fill(0) as number[];
    for (let h = min; h <= n; h++) row[h] = Math.min(10_000, Math.floor(((0.94 * 3 ** (h - min)) / norm) * 10) / 10);
    t[n] = row;
  }
  return t;
})();
export function kenoRtp(picks: number): number {
  return KENO_TABLE[picks].reduce((s, m, h) => s + m * kenoHitProb(picks, h), 0);
}
function resolveKeno(rng: Rng, stake: number, p: { picks?: number[] }): Resolved {
  const picks = Array.isArray(p.picks) ? p.picks : fail('picks');
  if (picks.length < 1 || picks.length > 10) fail('1-10 picks');
  if (new Set(picks).size !== picks.length || picks.some((x) => !isInt(x) || x < 1 || x > KENO_POOL)) fail('bad picks');
  const drawn = shuffle(rng, Array.from({ length: KENO_POOL }, (_, i) => i + 1)).slice(0, KENO_DRAW);
  const hits = picks.filter((x) => drawn.includes(x)).length;
  const m = KENO_TABLE[picks.length][hits];
  return { payout: payoutFromBp(stake, Math.round(m * BP)), detail: { drawn, hits, mult: m }, summary: `${hits} hit${hits === 1 ? '' : 's'}` };
}

// ---------------- Plinko ----------------
export const PLINKO_ROWS = 12;
export const PLINKO_TABLES: Record<'low' | 'medium' | 'high', number[]> = {
  low: [8, 3, 1.6, 1.3, 1.1, 0.9, 0.5, 0.9, 1.1, 1.3, 1.6, 3, 8],
  medium: [24, 8, 3, 1.8, 1.1, 0.6, 0.4, 0.6, 1.1, 1.8, 3, 8, 24],
  high: [140, 24, 7, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 7, 24, 140],
};
export function plinkoRtp(risk: keyof typeof PLINKO_TABLES): number {
  return PLINKO_TABLES[risk].reduce((s, m, k) => s + (m * choose(PLINKO_ROWS, k)) / 2 ** PLINKO_ROWS, 0);
}
function resolvePlinko(rng: Rng, stake: number, p: { risk?: string }): Resolved {
  const risk = p.risk as keyof typeof PLINKO_TABLES;
  if (!(risk in PLINKO_TABLES)) fail('risk');
  const path: number[] = [];
  for (let i = 0; i < PLINKO_ROWS; i++) path.push(rng.int(2));
  const slot = path.reduce((a, b) => a + b, 0);
  const m = PLINKO_TABLES[risk][slot];
  return { payout: payoutFromBp(stake, Math.round(m * BP)), detail: { path, slot, mult: m }, summary: `Slot ${slot + 1}: ${m}x` };
}

// ---------------- Limbo-style: Ender Pearl Drop & Elytra Crash ----------------
/** Result r with P(r >= x) = 0.97 / x for x >= 1 (3% house edge), truncated to 2 decimals, capped at 10,000x. */
export function crashPoint(rng: Rng): number {
  const u = rng.float();
  const r = Math.floor((0.97 / (1 - u)) * 100) / 100;
  return Math.min(10_000, Math.max(1, r));
}
function resolveLimbo(rng: Rng, stake: number, p: { target?: number }, label: string): Resolved {
  const t = p.target;
  if (typeof t !== 'number' || !Number.isFinite(t) || t < 1.01 || t > 1000) fail('target 1.01-1000');
  const target = Math.floor(t! * 100) / 100;
  const result = crashPoint(rng);
  const win = result >= target;
  return {
    payout: win ? payoutFromBp(stake, Math.round(target * BP)) : 0,
    detail: { result, target, win },
    summary: `${label} ${result.toFixed(2)}x`,
  };
}

// ---------------- Prize tables (chests, fishing, villager) ----------------
export interface Prize {
  id: string;
  label: string;
  sprite: string;
  mult: number;
  weight: number;
}
export const tableRtp = (t: Prize[]) => t.reduce((s, p) => s + p.mult * p.weight, 0) / t.reduce((s, p) => s + p.weight, 0);

export const CHEST_PRIZES: Prize[] = [
  { id: 'dirt', label: 'Dirt', sprite: 'block', mult: 0, weight: 40 },
  { id: 'coal', label: 'Coal', sprite: 'coal', mult: 0.5, weight: 20 },
  { id: 'iron', label: 'Iron Ingot', sprite: 'iron', mult: 1, weight: 20 },
  { id: 'gold', label: 'Gold Ingot', sprite: 'ingot', mult: 1.5, weight: 12 },
  { id: 'emerald', label: 'Emerald', sprite: 'emerald', mult: 2.5, weight: 5 },
  { id: 'diamond', label: 'Diamond', sprite: 'diamond', mult: 8, weight: 2 },
  { id: 'egg', label: 'Dragon Egg', sprite: 'egg', mult: 18, weight: 1 },
];
export const FISH_PRIZES: Prize[] = [
  { id: 'boot', label: 'Old Boot', sprite: 'boot', mult: 0, weight: 30 },
  { id: 'cod', label: 'Raw Cod', sprite: 'fish', mult: 0.3, weight: 30 },
  { id: 'salmon', label: 'Salmon', sprite: 'salmon', mult: 1, weight: 20 },
  { id: 'puffer', label: 'Pufferfish', sprite: 'puffer', mult: 1.5, weight: 12 },
  { id: 'saddle', label: 'Saddle', sprite: 'saddle', mult: 3, weight: 5 },
  { id: 'book', label: 'Enchanted Book', sprite: 'book', mult: 7, weight: 2 },
  { id: 'trident', label: 'Trident', sprite: 'trident', mult: 18, weight: 1 },
];
export const VILLAGER_PRIZES: Prize[] = [
  { id: 'nitwit', label: 'Nitwit shrugs — no trade', sprite: 'villager', mult: 0, weight: 35 },
  { id: 'farmer', label: 'Farmer: wheat for gold', sprite: 'wheat', mult: 0.6, weight: 25 },
  { id: 'fletcher', label: 'Fletcher: sticks & arrows', sprite: 'sword', mult: 1, weight: 18 },
  { id: 'smith', label: 'Toolsmith: iron pickaxe', sprite: 'pickaxe', mult: 1.5, weight: 12 },
  { id: 'cleric', label: 'Cleric: redstone & lapis', sprite: 'redstone', mult: 3, weight: 6 },
  { id: 'librarian', label: 'Librarian: Mending book!', sprite: 'book', mult: 5, weight: 3 },
  { id: 'master', label: 'Master trader: diamond gear', sprite: 'diamond', mult: 12, weight: 1 },
];
function resolvePrize(rng: Rng, stake: number, table: Prize[], extra: Record<string, unknown> = {}): Resolved {
  const prize = pickWeighted(rng, table);
  return { payout: payoutFromBp(stake, Math.round(prize.mult * BP)), detail: { prize: prize.id, mult: prize.mult, ...extra }, summary: `${prize.label} (${prize.mult}x)` };
}
function resolveChests(rng: Rng, stake: number, p: { choice?: number }): Resolved {
  const c = p.choice;
  if (!isInt(c) || c < 0 || c > 2) fail('choice 0-2');
  // All three chests are filled independently from the same table; the choice cannot change the odds.
  const contents = [0, 1, 2].map(() => pickWeighted(rng, CHEST_PRIZES).id);
  const prize = CHEST_PRIZES.find((x) => x.id === contents[c!])!;
  return {
    payout: payoutFromBp(stake, Math.round(prize.mult * BP)),
    detail: { contents, choice: c, prize: prize.id, mult: prize.mult },
    summary: `${prize.label} (${prize.mult}x)`,
  };
}

// ---------------- Scratch cards ----------------
/** Like real scratch cards, the prize is drawn first from this published table, then the card is printed to show it. */
export const SCRATCH_PRIZES = [
  { id: 'none', sprite: '', pay: 0, weight: 671 },
  { id: 'coal', sprite: 'coal', pay: 1, weight: 150 },
  { id: 'iron', sprite: 'iron', pay: 2, weight: 100 },
  { id: 'gold', sprite: 'ingot', pay: 4, weight: 60 },
  { id: 'emerald', sprite: 'emerald', pay: 10, weight: 15 },
  { id: 'diamond', sprite: 'diamond', pay: 50, weight: 4 },
];
export const SCRATCH_SYMBOLS = SCRATCH_PRIZES.filter((p) => p.id !== 'none');
export const scratchRtp = () => SCRATCH_PRIZES.reduce((s, p) => s + p.pay * p.weight, 0) / SCRATCH_PRIZES.reduce((s, p) => s + p.weight, 0);
function resolveScratch(rng: Rng, stake: number): Resolved {
  const prize = pickWeighted(rng, SCRATCH_PRIZES);
  const cells: string[] = [];
  if (prize.id !== 'none') cells.push(prize.id, prize.id, prize.id);
  // Fill the rest uniformly at random; every non-winning symbol may appear at most twice.
  const counts = new Map<string, number>();
  while (cells.length < 9) {
    const options = SCRATCH_SYMBOLS.filter((s) => s.id !== prize.id && (counts.get(s.id) ?? 0) < 2);
    const pick = options[rng.int(options.length)];
    counts.set(pick.id, (counts.get(pick.id) ?? 0) + 1);
    cells.push(pick.id);
  }
  const card = shuffle(rng, cells);
  return {
    payout: payoutFromBp(stake, prize.pay * BP),
    detail: { cells: card, win: prize.id === 'none' ? null : prize.id, mult: prize.pay },
    summary: prize.pay ? `Three ${prize.id}! ${prize.pay}x` : 'No match',
  };
}

// ---------------- Bingo ----------------
export const BINGO_DRAWS = 40;
export const BINGO_PAYS = [0, 1.3, 2.8, 6, 22, 50]; // index = completed lines (5+ capped)
export function bingoCard(rng: Rng): number[] {
  // 5 columns B I N G O, each from its own 15-number range. Index 12 is the free centre (0).
  const cols = [0, 1, 2, 3, 4].map((c) => shuffle(rng, Array.from({ length: 15 }, (_, i) => c * 15 + i + 1)).slice(0, 5));
  const card: number[] = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) card.push(r === 2 && c === 2 ? 0 : cols[c][r]);
  return card;
}
export function bingoLines(card: number[], drawn: Set<number>): number {
  const marked = (i: number) => card[i] === 0 || drawn.has(card[i]);
  let lines = 0;
  for (let r = 0; r < 5; r++) if ([0, 1, 2, 3, 4].every((c) => marked(r * 5 + c))) lines++;
  for (let c = 0; c < 5; c++) if ([0, 1, 2, 3, 4].every((r) => marked(r * 5 + c))) lines++;
  if ([0, 6, 12, 18, 24].every(marked)) lines++;
  if ([4, 8, 12, 16, 20].every(marked)) lines++;
  return lines;
}
function resolveBingo(rng: Rng, stake: number): Resolved {
  const card = bingoCard(rng);
  const drawn = shuffle(rng, Array.from({ length: 75 }, (_, i) => i + 1)).slice(0, BINGO_DRAWS);
  const lines = bingoLines(card, new Set(drawn));
  const m = BINGO_PAYS[Math.min(lines, BINGO_PAYS.length - 1)];
  return { payout: payoutFromBp(stake, Math.round(m * BP)), detail: { card, drawn, lines, mult: m }, summary: `${lines} line${lines === 1 ? '' : 's'}` };
}

// ---------------- Races ----------------
export interface Racer {
  name: string;
  sprite: string;
  weight: number;
}
export const RACES: Record<string, Racer[]> = {
  pig: [
    { name: 'Porkchop', sprite: 'pig', weight: 30 },
    { name: 'Truffles', sprite: 'pig', weight: 25 },
    { name: 'Mudsy', sprite: 'pig', weight: 20 },
    { name: 'Oinkers', sprite: 'pig', weight: 15 },
    { name: 'Bacon Bolt', sprite: 'pig', weight: 10 },
  ],
  horse: [
    { name: 'Gold Hoof', sprite: 'horse', weight: 28 },
    { name: 'Saddle Storm', sprite: 'horse', weight: 22 },
    { name: 'Hay Runner', sprite: 'horse', weight: 18 },
    { name: 'Plains Dash', sprite: 'horse', weight: 14 },
    { name: 'Nether Mare', sprite: 'horse', weight: 10 },
    { name: 'Lucky Clover', sprite: 'horse', weight: 8 },
  ],
  minecart: [
    { name: 'Rail Rocket', sprite: 'minecart', weight: 25 },
    { name: 'Redstone Rider', sprite: 'minecart', weight: 25 },
    { name: 'Powered Pete', sprite: 'minecart', weight: 20 },
    { name: 'Hopper Hank', sprite: 'minecart', weight: 18 },
    { name: 'TNT Tess', sprite: 'minecart', weight: 12 },
  ],
  boat: [
    { name: 'Oak Oar', sprite: 'boat', weight: 24 },
    { name: 'Birch Breeze', sprite: 'boat', weight: 22 },
    { name: 'Spruce Spray', sprite: 'boat', weight: 20 },
    { name: 'Dark Oak Dash', sprite: 'boat', weight: 18 },
    { name: 'Mangrove Mist', sprite: 'boat', weight: 16 },
  ],
};
export const racerPay = (race: Racer[], i: number) => {
  const total = race.reduce((s, r) => s + r.weight, 0);
  return Math.floor((0.95 / (race[i].weight / total)) * 100) / 100;
};
function resolveRace(rng: Rng, stake: number, p: { pick?: number }, race: Racer[]): Resolved {
  const pick = p.pick;
  if (!isInt(pick) || pick < 0 || pick >= race.length) fail('pick');
  const winner = race.indexOf(pickWeighted(rng, race));
  // Finishing order after the winner is a random shuffle, purely cosmetic.
  const rest = shuffle(rng, race.map((_, i) => i).filter((i) => i !== winner));
  return {
    payout: winner === pick ? payoutFromBp(stake, Math.round(racerPay(race, pick!) * BP)) : 0,
    detail: { winner, order: [winner, ...rest] },
    summary: `${race[winner].name} wins!`,
  };
}

// ---------------- Mob battles ----------------
export const MOBS = [
  { id: 'zombie', name: 'Zombie', sprite: 'zombie', power: 5 },
  { id: 'skeleton', name: 'Skeleton', sprite: 'skeleton', power: 5 },
  { id: 'creeper', name: 'Creeper', sprite: 'creeper', power: 4 },
  { id: 'spider', name: 'Spider', sprite: 'spider', power: 4 },
  { id: 'enderman', name: 'Enderman', sprite: 'enderman', power: 8 },
  { id: 'blaze', name: 'Blaze', sprite: 'fire', power: 7 },
  { id: 'golem', name: 'Iron Golem', sprite: 'golem', power: 12 },
  { id: 'wither', name: 'Wither Skeleton', sprite: 'skeleton', power: 9 },
];
export function mobOdds(a: number, b: number) {
  const pa = MOBS[a].power / (MOBS[a].power + MOBS[b].power);
  return { pa, pb: 1 - pa, payA: Math.floor((0.95 / pa) * 100) / 100, payB: Math.floor((0.95 / (1 - pa)) * 100) / 100 };
}
function resolveMob(rng: Rng, stake: number, p: { a?: number; b?: number; pick?: number }): Resolved {
  const { a, b, pick } = p;
  if (!isInt(a) || !isInt(b) || a === b || a < 0 || b < 0 || a >= MOBS.length || b >= MOBS.length) fail('matchup');
  if (pick !== 0 && pick !== 1) fail('pick');
  const o = mobOdds(a!, b!);
  const total = MOBS[a!].power + MOBS[b!].power;
  const winner = rng.int(total) < MOBS[a!].power ? 0 : 1;
  const pay = pick === 0 ? o.payA : o.payB;
  return {
    payout: winner === pick ? payoutFromBp(stake, Math.round(pay * BP)) : 0,
    detail: { winner, seed: rng.int(1_000_000) },
    summary: `${MOBS[winner === 0 ? a! : b!].name} wins the battle`,
  };
}

// ---------------- Rock Paper Scissors ----------------
export const RPS_PAY = 1.88; // win 1/3 → 1.88x, tie 1/3 → stake returned. RTP 96%.
const RPS = ['rock', 'paper', 'scissors'] as const;
function resolveRps(rng: Rng, stake: number, p: { move?: string }): Resolved {
  const m = RPS.indexOf(p.move as (typeof RPS)[number]);
  if (m < 0) fail('move');
  const c = rng.int(3);
  const outcome = c === m ? 'tie' : (m - c + 3) % 3 === 1 ? 'win' : 'lose';
  const payout = outcome === 'win' ? payoutFromBp(stake, RPS_PAY * BP) : outcome === 'tie' ? stake : 0;
  return { payout, detail: { cpu: RPS[c], outcome }, summary: `Opponent chose ${RPS[c]} — ${outcome}` };
}

// ---------------- Baccarat ----------------
export const BAC_PAYS = { player: 2, banker: 1.95, tie: 9 };
function resolveBaccarat(rng: Rng, stake: number, p: { bets?: { player?: number; banker?: number; tie?: number } }): Resolved {
  const bets = p.bets ?? fail('bets');
  const amounts = { player: bets!.player ?? 0, banker: bets!.banker ?? 0, tie: bets!.tie ?? 0 };
  for (const v of Object.values(amounts)) if (!isInt(v) || v < 0) fail('bad amount');
  if (amounts.player + amounts.banker + amounts.tie !== stake || stake <= 0) fail('stake mismatch');
  const shoe = newShoe(rng, 8);
  let i = 0;
  const draw = (): Card => shoe[i++];
  const r = baccaratDeal(draw);
  const outcome = r.p > r.b ? 'player' : r.b > r.p ? 'banker' : 'tie';
  let payout = 0;
  if (outcome === 'tie') payout = payoutFromBp(amounts.tie, BAC_PAYS.tie * BP) + amounts.player + amounts.banker; // P/B push on tie
  else payout = payoutFromBp(amounts[outcome], BAC_PAYS[outcome] * BP);
  return { payout, detail: { ...r, outcome }, summary: `${outcome === 'tie' ? 'Tie' : outcome === 'player' ? 'Player' : 'Banker'} ${r.p}–${r.b}` };
}

// ---------------- Slots ----------------
export const SLOT_GAME_MODEL: Record<string, keyof typeof SLOT_MODELS> = {
  'gold-rush-slots': 'classic',
  'diamond-fortune': 'classic',
  'nether-riches': 'volatile',
  'emerald-empire': 'classic',
  'creeper-cash': 'classic',
  'ender-dragon': 'volatile',
  'ancient-debris': 'volatile',
  'lucky-villager': 'classic',
};
function resolveSlot(rng: Rng, stake: number, gameId: string): Resolved {
  const m = SLOT_MODELS[SLOT_GAME_MODEL[gameId]];
  const s = spinSlot(rng, m);
  return { payout: payoutFromBp(stake, s.bp), detail: { grid: s.grid, win: s.win }, summary: s.win ? `${s.bp / BP}x win` : 'No win' };
}
export { slotRtp };

// ---------------- Registry ----------------
type Resolver = (rng: Rng, stake: number, params: Record<string, unknown>) => Resolved;
export const INSTANT: Record<string, Resolver> = {
  ...Object.fromEntries(Object.keys(SLOT_GAME_MODEL).map((id) => [id, (rng: Rng, stake: number) => resolveSlot(rng, stake, id)])),
  'european-roulette': (r, s, p) => resolveRoulette(r, s, p, false),
  'american-roulette': (r, s, p) => resolveRoulette(r, s, p, true),
  baccarat: (r, s, p) => resolveBaccarat(r, s, p),
  'lucky-dice': (r, s, p) => resolveLuckyDice(r, s, p),
  'double-dice': (r, s, p) => resolveDoubleDice(r, s, p),
  'coin-flip': (r, s, p) => resolveCoin(r, s, p),
  'lucky-wheel': (r, s, p) => resolveLuckyWheel(r, s, p),
  'gold-wheel': (r, s) => resolveGoldWheel(r, s),
  keno: (r, s, p) => resolveKeno(r, s, p),
  bingo: (r, s) => resolveBingo(r, s),
  'gold-plinko': (r, s, p) => resolvePlinko(r, s, p),
  'scratch-cards': (r, s) => resolveScratch(r, s),
  'treasure-chests': (r, s, p) => resolveChests(r, s, p),
  'pig-racing': (r, s, p) => resolveRace(r, s, p, RACES.pig),
  'horse-racing': (r, s, p) => resolveRace(r, s, p, RACES.horse),
  'minecart-racing': (r, s, p) => resolveRace(r, s, p, RACES.minecart),
  'boat-racing': (r, s, p) => resolveRace(r, s, p, RACES.boat),
  'mob-battles': (r, s, p) => resolveMob(r, s, p),
  'rock-paper-scissors': (r, s, p) => resolveRps(r, s, p),
  'fishing-fortune': (r, s) => resolvePrize(r, s, FISH_PRIZES),
  'villagers-mystery': (r, s) => resolvePrize(r, s, VILLAGER_PRIZES),
  'ender-pearl-drop': (r, s, p) => resolveLimbo(r, s, p, 'Pearl flew'),
  'elytra-crash': (r, s, p) => resolveLimbo(r, s, p, 'Elytra crashed at'),
};

export function resolveInstant(gameId: string, rng: Rng, stake: number, params: Record<string, unknown>): Resolved {
  const fn = INSTANT[gameId];
  if (!fn) fail('unknown instant game');
  if (!isInt(stake) || stake <= 0) fail('stake must be a positive integer');
  const res = fn!(rng, stake, params ?? {});
  if (!isInt(res.payout) || res.payout < 0) throw new Error('resolver produced invalid payout');
  return res;
}

/** Monte-Carlo estimate, used for games whose RTP is easier to simulate than enumerate (published as "simulated"). */
export function simulateRtp(gameId: string, rng: Rng, rounds: number, params: Record<string, unknown> = {}): number {
  let paid = 0;
  for (let i = 0; i < rounds; i++) paid += resolveInstant(gameId, rng, 1000, params).payout;
  return paid / (rounds * 1000);
}
