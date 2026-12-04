import type { GameMeta, GameCategory } from '../types';
import { SLOT_MODELS, slotRtp, slotHitRate } from './logic/slots';
import {
  SLOT_GAME_MODEL,
  ROULETTE_PAYS,
  luckyDiceBp,
  DOUBLE_DICE,
  COIN_PAY,
  LUCKY_WHEEL,
  GOLD_WHEEL,
  kenoRtp,
  KENO_TABLE,
  PLINKO_TABLES,
  plinkoRtp,
  CHEST_PRIZES,
  FISH_PRIZES,
  VILLAGER_PRIZES,
  tableRtp,
  SCRATCH_PRIZES,
  scratchRtp,
  BINGO_DRAWS,
  BINGO_PAYS,
  RACES,
  racerPay,
  MOBS,
  RPS_PAY,
  BAC_PAYS,
} from './logic/instant';
import { TOWER_MODES, TOWER_FLOORS, towerMultiplier, minesMultiplier, BLOCK_SURVIVE } from './logic/ladder';
import { JOB_PAYS } from './logic/cards';

const pct = (x: number, d = 2) => `${(x * 100).toFixed(d)}%`;
const BP = 10_000;

export const SLOT_THEMES: Record<string, { symbols: { name: string; sprite: string }[]; bg: string; frame: string }> = {
  'gold-rush-slots': {
    bg: 'from-violet-950 to-black',
    frame: '#B57BFF',
    symbols: [
      { name: 'End Stone', sprite: 'endstone' },
      { name: 'Obsidian', sprite: 'obsidian' },
      { name: 'Chorus Fruit', sprite: 'chorus' },
      { name: 'Ender Pearl', sprite: 'pearl' },
      { name: 'Shulker', sprite: 'shulker' },
      { name: 'Eye of Ender', sprite: 'eye' },
      { name: 'End Crystal', sprite: 'crystal' },
    ],
  },
  'diamond-fortune': {
    bg: 'from-cyan-900/60 to-slate-900',
    frame: '#5ef2e8',
    symbols: [
      { name: 'Coal', sprite: 'coal' },
      { name: 'Copper', sprite: 'copper' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'Lapis', sprite: 'lapis' },
      { name: 'Gold', sprite: 'ingot' },
      { name: 'Pickaxe', sprite: 'pickaxe' },
      { name: 'Diamond', sprite: 'diamond' },
    ],
  },
  'nether-riches': {
    bg: 'from-red-950 to-stone-950',
    frame: '#ff8c1a',
    symbols: [
      { name: 'Netherrack', sprite: 'netherrack' },
      { name: 'Coal', sprite: 'coal' },
      { name: 'Redstone', sprite: 'redstone' },
      { name: 'Fire', sprite: 'fire' },
      { name: 'Gold Ingot', sprite: 'ingot' },
      { name: 'Ancient Debris', sprite: 'debris' },
      { name: 'Netherite', sprite: 'netherite' },
    ],
  },
  'emerald-empire': {
    bg: 'from-emerald-950 to-stone-900',
    frame: '#00C878',
    symbols: [
      { name: 'Wheat', sprite: 'wheat' },
      { name: 'Coal', sprite: 'coal' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'Book', sprite: 'book' },
      { name: 'Gold', sprite: 'ingot' },
      { name: 'Villager', sprite: 'villager' },
      { name: 'Emerald', sprite: 'emerald' },
    ],
  },
  'creeper-cash': {
    bg: 'from-green-950 to-zinc-900',
    frame: '#5cb85c',
    symbols: [
      { name: 'Grass Block', sprite: 'block' },
      { name: 'Coal', sprite: 'coal' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'TNT', sprite: 'tnt' },
      { name: 'Gold', sprite: 'ingot' },
      { name: 'Emerald', sprite: 'emerald' },
      { name: 'Creeper', sprite: 'creeper' },
    ],
  },
  'ender-dragon': {
    bg: 'from-purple-950 to-black',
    frame: '#b06ae0',
    symbols: [
      { name: 'Coal', sprite: 'coal' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'Ender Pearl', sprite: 'pearl' },
      { name: 'Enderman', sprite: 'enderman' },
      { name: 'Elytra', sprite: 'elytra' },
      { name: 'Diamond', sprite: 'diamond' },
      { name: 'Dragon Egg', sprite: 'egg' },
    ],
  },
  'ancient-debris': {
    bg: 'from-stone-800 to-black',
    frame: '#8b6a4a',
    symbols: [
      { name: 'Netherrack', sprite: 'netherrack' },
      { name: 'Coal', sprite: 'coal' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'Gold', sprite: 'ingot' },
      { name: 'Diamond', sprite: 'diamond' },
      { name: 'Ancient Debris', sprite: 'debris' },
      { name: 'Netherite', sprite: 'netherite' },
    ],
  },
  'lucky-villager': {
    bg: 'from-yellow-900/60 to-stone-900',
    frame: '#f2d16b',
    symbols: [
      { name: 'Wheat', sprite: 'wheat' },
      { name: 'Boot', sprite: 'boot' },
      { name: 'Iron', sprite: 'iron' },
      { name: 'Sword', sprite: 'sword' },
      { name: 'Gold', sprite: 'ingot' },
      { name: 'Emerald', sprite: 'emerald' },
      { name: 'Villager', sprite: 'villager' },
    ],
  },
};

function slotOdds(id: string) {
  return () => {
    const m = SLOT_MODELS[SLOT_GAME_MODEL[id]];
    const t = SLOT_THEMES[id];
    const total = m.weights.reduce((a, b) => a + b, 0);
    return [
      `Return to player: ${pct(slotRtp(m))} (exact, enumerated over every combination).`,
      `Hit frequency: ${pct(slotHitRate(m))} of spins pay something.`,
      `Each reel shows each symbol with the same fixed probability: ${t.symbols.map((s, i) => `${s.name} ${m.weights[i]}/${total}`).join(', ')}.`,
      `Three of a kind pays: ${t.symbols.map((s, i) => `${s.name} ${m.pay3[i]}x`).join(', ')}.`,
      `Reels 1 + 2 matching (reel 3 different) pays: ${t.symbols.map((s, i) => `${s.name} ${m.pay2[i]}x`).join(', ')}.`,
      'Every visible symbol, including the rows above and below the payline, is an independent random draw. There are no engineered near-misses.',
    ];
  };
}

type Def = Omit<GameMeta, 'num' | 'minBet' | 'maxBet' | 'original'> & Partial<Pick<GameMeta, 'minBet' | 'maxBet' | 'original'>>;

const slot = (id: string, name: string, tagline: string, sprite: string, colors: [string, string], extra: Partial<Def> = {}): Def => ({
  id,
  name,
  category: 'slots',
  tagline,
  sprite,
  colors,
  mode: 'instant',
  howToPlay: ['Choose your stake.', 'Press Spin.', 'Wins are paid on the middle row (the payline) from left to right.'],
  odds: slotOdds(id),
  ...extra,
});

const defs: Def[] = [
  // ----- Slots -----
  slot('gold-rush-slots', 'Void Rush Slots', 'Strike it rich at the edge of the void', 'eye', ['#3b1a78', '#0a0518']),
  slot('diamond-fortune', 'Diamond Fortune', 'Deep in the diamond caves', 'diamond', ['#0b4a52', '#081a22']),
  slot('nether-riches', 'Nether Riches', 'High-volatility fortress loot', 'fire', ['#5a0f0f', '#160606']),
  slot('emerald-empire', 'Emerald Empire', 'Trade your way to the top', 'emerald', ['#004a2c', '#06150f']),
  slot('creeper-cash', 'Creeper Cash', "That's a nice payline you've got…", 'creeper', ['#1e5e20', '#0a160a']),
  slot('ender-dragon', "Ender Dragon's Treasure", 'High-volatility End city riches', 'egg', ['#3a0f5a', '#0b0614'], { isNew: true }),
  slot('ancient-debris', 'Ancient Debris', 'Mine netherite at Y=15', 'debris', ['#3a2a1e', '#0c0806']),
  slot('lucky-villager', 'Lucky Villager', 'Hmm! A village full of prizes', 'villager', ['#5a4a1a', '#141006']),

  // ----- Table & card -----
  {
    id: 'european-roulette',
    name: 'European Roulette',
    category: 'table',
    tagline: 'Single zero, 37 pockets',
    sprite: 'wheel',
    colors: ['#0d4d2a', '#061a0e'],
    mode: 'instant',
    howToPlay: ['Pick a chip value.', 'Click numbers or outside bets on the table to place chips.', 'Press Spin. Winning bets are paid, losing bets are collected.'],
    odds: () => [
      'Wheel: 0–36 (37 pockets), each pocket 1/37.',
      `Pays: straight ${ROULETTE_PAYS.straight}:1, dozen/column 2:1, red/black/odd/even/low/high 1:1.`,
      `Return to player: ${pct(36 / 37)} on every bet. Zero loses all outside bets.`,
    ],
  },
  {
    id: 'american-roulette',
    name: 'American Roulette',
    category: 'table',
    tagline: 'Double zero, 38 pockets',
    sprite: 'wheel',
    colors: ['#5a0f0f', '#160606'],
    mode: 'instant',
    howToPlay: ['Pick a chip value.', 'Click numbers (including 0 and 00) or outside bets.', 'Press Spin.'],
    odds: () => [
      'Wheel: 0, 00 and 1–36 (38 pockets), each pocket 1/38.',
      'Pays: straight 35:1, dozen/column 2:1, even-money bets 1:1.',
      `Return to player: ${pct(36 / 38)}. European Roulette has better odds for the player.`,
    ],
  },
  {
    id: 'blackjack',
    name: 'Blackjack',
    category: 'table',
    tagline: 'Beat the dealer to 21',
    sprite: 'card',
    colors: ['#0d4d2a', '#061a0e'],
    mode: 'stateful',
    multiplayer: true,
    howToPlay: [
      'Place a bet and press Deal. You and the dealer each get two cards; one dealer card is face down.',
      'Hit to take a card, Stand to keep your total, Double to double your bet and take exactly one card.',
      'Get closer to 21 than the dealer without going over. Aces count 1 or 11, face cards 10.',
    ],
    odds: () => [
      '6-deck shoe, reshuffled every hand. Dealer stands on all 17s.',
      'Win pays 1:1. Blackjack pays 3:2. Ties (push) return your bet.',
      'Double on any first two cards. No splitting or insurance in this version.',
      'Return to player with basic strategy is about 99.3%.',
      'Leaving mid-hand forfeits the hand.',
    ],
  },
  {
    id: 'texas-holdem',
    name: "Texas Hold'em",
    category: 'table',
    tagline: 'Heads-up against the house',
    sprite: 'heart',
    colors: ['#1d3a7a', '#070e1e'],
    mode: 'stateful',
    multiplayer: true,
    howToPlay: [
      'Place an ante. You and the dealer get 2 hole cards and the 3-card flop is shown.',
      'Fold (lose the ante) or Call (add 2× the ante). The turn and river are dealt.',
      'Best five-card hand from your 2 cards + 5 community cards wins. Wins pay 1:1 on ante and call; ties push.',
    ],
    odds: () => [
      'Single 52-card deck shuffled with a secure RNG every hand.',
      'Dealer always plays (no qualification). Ante and call both pay 1:1 on a win.',
      'With sensible folding (fold the worst ~15% of flops), RTP is roughly 97–98%.',
    ],
  },
  {
    id: 'three-card-poker',
    name: 'Three Card Poker',
    category: 'table',
    tagline: 'Quick-fire poker',
    sprite: 'card',
    colors: ['#3a0f5a', '#0b0614'],
    mode: 'stateful',
    howToPlay: [
      'Place an ante and see your three cards.',
      'Fold (lose the ante) or Play (add a bet equal to the ante).',
      'Dealer qualifies with Queen-high or better. If not, ante pays 1:1 and play pushes. If it qualifies, the higher hand wins both bets 1:1.',
    ],
    odds: () => [
      'Hand ranks (high to low): Straight Flush, Three of a Kind, Straight, Flush, Pair, High Card.',
      'Ante bonus (paid regardless of dealer): Straight 1:1, Three of a Kind 4:1, Straight Flush 5:1.',
      'Play if you hold Q-6-4 or better. RTP with that strategy is about 96.6%.',
    ],
  },
  {
    id: 'baccarat',
    name: 'Baccarat',
    category: 'table',
    tagline: 'Player, Banker or Tie',
    sprite: 'card',
    colors: ['#5a0f2a', '#16060c'],
    mode: 'instant',
    howToPlay: ['Place chips on Player, Banker and/or Tie.', 'Press Deal. Third-card rules are applied automatically.', 'Hand closest to 9 wins.'],
    odds: () => [
      `8-deck shoe. Player pays 1:1, Banker pays 0.95:1 (5% commission), Tie pays 8:1 (returns ${BAC_PAYS.tie}x).`,
      'On a tie, Player and Banker bets are returned.',
      'RTP: Banker 98.94%, Player 98.76%, Tie 85.64%.',
    ],
  },
  {
    id: 'video-poker',
    name: 'Video Poker',
    category: 'table',
    tagline: 'Jacks or Better, full pay',
    sprite: 'card',
    colors: ['#1d3a7a', '#070e1e'],
    mode: 'stateful',
    howToPlay: ['Bet and Deal five cards.', 'Click cards to HOLD them.', 'Draw to replace the others. Paid on the final hand.'],
    odds: () => [
      `Pay table (returns × bet): ${JOB_PAYS.map((p) => `${p.name} ${p.pay}x`).join(', ')}.`,
      '"Jacks or Better" pays your stake back (1x). Single deck, fresh shuffle every hand.',
      'RTP with optimal play: 99.54% (9/6 Jacks or Better, royal flush paid at 800 per coin).',
    ],
  },
  {
    id: 'higher-or-lower',
    name: 'Higher or Lower',
    category: 'table',
    tagline: 'Call the next card, cash out any time',
    sprite: 'card',
    colors: ['#5a3d00', '#1a1200'],
    mode: 'stateful',
    howToPlay: [
      'Place a bet. A card is shown.',
      'Guess whether the next card is Higher-or-Same or Lower-or-Same. Each correct guess multiplies your win.',
      'Cash out any time. A wrong guess loses the round.',
    ],
    odds: () => [
      'Each new card is an independent draw of rank 2–A (13 equally likely ranks; suits are cosmetic).',
      'Chance shown on each button. Step multiplier = 98% ÷ chance, so RTP is 98% per step.',
    ],
  },

  // ----- Original arcade -----
  {
    id: 'gold-mines',
    name: 'Gold Mines',
    category: 'arcade',
    tagline: 'Dig for gold, dodge the lava',
    sprite: 'pickaxe',
    colors: ['#5a3d00', '#1a1200'],
    mode: 'stateful',
    howToPlay: ['Choose how many lava pockets hide in the 5×5 mine.', 'Dig tiles one at a time. Every gold tile raises your multiplier.', 'Cash out before you hit lava.'],
    odds: () => [
      'Lava positions are chosen by a secure shuffle when the round starts and never move.',
      'Multiplier after k gold tiles = 97% × Π (25−i)/(25−lava−i). RTP is 97% at every cash-out point.',
      `Example with 3 lava: 1 tile ${minesMultiplier(25, 3, 1)}x, 5 tiles ${minesMultiplier(25, 3, 5)}x, 10 tiles ${minesMultiplier(25, 3, 10)}x.`,
    ],
  },
  {
    id: 'tnt-mines',
    name: 'TNT Mines',
    category: 'arcade',
    tagline: 'A bigger 6×6 field packed with TNT',
    sprite: 'tnt',
    colors: ['#7a1010', '#1a0404'],
    mode: 'stateful',
    howToPlay: ['Pick the number of TNT blocks (2–30).', 'Reveal blocks on the 6×6 grid. Every safe block raises the multiplier.', 'Cash out before you light a TNT.'],
    odds: () => [
      'TNT positions are fixed by a secure shuffle at the start of the round.',
      'Multiplier after k safe blocks = 97% × Π (36−i)/(36−TNT−i). RTP 97%.',
      `Example with 6 TNT: 3 safe ${minesMultiplier(36, 6, 3)}x, 8 safe ${minesMultiplier(36, 6, 8)}x.`,
    ],
  },
  {
    id: 'elytra-crash',
    name: 'Elytra Crash',
    category: 'arcade',
    tagline: 'Fly high, bail before you crash',
    sprite: 'elytra',
    colors: ['#3a0f5a', '#0b0614'],
    mode: 'instant',
    multiplayer: true,
    howToPlay: ['Set an auto cash-out multiplier (optional) and launch.', 'The multiplier rises while you glide. Press Cash Out before the crash.', 'If the flight crashes first, the bet is lost.'],
    odds: () => [
      'The crash point is drawn when you launch: P(crash ≥ x) = 97% ÷ x. Maximum 10,000x.',
      'About 3% of flights crash instantly at 1.00x.',
      'RTP is 97% whatever cash-out you choose.',
    ],
  },
  {
    id: 'gold-plinko',
    name: 'Void Plinko',
    category: 'arcade',
    tagline: 'Drop a pearl through 12 rows of pegs',
    sprite: 'plinko',
    colors: ['#5a3d00', '#140e00'],
    mode: 'instant',
    howToPlay: ['Choose a risk level.', 'Drop a pearl. It bounces left or right (50/50) at each of 12 rows.', 'Win the multiplier of the slot it lands in.'],
    odds: () =>
      (['low', 'medium', 'high'] as const).map(
        (r) => `${r[0].toUpperCase() + r.slice(1)} risk: ${PLINKO_TABLES[r].join(' · ')} — RTP ${pct(plinkoRtp(r))} (exact, binomial).`,
      ),
  },
  {
    id: 'diamond-tower',
    name: 'Diamond Tower',
    category: 'arcade',
    tagline: 'Climb 8 floors of hidden traps',
    sprite: 'tower',
    colors: ['#0b4a52', '#061418'],
    mode: 'stateful',
    howToPlay: ['Choose a difficulty.', 'On each floor pick one tile. Diamonds let you climb, a trap ends the round.', 'Cash out any time after your first floor.'],
    odds: () =>
      (Object.keys(TOWER_MODES) as (keyof typeof TOWER_MODES)[]).map((m) => {
        const { cols, bad } = TOWER_MODES[m];
        return `${m}: ${cols} tiles, ${bad} trap per floor — floor 1 ${towerMultiplier(m, 1)}x … floor ${TOWER_FLOORS} ${towerMultiplier(m, TOWER_FLOORS)}x. RTP 97%.`;
      }),
  },
  {
    id: 'lucky-dice',
    name: 'Lucky Dice',
    category: 'arcade',
    tagline: 'Roll under or over your target',
    sprite: 'dice',
    colors: ['#1d3a7a', '#070e1e'],
    mode: 'instant',
    howToPlay: ['Drag the slider to set your win chance (2–95%).', 'Choose Roll Under or Roll Over.', 'A d100 is rolled. Higher risk means a bigger multiplier.'],
    odds: () => [
      'The roll is a uniform integer 1–100.',
      `Multiplier = 98 ÷ chance%. E.g. 50% → ${luckyDiceBp(50) / BP}x, 10% → ${luckyDiceBp(10) / BP}x. RTP 98%.`,
    ],
  },
  {
    id: 'double-dice',
    name: 'Double Dice',
    category: 'arcade',
    tagline: 'Two dice, four bets',
    sprite: 'dice',
    colors: ['#5a0f0f', '#160606'],
    mode: 'instant',
    multiplayer: true,
    howToPlay: ['Pick a bet: Under 7, Over 7, Exactly 7 or Doubles.', 'Roll two six-sided dice.'],
    odds: () =>
      Object.values(DOUBLE_DICE).map((d) => `${d.label}: chance ${pct(d.p)}, pays ${d.pay}x, RTP ${pct(d.p * d.pay)}.`),
  },
  {
    id: 'coin-flip',
    name: 'Coin Flip',
    category: 'arcade',
    tagline: 'Gold or Iron?',
    sprite: 'coin',
    colors: ['#5a3d00', '#1a1200'],
    mode: 'instant',
    howToPlay: ['Pick Gold (heads) or Iron (tails).', 'Flip!'],
    odds: () => [`50% chance. Win pays ${COIN_PAY}x. RTP ${pct(COIN_PAY / 2)}.`],
  },
  {
    id: 'lucky-wheel',
    name: 'Lucky Wheel',
    category: 'arcade',
    tagline: '54 segments, six ores',
    sprite: 'wheel',
    colors: ['#004a2c', '#06150f'],
    mode: 'instant',
    multiplayer: true,
    howToPlay: ['Pick the ore you think the wheel will stop on.', 'Spin. If it lands on your ore you win that ore’s multiplier.'],
    odds: () => [
      ...LUCKY_WHEEL.map((s) => `${s.id}: ${s.count}/54 segments, pays ${s.pay}x, RTP ${pct((s.count / 54) * s.pay)}.`),
      'The segment layout is fixed and shown on the wheel.',
    ],
  },
  {
    id: 'gold-wheel',
    name: 'Void Wheel',
    category: 'arcade',
    tagline: 'One spin, twenty segments',
    sprite: 'coin',
    colors: ['#5a3d00', '#1a1200'],
    mode: 'instant',
    howToPlay: ['Choose a stake.', 'Spin. You win the multiplier shown on the segment the pointer stops at.'],
    odds: () => {
      const counts = new Map<number, number>();
      GOLD_WHEEL.forEach((m) => counts.set(m, (counts.get(m) ?? 0) + 1));
      return [
        ...[...counts.entries()].sort((a, b) => a[0] - b[0]).map(([m, c]) => `${m}x: ${c}/20 segments.`),
        `RTP ${pct(GOLD_WHEEL.reduce((a, b) => a + b, 0) / GOLD_WHEEL.length)}.`,
      ];
    },
  },
  {
    id: 'keno',
    name: 'Keno',
    category: 'arcade',
    tagline: 'Pick up to 10 of 40',
    sprite: 'keno',
    colors: ['#1d3a7a', '#070e1e'],
    mode: 'instant',
    howToPlay: ['Pick 1–10 numbers from 1–40 (or use Quick Pick).', '10 numbers are drawn. More hits pay more.'],
    odds: () =>
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
        (n) =>
          `${n} pick${n > 1 ? 's' : ''}: ${KENO_TABLE[n]
            .map((m, h) => (m ? `${h} hits ${m}x` : ''))
            .filter(Boolean)
            .join(', ')} — RTP ${pct(kenoRtp(n))}`,
      ),
  },
  {
    id: 'bingo',
    name: 'Bingo',
    category: 'arcade',
    tagline: '75-ball bingo, 40 calls',
    sprite: 'bingo',
    colors: ['#5a0f2a', '#16060c'],
    mode: 'instant',
    multiplayer: true,
    howToPlay: ['Buy a card. A random 5×5 card is printed (centre is free).', `${BINGO_DRAWS} balls are called from 75.`, 'Complete rows, columns or diagonals to win.'],
    odds: () => [
      `Pays by completed lines: ${BINGO_PAYS.map((m, i) => (i ? `${i}${i === BINGO_PAYS.length - 1 ? '+' : ''} line${i > 1 ? 's' : ''} ${m}x` : '')).filter(Boolean).join(', ')}.`,
      'Simulated over 40,000 rounds: 0 lines 55.8%, 1 line 31.8%, 2 lines 9.8%, 3 lines 2.1%, 4 lines 0.4%, 5+ 0.1%.',
      'Simulated RTP ≈ 95.6%. Open the "Run simulation" button below to verify it yourself.',
    ],
  },
  {
    id: 'scratch-cards',
    name: 'Void Scratch Cards',
    category: 'arcade',
    tagline: 'Scratch three matching ores',
    sprite: 'scratch',
    colors: ['#3a3a3a', '#101010'],
    mode: 'instant',
    howToPlay: ['Buy a card.', 'Scratch the nine panels (or Reveal All).', 'Three matching symbols wins that symbol’s prize.'],
    odds: () => {
      const total = SCRATCH_PRIZES.reduce((s, p) => s + p.weight, 0);
      return [
        ...SCRATCH_PRIZES.map((p) => `${p.id === 'none' ? 'No win' : `Three ${p.id} (${p.pay}x)`}: ${pct(p.weight / total)}`),
        `RTP ${pct(scratchRtp())}. Like printed scratch cards, the prize is decided first, then the card is filled randomly (no symbol other than a winning one appears three times).`,
      ];
    },
  },
  {
    id: 'treasure-chests',
    name: 'Treasure Chests',
    category: 'arcade',
    tagline: 'Three chests. One choice.',
    sprite: 'chest',
    colors: ['#5a3a1a', '#140c04'],
    mode: 'instant',
    howToPlay: ['Choose a stake, then open one of three chests.', 'You win what is inside. The other chests are revealed afterwards.'],
    odds: () => {
      const total = CHEST_PRIZES.reduce((s, p) => s + p.weight, 0);
      return [
        ...CHEST_PRIZES.map((p) => `${p.label}: ${p.mult}x, chance ${pct(p.weight / total, 0)}`),
        `RTP ${pct(tableRtp(CHEST_PRIZES))}. Each chest is filled independently, so which chest you pick does not change the odds.`,
      ];
    },
  },

  // ----- Racing & more -----
  ...(['pig', 'horse', 'minecart', 'boat'] as const).map(
    (k): Def => ({
      id: `${k}-racing`,
      name: `${k[0].toUpperCase() + k.slice(1)} Racing`,
      category: 'racing',
      tagline: { pig: 'Mud, oinks and glory', horse: 'Plains derby', minecart: 'Powered rails showdown', boat: 'River regatta' }[k],
      sprite: k,
      colors: (
        {
          pig: ['#7a3a4a', '#1a0c10'],
          horse: ['#5a3a1a', '#140c04'],
          minecart: ['#3a3a3a', '#101010'],
          boat: ['#1d3a7a', '#070e1e'],
        } as const
      )[k] as unknown as [string, string],
      mode: 'instant',
      multiplayer: true,
      isNew: k === 'boat',
      howToPlay: ['Pick a racer. Each racer has published odds.', 'Start the race. If your racer finishes first, you win its multiplier.'],
      odds: () => {
        const race = RACES[k];
        const total = race.reduce((s, r) => s + r.weight, 0);
        return [
          ...race.map((r, i) => `${r.name}: wins ${pct(r.weight / total, 0)} of races, pays ${racerPay(race, i)}x`),
          'Multiplier = 95% ÷ win chance (rounded down), so RTP is just under 95% for every racer.',
          'The winner is drawn when the race starts; the animation only shows that result.',
        ];
      },
    }),
  ),
  {
    id: 'mob-battles',
    name: 'Mob Battles',
    category: 'racing',
    tagline: 'Back your favourite mob',
    sprite: 'sword',
    colors: ['#3a1a1a', '#0c0606'],
    mode: 'instant',
    howToPlay: ['Pick two mobs to fight.', 'Back one of them. Stronger mobs win more often but pay less.'],
    odds: () => [
      `Win chance = power ÷ (power of both). Powers: ${MOBS.map((m) => `${m.name} ${m.power}`).join(', ')}.`,
      'Multiplier = 95% ÷ win chance (rounded down). RTP ≤ 95%.',
    ],
  },
  {
    id: 'rock-paper-scissors',
    name: 'Rock Paper Scissors',
    category: 'racing',
    tagline: 'Best the Iron Golem',
    sprite: 'rps',
    colors: ['#3a3a3a', '#101010'],
    mode: 'instant',
    multiplayer: true,
    howToPlay: ['Pick rock, paper or scissors.', 'The golem picks at random (1/3 each).'],
    odds: () => [`Win 1/3 pays ${RPS_PAY}x. Tie 1/3 returns your stake. Lose 1/3. RTP ${pct((RPS_PAY + 1) / 3)}.`],
  },
  {
    id: 'fishing-fortune',
    name: 'Fishing Fortune',
    category: 'racing',
    tagline: 'Cast a line for treasure',
    sprite: 'fish',
    colors: ['#0b3a5a', '#040e16'],
    mode: 'instant',
    howToPlay: ['Choose a stake and cast your line.', 'Whatever bites is your prize.'],
    odds: () => {
      const total = FISH_PRIZES.reduce((s, p) => s + p.weight, 0);
      return [...FISH_PRIZES.map((p) => `${p.label}: ${p.mult}x, chance ${pct(p.weight / total, 0)}`), `RTP ${pct(tableRtp(FISH_PRIZES))}.`];
    },
  },
  {
    id: 'villagers-mystery',
    name: "Villager's Mystery",
    category: 'racing',
    tagline: 'Which trader will answer?',
    sprite: 'villager',
    colors: ['#4a3a1a', '#120e06'],
    mode: 'instant',
    howToPlay: ['Ring the bell. A random villager answers with a trade.', 'Each profession pays a different multiplier.'],
    odds: () => {
      const total = VILLAGER_PRIZES.reduce((s, p) => s + p.weight, 0);
      return [...VILLAGER_PRIZES.map((p) => `${p.label}: ${p.mult}x, chance ${pct(p.weight / total, 0)}`), `RTP ${pct(tableRtp(VILLAGER_PRIZES))}.`];
    },
  },
  {
    id: 'block-drop',
    name: 'Block Drop',
    category: 'racing',
    tagline: 'Stack blocks as high as you dare',
    sprite: 'block',
    colors: ['#1e5e20', '#061406'],
    mode: 'stateful',
    isNew: true,
    howToPlay: ['Place a bet.', 'Drop blocks onto the tower. Each block that lands raises the multiplier.', 'Cash out before a block topples the tower.'],
    odds: () => [
      `Each block lands safely with probability ${pct(BLOCK_SURVIVE, 0)}, independently.`,
      'Multiplier after n blocks = 97% ÷ 0.82ⁿ (rounded down). RTP 97% at every cash-out point.',
    ],
  },
  {
    id: 'ender-pearl-drop',
    name: 'Ender Pearl Drop',
    category: 'racing',
    tagline: 'How far will it fly?',
    sprite: 'pearl',
    colors: ['#004a44', '#041412'],
    mode: 'instant',
    isNew: true,
    howToPlay: ['Choose a target multiplier (1.01x–1000x).', 'Throw. If the pearl flies at least that far, you win the target.'],
    odds: () => ['Win chance = 97% ÷ target. E.g. 2x → 48.5%, 10x → 9.7%. RTP 97%.'],
  },
];

/** Void accent pairs used for each game's cover art and thumbnail tint (cycled so neighbours differ). */
export const VOID_HUES: [string, string][] = [
  ['#8b5cf6', '#d946ef'],
  ['#6366f1', '#22d3ee'],
  ['#a855f7', '#2dd4bf'],
  ['#c026d3', '#7c3aed'],
  ['#7c3aed', '#38bdf8'],
  ['#db2777', '#8b5cf6'],
  ['#4f46e5', '#e879f9'],
  ['#9333ea', '#34d399'],
];

export const GAMES: GameMeta[] = defs.map((d, i) => ({
  minBet: 1,
  maxBet: 100_000,
  original: d.category !== 'table',
  ...d,
  colors: VOID_HUES[i % VOID_HUES.length],
  num: i + 1,
}));

export const GAME_BY_ID: Record<string, GameMeta> = Object.fromEntries(GAMES.map((g) => [g.id, g]));

/** Games played in several steps (start → actions → finish). Elytra Crash resolves like an instant game but plays live. */
export const playsInSteps = (g: GameMeta | undefined) => !!g && (g.mode !== 'instant' || g.id === 'elytra-crash');

export const CATEGORIES: { id: GameCategory | 'all' | 'original' | 'multiplayer'; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'original', label: 'Originals' },
  { id: 'slots', label: 'Slots' },
  { id: 'table', label: 'Table & Cards' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'racing', label: 'Racing & More' },
  { id: 'multiplayer', label: 'Multiplayer' },
];
