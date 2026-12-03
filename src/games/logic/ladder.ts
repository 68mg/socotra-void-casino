/** Multi-step "ladder" games: the multiplier grows with each safe step; the player may cash out any time. */
import { Rng, shuffle } from './rng';

/** Mines: 97% RTP at every step. mult = 0.97 × Π (tiles−i)/(tiles−mines−i). */
export function minesMultiplier(tiles: number, mines: number, safeRevealed: number): number {
  let m = 0.97;
  for (let i = 0; i < safeRevealed; i++) m *= (tiles - i) / (tiles - mines - i);
  return Math.floor(m * 100) / 100;
}
export function placeMines(rng: Rng, tiles: number, mines: number): Set<number> {
  return new Set(shuffle(rng, Array.from({ length: tiles }, (_, i) => i)).slice(0, mines));
}

/** Diamond Tower: each floor has `cols` tiles, `bad` of which are traps. */
export const TOWER_MODES = {
  easy: { cols: 4, bad: 1 },
  medium: { cols: 3, bad: 1 },
  hard: { cols: 2, bad: 1 },
} as const;
export const TOWER_FLOORS = 8;
export function towerMultiplier(mode: keyof typeof TOWER_MODES, floors: number): number {
  const { cols, bad } = TOWER_MODES[mode];
  const p = (cols - bad) / cols;
  return Math.floor((0.97 / p ** floors) * 100) / 100;
}

/** Block Drop: every block survives with probability 82%; multiplier = 0.97 / 0.82^n. */
export const BLOCK_SURVIVE = 0.82;
export function blockDropMultiplier(n: number): number {
  return Math.floor((0.97 / BLOCK_SURVIVE ** n) * 100) / 100;
}

/** Higher or Lower: ranks drawn uniformly (2..14, with replacement). Each correct guess multiplies by 0.98 / p. */
export function hiloChance(rank: number, guess: 'higher' | 'lower'): number {
  // "higher" means same or higher, "lower" means same or lower.
  const count = guess === 'higher' ? 15 - rank : rank - 1;
  return count / 13;
}
export function hiloStepMultiplier(rank: number, guess: 'higher' | 'lower'): number {
  const p = hiloChance(rank, guess);
  return Math.floor((0.98 / p) * 100) / 100;
}
