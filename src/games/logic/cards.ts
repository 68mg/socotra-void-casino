import { Rng, shuffle } from './rng';

export type Suit = 0 | 1 | 2 | 3; // ♠ ♥ ♦ ♣
export interface Card {
  rank: number; // 2..14 (11 J, 12 Q, 13 K, 14 A)
  suit: Suit;
}

export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const RANK_LABEL: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (r: number) => RANK_LABEL[r] ?? String(r);
export const cardLabel = (c: Card) => `${rankLabel(c.rank)}${SUITS[c.suit]}`;
export const isRed = (c: Card) => c.suit === 1 || c.suit === 2;

export function newShoe(rng: Rng, decks = 1): Card[] {
  const cards: Card[] = [];
  for (let d = 0; d < decks; d++)
    for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) cards.push({ rank: r, suit: s as Suit });
  return shuffle(rng, cards);
}

// ---------- Blackjack ----------
export function bjValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      aces++;
      total += 11;
    } else total += Math.min(10, c.rank);
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}
export const isBlackjack = (cards: Card[]) => cards.length === 2 && bjValue(cards).total === 21;

/** Dealer stands on all 17s (S17). */
export function dealerPlay(hand: Card[], draw: () => Card): Card[] {
  const h = hand.slice();
  while (bjValue(h).total < 17) h.push(draw());
  return h;
}

// ---------- Baccarat ----------
export const bacValue = (cards: Card[]) => cards.reduce((s, c) => s + (c.rank >= 10 && c.rank <= 13 ? 0 : c.rank === 14 ? 1 : c.rank), 0) % 10;

export function baccaratDeal(draw: () => Card): { player: Card[]; banker: Card[]; p: number; b: number } {
  const player = [draw(), draw()];
  const banker = [draw(), draw()];
  let p = bacValue(player);
  let b = bacValue(banker);
  if (p < 8 && b < 8) {
    let third: Card | null = null;
    if (p <= 5) {
      third = draw();
      player.push(third);
    }
    if (!third) {
      if (b <= 5) banker.push(draw());
    } else {
      const t = bacValue([third]);
      const draws =
        b <= 2 ||
        (b === 3 && t !== 8) ||
        (b === 4 && t >= 2 && t <= 7) ||
        (b === 5 && t >= 4 && t <= 7) ||
        (b === 6 && (t === 6 || t === 7));
      if (draws) banker.push(draw());
    }
    p = bacValue(player);
    b = bacValue(banker);
  }
  return { player, banker, p, b };
}

// ---------- 5-card poker evaluation ----------
export const HAND_NAMES = [
  'High Card',
  'One Pair',
  'Two Pair',
  'Three of a Kind',
  'Straight',
  'Flush',
  'Full House',
  'Four of a Kind',
  'Straight Flush',
  'Royal Flush',
];

/** Returns a comparable score: category * 15^5 + kickers. Higher is better. */
export function eval5(cards: Card[]): { cat: number; score: number } {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const uniq = [...new Set(ranks)];
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (ranks[0] - ranks[4] === 4) straightHigh = ranks[0];
    else if (ranks[0] === 14 && ranks[1] === 5) straightHigh = 5; // wheel
  }
  const counts = new Map<number, number>();
  ranks.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1));
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const order = groups.map((g) => g[0]);
  let cat: number;
  let kick: number[];
  if (straightHigh && flush) {
    cat = straightHigh === 14 ? 9 : 8;
    kick = [straightHigh];
  } else if (groups[0][1] === 4) {
    cat = 7;
    kick = order;
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    cat = 6;
    kick = order;
  } else if (flush) {
    cat = 5;
    kick = ranks;
  } else if (straightHigh) {
    cat = 4;
    kick = [straightHigh];
  } else if (groups[0][1] === 3) {
    cat = 3;
    kick = order;
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    cat = 2;
    kick = order;
  } else if (groups[0][1] === 2) {
    cat = 1;
    kick = order;
  } else {
    cat = 0;
    kick = ranks;
  }
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (kick[i] ?? 0);
  return { cat, score };
}

export function bestOf(cards: Card[]): { cat: number; score: number; best: Card[] } {
  let best = { cat: -1, score: -1, best: [] as Card[] };
  const n = cards.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++)
          for (let e = d + 1; e < n; e++) {
            const h = [cards[a], cards[b], cards[c], cards[d], cards[e]];
            const r = eval5(h);
            if (r.score > best.score) best = { ...r, best: h };
          }
  return best;
}

// ---------- 3-card poker ----------
export const THREE_NAMES = ['High Card', 'Pair', 'Flush', 'Straight', 'Three of a Kind', 'Straight Flush'];
export function eval3(cards: Card[]): { cat: number; score: number } {
  const r = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  let straightHigh = 0;
  if (r[0] !== r[1] && r[1] !== r[2]) {
    if (r[0] - r[2] === 2) straightHigh = r[0];
    else if (r[0] === 14 && r[1] === 3 && r[2] === 2) straightHigh = 3;
  }
  let cat = 0;
  let kick = r;
  if (straightHigh && flush) {
    cat = 5;
    kick = [straightHigh];
  } else if (r[0] === r[2]) cat = 4;
  else if (straightHigh) {
    cat = 3;
    kick = [straightHigh];
  } else if (flush) cat = 2;
  else if (r[0] === r[1] || r[1] === r[2]) {
    cat = 1;
    const pair = r[1];
    kick = [pair, r[0] === r[1] ? r[2] : r[0]];
  }
  let score = cat;
  for (let i = 0; i < 3; i++) score = score * 15 + (kick[i] ?? 0);
  return { cat, score };
}

// ---------- Jacks or Better (9/6 full pay) ----------
export const JOB_PAYS: { name: string; pay: number }[] = [
  { name: 'Royal Flush', pay: 800 },
  { name: 'Straight Flush', pay: 50 },
  { name: 'Four of a Kind', pay: 25 },
  { name: 'Full House', pay: 9 },
  { name: 'Flush', pay: 6 },
  { name: 'Straight', pay: 4 },
  { name: 'Three of a Kind', pay: 3 },
  { name: 'Two Pair', pay: 2 },
  { name: 'Jacks or Better', pay: 1 },
];
export function jacksOrBetter(cards: Card[]): { name: string; pay: number } | null {
  const { cat } = eval5(cards);
  const map: Record<number, string> = {
    9: 'Royal Flush',
    8: 'Straight Flush',
    7: 'Four of a Kind',
    6: 'Full House',
    5: 'Flush',
    4: 'Straight',
    3: 'Three of a Kind',
    2: 'Two Pair',
  };
  if (map[cat]) return JOB_PAYS.find((p) => p.name === map[cat])!;
  if (cat === 1) {
    const counts = new Map<number, number>();
    cards.forEach((c) => counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1));
    for (const [r, n] of counts) if (n === 2 && r >= 11) return JOB_PAYS[8];
  }
  return null;
}
