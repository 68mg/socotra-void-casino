/**
 * room-action — server-side random draws for multiplayer rooms.
 * Only the room host may request the next round's draw; each (room, round) is drawn once and stored,
 * so a host cannot re-roll. Rooms use practice credits only.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { secureRng } from '../_shared/logic/rng.ts';
import { newShoe } from '../_shared/logic/cards.ts';
import { RACES } from '../_shared/logic/instant.ts';
import { cors, json } from '../_shared/cors.ts';
import { allow } from '../_shared/ratelimit.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: auth } = await userClient.auth.getUser();
  if (!auth.user) return json({ error: 'not signed in' }, 401);
  if (!allow(`room:${auth.user.id}`, 30)) return json({ error: 'too many requests' }, 429);

  const { code, game, players } = await req.json().catch(() => ({}));
  if (typeof code !== 'string' || !/^[A-Z0-9]{6}$/.test(code)) return json({ error: 'bad code' }, 400);
  if (!['dice-duel', 'high-card', 'race-night'].includes(game)) return json({ error: 'bad game' }, 400);
  if (!Number.isInteger(players) || players < 2 || players > 8) return json({ error: 'bad players' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let { data: room } = await admin.from('multiplayer_rooms').select('*').eq('code', code).maybeSingle();
  if (!room) {
    const ins = await admin.from('multiplayer_rooms').insert({ code, name: `Room ${code}`, game, host_id: auth.user.id, status: 'playing' }).select().single();
    room = ins.data;
  }
  if (!room || room.host_id !== auth.user.id) return json({ error: 'only the host can draw' }, 403);

  let draw: Record<string, unknown>;
  if (game === 'dice-duel') draw = { dice: Array.from({ length: players }, () => [secureRng.int(6) + 1, secureRng.int(6) + 1]) };
  else if (game === 'high-card') draw = { cards: newShoe(secureRng, 1).slice(0, players) };
  else {
    const race = RACES.horse;
    const total = race.reduce((a, r) => a + r.weight, 0);
    let x = secureRng.int(total), w = 0;
    for (let i = 0; i < race.length; i++) { if (x < race[i].weight) { w = i; break; } x -= race[i].weight; }
    draw = { raceWinner: w };
  }
  const round = room.round + 1;
  const { error } = await admin.from('multiplayer_draws').insert({ room_id: room.id, round, draw });
  if (error) return json({ error: 'round already drawn' }, 409);
  await admin.from('multiplayer_rooms').update({ round }).eq('id', room.id);
  return json(draw);
});
