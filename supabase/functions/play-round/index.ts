/**
 * play-round — server-authoritative instant game rounds.
 * 1. Authenticates the caller from their JWT (never trusts a user id from the body).
 * 2. Validates input and rate-limits.
 * 3. Resolves the outcome with the SAME pure game logic the site publishes (copied to ../_shared/logic
 *    by `npm run sync:functions`), using crypto.getRandomValues.
 * 4. Settles atomically and idempotently in Postgres (settle_instant_round), which enforces balance,
 *    limits, maintenance mode and duplicate-request protection.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { resolveInstant, GameInputError } from '../_shared/logic/instant.ts';
import { secureRng } from '../_shared/logic/rng.ts';
import { cors, json } from '../_shared/cors.ts';
import { allow } from '../_shared/ratelimit.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; // server secret, never shipped to the browser

  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: auth } = await userClient.auth.getUser();
  if (!auth.user) return json({ error: 'not signed in' }, 401);
  if (!allow(auth.user.id)) return json({ error: 'too many requests' }, 429);

  let body: { gameId?: unknown; stake?: unknown; params?: unknown; idempotencyKey?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }
  const { gameId, stake, params, idempotencyKey } = body;
  if (typeof gameId !== 'string' || !/^[a-z0-9-]{2,40}$/.test(gameId)) return json({ error: 'invalid game' }, 400);
  if (typeof stake !== 'number' || !Number.isSafeInteger(stake) || stake <= 0) return json({ error: 'invalid stake' }, 400);
  if (typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey)) return json({ error: 'invalid idempotency key' }, 400);
  if (params !== undefined && (typeof params !== 'object' || params === null || JSON.stringify(params).length > 4000)) return json({ error: 'invalid params' }, 400);

  let resolved;
  try {
    resolved = resolveInstant(gameId, secureRng, stake, (params ?? {}) as Record<string, unknown>);
  } catch (e) {
    return json({ error: e instanceof GameInputError ? e.message : 'unknown game' }, 400);
  }

  const admin = createClient(url, service);
  const { data, error } = await admin.rpc('settle_instant_round', {
    p_user: auth.user.id,
    p_game: gameId,
    p_key: idempotencyKey,
    p_stake: stake,
    p_params: params ?? {},
    p_payout: resolved.payout,
    p_summary: resolved.summary,
    p_detail: resolved.detail,
  });
  if (error) return json({ error: error.message }, 400);
  const row = Array.isArray(data) ? data[0] : data;
  return json({ roundId: row.round_id, payout: row.payout, balance: row.balance, summary: row.summary, detail: row.detail, duplicate: row.duplicate });
});
