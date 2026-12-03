/**
 * Player progression. XP comes from participation (rounds played, distinct games tried,
 * achievements) — never from how much Gold is wagered. Ranks and cosmetics never affect odds.
 */
import type { AppState } from './store';

export const RANKS = [
  { name: 'Coal', xp: 0, color: '#6b6b6b', sprite: 'coal' },
  { name: 'Copper', xp: 300, color: '#d87a3a', sprite: 'copper' },
  { name: 'Iron', xp: 900, color: '#c8c8c8', sprite: 'iron' },
  { name: 'Gold', xp: 2000, color: '#FFD700', sprite: 'ingot' },
  { name: 'Emerald', xp: 4000, color: '#00C878', sprite: 'emerald' },
  { name: 'Diamond', xp: 7000, color: '#5ef2e8', sprite: 'diamond' },
  { name: 'Netherite', xp: 11000, color: '#5a4a4a', sprite: 'netherite' },
  { name: 'Obsidian', xp: 16000, color: '#4b1a7a', sprite: 'egg' },
  { name: 'Bedrock', xp: 23000, color: '#3a3a3a', sprite: 'debris' },
  { name: 'Ender Legend', xp: 32000, color: '#b06ae0', sprite: 'pearl' },
] as const;

export function rankFor(xp: number) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { index: i, rank: cur, next, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  sprite: string;
  points: number;
  check: (s: AppState) => boolean;
}

const totalPlays = (s: AppState) => Object.values(s.stats).reduce((a, g) => a + g.plays, 0);
const gamesTried = (s: AppState) => Object.values(s.stats).filter((g) => g.plays > 0).length;
const plays = (s: AppState, ids: string[]) => ids.reduce((a, id) => a + (s.stats[id]?.plays ?? 0), 0);
const bestMult = (s: AppState) => Math.max(0, ...Object.values(s.stats).map((g) => g.bestMult));

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-round', name: 'Punch a Tree', desc: 'Play your first round.', sprite: 'block', points: 50, check: (s) => totalPlays(s) >= 1 },
  { id: 'rounds-50', name: 'Getting Wood', desc: 'Play 50 rounds.', sprite: 'pickaxe', points: 100, check: (s) => totalPlays(s) >= 50 },
  { id: 'rounds-250', name: 'Mine Diamonds', desc: 'Play 250 rounds.', sprite: 'diamond', points: 250, check: (s) => totalPlays(s) >= 250 },
  { id: 'rounds-1000', name: 'Ender Regular', desc: 'Play 1,000 rounds.', sprite: 'pearl', points: 500, check: (s) => totalPlays(s) >= 1000 },
  { id: 'explorer-5', name: 'Explorer', desc: 'Try 5 different games.', sprite: 'boot', points: 100, check: (s) => gamesTried(s) >= 5 },
  { id: 'explorer-20', name: 'Adventuring Time', desc: 'Try 20 different games.', sprite: 'elytra', points: 300, check: (s) => gamesTried(s) >= 20 },
  { id: 'explorer-40', name: 'Completionist', desc: 'Play all 40 games.', sprite: 'crown', points: 1000, check: (s) => gamesTried(s) >= 40 },
  { id: 'slots-25', name: 'Reel Miner', desc: 'Spin slots 25 times.', sprite: 'ingot', points: 100, check: (s) => plays(s, ['gold-rush-slots', 'diamond-fortune', 'nether-riches', 'emerald-empire', 'creeper-cash', 'ender-dragon', 'ancient-debris', 'lucky-villager']) >= 25 },
  { id: 'cards-25', name: 'Card Shark', desc: 'Play 25 card-game rounds.', sprite: 'card', points: 100, check: (s) => plays(s, ['blackjack', 'texas-holdem', 'three-card-poker', 'baccarat', 'video-poker', 'higher-or-lower']) >= 25 },
  { id: 'racer', name: 'Track Regular', desc: 'Watch 20 races.', sprite: 'horse', points: 100, check: (s) => plays(s, ['pig-racing', 'horse-racing', 'minecart-racing', 'boat-racing']) >= 20 },
  { id: 'mult-10', name: 'Lucky Strike', desc: 'Win a 10x multiplier or better.', sprite: 'star', points: 150, check: (s) => bestMult(s) >= 10 },
  { id: 'mult-100', name: 'Strike the Motherlode', desc: 'Win a 100x multiplier or better.', sprite: 'trophy', points: 400, check: (s) => bestMult(s) >= 100 },
  { id: 'blackjack', name: 'Twenty-One', desc: 'Hit a natural blackjack.', sprite: 'heart', points: 150, check: (s) => s.flags.includes('natural-blackjack') },
  { id: 'royal', name: 'Royalty', desc: 'Get a Royal Flush in Video Poker.', sprite: 'crown', points: 1000, check: (s) => s.flags.includes('royal-flush') },
  { id: 'mines-10', name: 'Spelunker', desc: 'Reveal 10 safe tiles in one Mines round.', sprite: 'tnt', points: 200, check: (s) => s.flags.includes('mines-10') },
  { id: 'tower-top', name: 'Sky Limit', desc: 'Reach the top of Diamond Tower.', sprite: 'tower', points: 300, check: (s) => s.flags.includes('tower-top') },
  { id: 'social', name: 'Village Friend', desc: 'Add a friend.', sprite: 'villager', points: 50, check: (s) => s.friends.length >= 1 },
  { id: 'room', name: 'Party Host', desc: 'Host a multiplayer room.', sprite: 'chest', points: 100, check: (s) => s.flags.includes('hosted-room') },
  { id: 'responsible', name: 'Steady Hands', desc: 'Set a responsible-play limit.', sprite: 'golem', points: 100, check: (s) => s.limits.dailyLossLimit !== null || s.limits.sessionMinutes !== null },
  { id: 'profile', name: 'Make it Yours', desc: 'Equip a cosmetic item.', sprite: 'book', points: 50, check: (s) => Object.values(s.equipped).some(Boolean) },
  { id: 'tournament', name: 'Contender', desc: 'Join a tournament.', sprite: 'trophy', points: 100, check: (s) => s.joinedTournaments.length > 0 },
];

export type CosmeticSlot = 'frame' | 'nameColor' | 'banner' | 'emote' | 'title' | 'background' | 'cardBack' | 'dice';
export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  cost: number;
  value: string; // CSS colour / gradient / text, depending on slot
  season?: string;
}

export const COSMETICS: Cosmetic[] = [
  { id: 'frame-gold', slot: 'frame', name: 'Gold Frame', cost: 100, value: '#FFD700' },
  { id: 'frame-emerald', slot: 'frame', name: 'Emerald Frame', cost: 200, value: '#00C878' },
  { id: 'frame-diamond', slot: 'frame', name: 'Diamond Frame', cost: 400, value: '#5ef2e8' },
  { id: 'frame-ender', slot: 'frame', name: 'Ender Frame', cost: 800, value: '#b06ae0' },
  { id: 'frame-void', slot: 'frame', name: 'Socotra Void Frame', cost: 1000, value: '#3EE6D2' },
  { id: 'name-gold', slot: 'nameColor', name: 'Golden Name', cost: 150, value: '#FFD700' },
  { id: 'name-emerald', slot: 'nameColor', name: 'Emerald Name', cost: 150, value: '#00C878' },
  { id: 'name-redstone', slot: 'nameColor', name: 'Redstone Name', cost: 150, value: '#ff5a5a' },
  { id: 'name-ender', slot: 'nameColor', name: 'Ender Name', cost: 300, value: '#c78bff' },
  { id: 'name-void', slot: 'nameColor', name: 'Void-Touched Name', cost: 400, value: '#e879f9' },
  { id: 'banner-mine', slot: 'banner', name: 'Gold Mine Banner', cost: 200, value: 'linear-gradient(135deg,#5a3d00,#1a1200 60%,#FFD700)' },
  { id: 'banner-nether', slot: 'banner', name: 'Nether Banner', cost: 250, value: 'linear-gradient(135deg,#7a1010,#1a0404 60%,#ff8c1a)' },
  { id: 'banner-end', slot: 'banner', name: 'End City Banner', cost: 350, value: 'linear-gradient(135deg,#3a0f5a,#0b0614 60%,#f2e6a0)' },
  { id: 'banner-ocean', slot: 'banner', name: 'Ocean Monument Banner', cost: 250, value: 'linear-gradient(135deg,#0b4a52,#041418 60%,#3fd0c0)' },
  { id: 'banner-void', slot: 'banner', name: 'Socotra Rift Banner', cost: 500, value: 'radial-gradient(ellipse at 80% 20%,#8b5cf6aa,transparent 50%),radial-gradient(ellipse at 10% 90%,#3ee6d266,transparent 50%),linear-gradient(135deg,#1a0b3a,#05030B)' },
  { id: 'emote-gg', slot: 'emote', name: ':gg: emote', cost: 75, value: 'GG' },
  { id: 'emote-creeper', slot: 'emote', name: ':ssss: emote', cost: 75, value: 'ssss…' },
  { id: 'emote-hmm', slot: 'emote', name: ':hmm: villager emote', cost: 75, value: 'Hmm!' },
  { id: 'title-miner', slot: 'title', name: 'Title: Gold Miner', cost: 100, value: 'Gold Miner' },
  { id: 'title-shark', slot: 'title', name: 'Title: Card Shark', cost: 200, value: 'Card Shark' },
  { id: 'title-legend', slot: 'title', name: 'Title: Town Legend', cost: 500, value: 'Town Legend' },
  { id: 'bg-deepslate', slot: 'background', name: 'Deepslate Table', cost: 150, value: '#1f2428' },
  { id: 'bg-felt', slot: 'background', name: 'Emerald Felt Table', cost: 150, value: '#0d4d2a' },
  { id: 'bg-crimson', slot: 'background', name: 'Crimson Table', cost: 200, value: '#4a0f1a' },
  { id: 'card-gold', slot: 'cardBack', name: 'Gold Card Backs', cost: 150, value: 'linear-gradient(135deg,#FFD700,#B8860B)' },
  { id: 'card-ender', slot: 'cardBack', name: 'Ender Card Backs', cost: 250, value: 'linear-gradient(135deg,#b06ae0,#3a0f5a)' },
  { id: 'dice-emerald', slot: 'dice', name: 'Emerald Dice', cost: 150, value: '#00C878' },
  { id: 'dice-gold', slot: 'dice', name: 'Gold Dice', cost: 150, value: '#FFD700' },
  { id: 'season-pumpkin', slot: 'frame', name: 'Jack o’Lantern Frame', cost: 300, value: '#ff8c1a', season: 'Halloween Nether Festival' },
  { id: 'season-snow', slot: 'banner', name: 'Gold Village Snowfall', cost: 300, value: 'linear-gradient(135deg,#dfe9f5,#4a6a8a 60%,#FFD700)', season: 'Christmas Gold Village' },
  { id: 'season-lantern', slot: 'title', name: 'Title: Lantern Bearer', cost: 300, value: 'Lantern Bearer', season: 'Lunar New Year' },
];

export const SEASONS = [
  { name: 'Lunar New Year', month: 1, color: '#e03a3a' },
  { name: 'Easter Treasure Hunt', month: 3, color: '#f4a6b6' },
  { name: 'Earth Day', month: 4, color: '#00C878' },
  { name: 'Summer Beach Festival', month: 7, color: '#3fd0c0' },
  { name: 'Socotra Void Anniversary', month: 9, color: '#B57BFF' },
  { name: 'Halloween Nether Festival', month: 10, color: '#ff8c1a' },
  { name: 'Christmas Gold Village', month: 12, color: '#dfe9f5' },
];
export function currentSeason(d = new Date()) {
  const m = d.getMonth() + 1;
  return SEASONS.find((s) => s.month === m) ?? null;
}
