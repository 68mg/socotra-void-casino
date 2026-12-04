export type GameCategory = 'slots' | 'table' | 'arcade' | 'racing';

export interface GameMeta {
  id: string;
  num: number;
  name: string;
  category: GameCategory;
  tagline: string;
  sprite: string;
  colors: [string, string]; // thumbnail gradient
  original: boolean;
  multiplayer?: boolean;
  isNew?: boolean;
  minBet: number;
  maxBet: number;
  /** "instant" games are resolved in one request (server-authoritative when online). */
  mode: 'instant' | 'stateful';
  howToPlay: string[];
  /** Plain-language odds and payout information, published for every game. */
  odds: () => string[];
}

export type TxType = 'bet' | 'win' | 'refund' | 'reset' | 'admin' | 'bonus' | 'forfeit' | 'deposit' | 'withdrawal';

export interface Transaction {
  id: string;
  ts: number;
  type: TxType;
  amount: number; // signed integer delta
  balanceAfter: number;
  gameId?: string;
  roundId?: string;
  note?: string;
}

export interface Round {
  id: string;
  ts: number;
  gameId: string;
  bet: number;
  payout: number;
  summary: string;
  detail?: Record<string, unknown>;
}

export interface OpenRound {
  id: string;
  gameId: string;
  bet: number;
  ts: number;
}

export interface GameStats {
  plays: number;
  wagered: number;
  returned: number;
  wins: number;
  biggestWin: number;
  bestMult: number;
}

export interface Notification {
  id: string;
  ts: number;
  title: string;
  body: string;
  read: boolean;
  kind: 'info' | 'achievement' | 'limit' | 'system';
}

export interface Announcement {
  id: string;
  ts: number;
  title: string;
  body: string;
  pinned: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  gameId: string;
  kind: 'score' | 'best-multiplier' | 'rounds';
  season?: string;
  startsAt: number;
  endsAt: number;
  reward: string;
  createdBy: string;
}

export interface AuditEntry {
  id: string;
  ts: number;
  actor: string;
  role: StaffRole;
  action: string;
  target?: string;
  reason?: string;
}

export type StaffRole = 'Owner' | 'Administrator' | 'Developer' | 'Moderator' | 'Support Staff' | 'Player';

export interface Ticket {
  id: string;
  ts: number;
  from: string;
  subject: string;
  body: string;
  status: 'open' | 'answered' | 'closed';
  reply?: string;
}

export interface Report {
  id: string;
  ts: number;
  reporter: string;
  target: string;
  reason: string;
  status: 'open' | 'actioned' | 'dismissed';
}

export interface ChatMessage {
  id: string;
  ts: number;
  from: string;
  text: string;
  system?: boolean;
}
