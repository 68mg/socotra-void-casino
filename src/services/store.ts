/**
 * Application state, saved in the browser.
 * A tiny external store (no framework dependency) so wallet operations are synchronous and
 * atomic: two rapid clicks can never spend the same Gold twice.
 * Persisted to localStorage. In online mode the server is the source of truth for balances.
 */
import type {
  Announcement,
  AuditEntry,
  GameStats,
  Notification,
  OpenRound,
  Report,
  Round,
  StaffRole,
  Ticket,
  Tournament,
  Transaction,
} from '../types';
import type { CosmeticSlot } from './progression';

/** Everyone starts with 0 Gold. Gold only comes from EarthMC Gold deposited at the Socotra Bank. */
export const STARTING_BALANCE = 0;
export const STORAGE_KEY = 'socotra-void-casino:v1';

export interface Settings {
  sound: boolean;
  volume: number; // 0..1
  reducedMotion: 'system' | 'on' | 'off';
  particles: boolean;
  sidebarCollapsed: boolean;
  confirmLargeBets: boolean;
}

export interface Limits {
  dailyLossLimit: number | null;
  sessionMinutes: number | null;
  maxBet: number | null;
  realityCheckMinutes: number | null;
  coolOffUntil: number | null;
}

export interface Profile {
  username: string;
  createdAt: number;
  bio: string;
  mcName: string;
  mcUuid: string;
  town: string;
  nation: string;
  hideStats: boolean;
  hideActivity: boolean;
}

export interface AdminState {
  role: StaffRole;
  maintenance: boolean;
  disabledGames: string[];
  maxBetOverride: Record<string, number>;
  announcements: Announcement[];
  tournaments: Tournament[];
  shopDisabled: string[];
  audit: AuditEntry[];
  tickets: Ticket[];
  reports: Report[];
  errors: { ts: number; message: string }[];
  alerts: { ts: number; message: string }[];
  restricted: string[];
}

export interface AppState {
  version: 1;
  ageConfirmed: boolean;
  profile: Profile;
  balance: number;
  transactions: Transaction[];
  rounds: Round[];
  openRounds: Record<string, OpenRound>;
  stats: Record<string, GameStats>;
  daily: { date: string; wagered: number; returned: number };
  favorites: string[];
  recent: string[];
  achievements: Record<string, number>;
  flags: string[];
  points: number;
  xp: number;
  owned: string[];
  equipped: Partial<Record<CosmeticSlot, string>>;
  settings: Settings;
  limits: Limits;
  notifications: Notification[];
  friends: { name: string; since: number }[];
  blocked: string[];
  joinedTournaments: string[];
  admin: AdminState;
}

export const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;

export function defaultState(now = Date.now()): AppState {
  const n = new Uint16Array(1);
  globalThis.crypto.getRandomValues(n);
  return {
    version: 1,
    ageConfirmed: false,
    profile: {
      username: `Miner${(n[0] % 9000) + 1000}`,
      createdAt: now,
      bio: '',
      mcName: '',
      mcUuid: '',
      town: '',
      nation: '',
      hideStats: false,
      hideActivity: false,
    },
    balance: STARTING_BALANCE,
    transactions: [],
    rounds: [],
    openRounds: {},
    stats: {},
    daily: { date: today(now), wagered: 0, returned: 0 },
    favorites: [],
    recent: [],
    achievements: {},
    flags: [],
    points: 0,
    xp: 0,
    owned: [],
    equipped: {},
    settings: { sound: true, volume: 0.5, reducedMotion: 'system', particles: true, sidebarCollapsed: false, confirmLargeBets: true },
    limits: { dailyLossLimit: null, sessionMinutes: null, maxBet: null, realityCheckMinutes: 30, coolOffUntil: null },
    notifications: [
      {
        id: uid(),
        ts: now,
        title: 'Welcome to Socotra Void Casino!',
        body: 'Every game is free to play in Practice mode. To play for real, deposit EarthMC Gold at the Socotra Bank on the Wallet page.',
        read: false,
        kind: 'system',
      },
    ],
    friends: [],
    blocked: [],
    joinedTournaments: [],
    admin: {
      role: 'Player',
      maintenance: false,
      disabledGames: [],
      maxBetOverride: {},
      announcements: [
        {
          id: uid(),
          ts: now,
          title: 'The void is open!',
          body: 'All 40 games are live. Deposit EarthMC Gold at the Socotra Bank to play for real, and withdraw it back to your EarthMC account any time.',
          pinned: true,
        },
      ],
      tournaments: [],
      shopDisabled: [],
      audit: [],
      tickets: [],
      reports: [],
      errors: [],
      alerts: [],
      restricted: [],
    },
  };
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function memoryStorage(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

function load(kv: KV): AppState {
  try {
    const raw = kv.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = defaultState();
    const merged: AppState = {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...parsed.profile },
      settings: { ...base.settings, ...parsed.settings },
      limits: { ...base.limits, ...parsed.limits },
      admin: { ...base.admin, ...parsed.admin },
    };
    if (!Number.isSafeInteger(merged.balance) || merged.balance < 0) merged.balance = 0;
    return merged;
  } catch {
    return defaultState();
  }
}

export type Listener = () => void;
export interface Store {
  get(): AppState;
  set(updater: (s: AppState) => AppState): void;
  subscribe(l: Listener): () => void;
  sessionStart: number;
  lastBetAt: Record<string, number>;
  recentBets: number[];
}

export function createStore(kv: KV = memoryStorage()): Store {
  let state = load(kv);
  const listeners = new Set<Listener>();
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  const persist = () => {
    try {
      kv.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep running in memory */
    }
  };
  return {
    get: () => state,
    set(updater) {
      state = updater(state);
      listeners.forEach((l) => l());
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(persist, 50);
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    sessionStart: Date.now(),
    lastBetAt: {},
    recentBets: [],
  };
}

function browserKV(): KV | undefined {
  try {
    if (typeof localStorage === 'undefined') return undefined;
    const k = '__gr_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return undefined;
  }
}

export const store: Store = createStore(browserKV());
