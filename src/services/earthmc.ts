/**
 * Read-only EarthMC integration using the official API v4 (https://earthmc.net/docs/api).
 * The live API requires an API key (`Authorization: Bearer <key>`).
 * - The site's key is injected at build time from the `VITE_EARTHMC_API_KEY` GitHub Actions secret
 *   (or `.env.local` for local development). It is never committed to the repository.
 *   Because this is a static site, the key is visible to anyone who inspects the page, so it must be a
 *   read-only EarthMC API key that can be revoked in-game at any time.
 * - Optional: when Supabase is configured and no site key is set, requests go through the
 *   `earthmc-proxy` Edge Function, which keeps the key server-side.
 * - No passwords, no account automation, read-only queries only.
 * - Shared-key friendly: responses are cached in the browser (memory + localStorage) and each visitor is
 *   throttled, so many visitors stay well under the 180 requests/minute limit.
 * - Gold shown here is the player's real EarthMC balance as reported by the API; it is never
 *   moved, wagered or mixed with the casino's virtual Gold.
 */
import { supabase } from './supabase';

const cache = new Map<string, { ts: number; data: unknown }>();

const BASE = (import.meta.env.VITE_EARTHMC_API as string | undefined) || 'https://api.earthmc.net/v4';
const SITE_KEY = ((import.meta.env.VITE_EARTHMC_API_KEY as string | undefined) ?? '').trim();
const STORE_PREFIX = 'socotra-emc:';

export class NoKeyError extends Error {
  constructor() {
    super('Live EarthMC data is not configured for this deployment.');
  }
}
export const hasEarthmcAccess = () => !!SITE_KEY || !!supabase;

/** Server stats and the online list change slowly; look-ups are cached a little longer. */
const ttlFor = (path: string) => (path === '/' || path === '/online' ? 120_000 : 300_000);
let windowStart = Date.now();
let count = 0;

function readStored(cacheKey: string, ttl: number): unknown | undefined {
  try {
    const raw = localStorage.getItem(STORE_PREFIX + cacheKey);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { ts: number; data: unknown };
    return Date.now() - v.ts < ttl ? v.data : undefined;
  } catch {
    return undefined;
  }
}
function writeStored(cacheKey: string, data: unknown) {
  try {
    const raw = JSON.stringify({ ts: Date.now(), data });
    if (raw.length < 400_000) localStorage.setItem(STORE_PREFIX + cacheKey, raw);
  } catch { /* storage full or blocked: memory cache still works */ }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const cacheKey = path + JSON.stringify(body ?? null);
  const ttl = ttlFor(path);
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < ttl) return hit.data as T;
  const stored = readStored(cacheKey, ttl);
  if (stored !== undefined) {
    cache.set(cacheKey, { ts: Date.now(), data: stored });
    return stored as T;
  }
  if (Date.now() - windowStart > 60_000) {
    windowStart = Date.now();
    count = 0;
  }
  if (++count > 30) throw new Error('Too many look-ups. Please wait a minute and try again.');
  let data: T;
  if (!SITE_KEY && supabase) {
    const { data: d, error } = await supabase.functions.invoke('earthmc-proxy', { body: { path, body: body ?? null } });
    if (error) throw new Error(`EarthMC proxy error: ${error.message}`);
    data = d as T;
  } else {
    if (!SITE_KEY) throw new NoKeyError();
    const headers: Record<string, string> = { Authorization: `Bearer ${SITE_KEY}` };
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
    if (res.status === 401 || res.status === 403) throw new Error('EarthMC rejected the site API key. The site owner needs to create a new key.');
    if (res.status === 429) throw new Error('EarthMC API is busy right now. Try again in a minute.');
    if (!res.ok) throw new Error(`EarthMC API error ${res.status}`);
    data = (await res.json()) as T;
  }
  cache.set(cacheKey, { ts: Date.now(), data });
  writeStored(cacheKey, data);
  return data;
}

export interface ServerInfo {
  version?: string;
  moonPhase?: string;
  status?: { hasStorm?: boolean; isThundering?: boolean };
  stats?: { maxPlayers?: number; numOnlinePlayers?: number; numResidents?: number; numTowns?: number; numNations?: number; numTownBlocks?: number; numNomads?: number };
  voteParty?: { target?: number; numRemaining?: number };
}
export interface Ref { name: string; uuid: string }
export interface EmcPlayer {
  name: string;
  uuid: string;
  title?: string | null;
  surname?: string | null;
  about?: string | null;
  town?: Ref | null;
  nation?: Ref | null;
  timestamps?: { registered?: number; joinedTownAt?: number; lastOnline?: number };
  status?: { isOnline?: boolean; isMayor?: boolean; isKing?: boolean; hasTown?: boolean; hasNation?: boolean };
  stats?: { balance?: number; numFriends?: number };
}
export interface EmcTown {
  name: string;
  uuid: string;
  board?: string;
  mayor?: Ref;
  nation?: Ref | null;
  stats?: { numTownBlocks?: number; numResidents?: number; balance?: number };
  timestamps?: { registered?: number };
}
export interface EmcNation {
  name: string;
  uuid: string;
  board?: string;
  king?: Ref;
  capital?: Ref;
  stats?: { numTowns?: number; numResidents?: number; numTownBlocks?: number; balance?: number };
}

export const getServer = () => call<ServerInfo>('/');
export const getOnline = () => call<{ count: number; players: Ref[] }>('/online');
export const getPlayers = (q: string[]) => call<EmcPlayer[]>('/players', { query: q.slice(0, 20) });
export const getTowns = (q: string[]) => call<EmcTown[]>('/towns', { query: q.slice(0, 20) });
export const getNations = (q: string[]) => call<EmcNation[]>('/nations', { query: q.slice(0, 20) });

/** Minecraft head render for a player UUID (public, third-party). Falls back to the local pixel avatar on error. */
export const headUrl = (uuid: string, size = 64) => `https://mc-heads.net/avatar/${encodeURIComponent(uuid)}/${size}`;
