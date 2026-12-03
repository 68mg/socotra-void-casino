/**
 * earthmc-proxy — read-only proxy to the official EarthMC API v4 that keeps the operator's API key
 * server-side (secret EARTHMC_API_KEY). Only whitelisted read endpoints are forwarded; responses are cached.
 */
import { cors, json } from '../_shared/cors.ts';
import { allow } from '../_shared/ratelimit.ts';

const BASE = 'https://api.earthmc.net/v4';
const ALLOWED = new Set(['/', '/online', '/players', '/towns', '/nations']);
const cache = new Map<string, { ts: number; body: string; status: number }>();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const ip = req.headers.get('x-forwarded-for') ?? 'anon';
  if (!allow(`emc:${ip}`, 30, 60_000)) return json({ error: 'too many requests' }, 429);
  const key = Deno.env.get('EARTHMC_API_KEY');
  if (!key) return json({ error: 'EARTHMC_API_KEY secret not set' }, 503);
  const { path, body } = await req.json().catch(() => ({}));
  if (typeof path !== 'string' || !ALLOWED.has(path)) return json({ error: 'endpoint not allowed' }, 400);
  if (body !== null && body !== undefined) {
    const q = (body as { query?: unknown }).query;
    if (!Array.isArray(q) || q.length > 20 || q.some((x) => typeof x !== 'string' || x.length > 40)) return json({ error: 'bad query' }, 400);
  }
  const ck = path + JSON.stringify(body ?? null);
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.ts < 60_000) return new Response(hit.body, { status: hit.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  const text = await res.text();
  cache.set(ck, { ts: Date.now(), body: text, status: res.status });
  return new Response(text, { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } });
});
