import { lazy, ComponentType, LazyExoticComponent } from 'react';

type GC = LazyExoticComponent<ComponentType<{ id: string }>>;
const l = (f: () => Promise<{ default: ComponentType<{ id: string }> }>): GC => lazy(f);
const named = <K extends string>(f: () => Promise<Record<K, ComponentType<{ id: string }>>>, k: K): GC => lazy(() => f().then((m) => ({ default: m[k] })));

const Slot = l(() => import('./SlotGame'));
const Roulette = l(() => import('./Roulette'));
const Blackjack = l(() => import('./Blackjack'));
const poker = () => import('./Poker');
const cards = () => import('./MoreCards');
const ladder = () => import('./Ladder');
const flight = () => import('./Flight');
const chance = () => import('./Chance');
const draw = () => import('./Draw');
const arena = () => import('./Arena');

const Race = named(arena, 'Race');
const Mines = named(ladder, 'Mines');

/** Maps every one of the 40 game ids to its screen. */
export const GAME_COMPONENTS: Record<string, GC> = {
  'gold-rush-slots': Slot,
  'diamond-fortune': Slot,
  'nether-riches': Slot,
  'emerald-empire': Slot,
  'creeper-cash': Slot,
  'ender-dragon': Slot,
  'ancient-debris': Slot,
  'lucky-villager': Slot,
  'european-roulette': Roulette,
  'american-roulette': Roulette,
  blackjack: Blackjack,
  'texas-holdem': named(poker, 'Holdem'),
  'three-card-poker': named(poker, 'ThreeCard'),
  baccarat: named(cards, 'Baccarat'),
  'video-poker': named(cards, 'VideoPoker'),
  'higher-or-lower': named(cards, 'HigherLower'),
  'gold-mines': Mines,
  'tnt-mines': Mines,
  'elytra-crash': named(flight, 'ElytraCrash'),
  'gold-plinko': named(flight, 'Plinko'),
  'diamond-tower': named(ladder, 'Tower'),
  'lucky-dice': named(chance, 'LuckyDice'),
  'double-dice': named(chance, 'DoubleDice'),
  'coin-flip': named(chance, 'CoinFlip'),
  'lucky-wheel': named(chance, 'LuckyWheel'),
  'gold-wheel': named(chance, 'GoldWheel'),
  keno: named(draw, 'Keno'),
  bingo: named(draw, 'Bingo'),
  'scratch-cards': named(draw, 'Scratch'),
  'treasure-chests': named(draw, 'Chests'),
  'pig-racing': Race,
  'horse-racing': Race,
  'minecart-racing': Race,
  'boat-racing': Race,
  'mob-battles': named(arena, 'MobBattle'),
  'rock-paper-scissors': named(arena, 'Rps'),
  'fishing-fortune': named(arena, 'Fishing'),
  'villagers-mystery': named(arena, 'Villager'),
  'block-drop': named(ladder, 'BlockDrop'),
  'ender-pearl-drop': named(flight, 'PearlDrop'),
};
