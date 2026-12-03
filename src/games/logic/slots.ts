import { Rng, BP } from './rng';

/** A slot math model. Every theme publishes its exact RTP, computed from these tables. */
export interface SlotModel {
  id: string;
  weights: number[]; // per symbol, identical on every reel
  pay3: number[]; // multiplier for three of a kind on the payline
  pay2: number[]; // multiplier when reel 1 and reel 2 match (reel 3 different)
}

export const SLOT_MODELS: Record<string, SlotModel> = {
  classic: {
    id: 'classic',
    weights: [8, 6, 5, 4, 3, 2, 1],
    pay3: [8, 12, 15, 25, 50, 150, 1000],
    pay2: [1, 2, 3, 4, 6, 10, 25],
  },
  volatile: {
    id: 'volatile',
    weights: [9, 7, 5, 4, 2, 2, 1],
    pay3: [6, 10, 20, 40, 120, 250, 2000],
    pay2: [1, 1, 2, 3, 6, 10, 40],
  },
};

export interface SlotTheme {
  model: keyof typeof SLOT_MODELS;
  symbols: { name: string; sprite: string }[]; // 7 symbols, lowest to highest value
}

/** Exact return-to-player, enumerated over every reel combination. */
export function slotRtp(m: SlotModel): number {
  const total = m.weights.reduce((a, b) => a + b, 0);
  let ev = 0;
  for (let i = 0; i < m.weights.length; i++) {
    const p = m.weights[i] / total;
    ev += p * p * p * m.pay3[i];
    ev += p * p * (1 - p) * m.pay2[i];
  }
  return ev;
}

export function slotHitRate(m: SlotModel): number {
  const total = m.weights.reduce((a, b) => a + b, 0);
  let h = 0;
  for (const w of m.weights) {
    const p = w / total;
    h += p * p; // reel1 == reel2 (covers both 3-kind and pair)
  }
  return h;
}

function drawSymbol(rng: Rng, weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng.int(total);
  for (let i = 0; i < weights.length; i++) {
    if (r < weights[i]) return i;
    r -= weights[i];
  }
  return weights.length - 1;
}

export interface SlotSpin {
  grid: number[][]; // [reel][row] row 1 is the payline
  line: number[];
  win: 'three' | 'pair' | null;
  bp: number;
}

/** Every visible cell is an independent draw from the same published distribution (no engineered near-misses). */
export function spinSlot(rng: Rng, m: SlotModel): SlotSpin {
  const grid = [0, 1, 2].map(() => [0, 1, 2].map(() => drawSymbol(rng, m.weights)));
  const line = grid.map((reel) => reel[1]);
  let bp = 0;
  let win: SlotSpin['win'] = null;
  if (line[0] === line[1] && line[1] === line[2]) {
    bp = m.pay3[line[0]] * BP;
    win = 'three';
  } else if (line[0] === line[1]) {
    bp = m.pay2[line[0]] * BP;
    win = 'pair';
  }
  return { grid, line, win, bp };
}
