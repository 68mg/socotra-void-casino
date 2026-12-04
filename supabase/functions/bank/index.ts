/**
 * bank — the Socotra Bank: EarthMC Gold deposits and withdrawals.
 *
 * Secrets (supabase secrets set ...):
 *   EARTHMC_API_KEY  – read-only EarthMC API key (never sent to the browser from here)
 *   BANK_MC_NAME     – the Minecraft account that receives deposits and pays withdrawals
 *                      (must be the owner's main account: EarthMC forbids alt accounts)
 *
 * Actions (POST { action, ... }, signed-in players only):
 *   status                 – your link, recent transfers, bank name and limits
 *   link { mcName }        – connect your Minecraft account (must exist on EarthMC)
 *   verify                 – open a small random payment that proves you own that account
 *   deposit { amount }     – open a deposit request (a unique 1–99 Gold tag is added and credited)
 *   withdraw { amount }    – hold Gold for staff to pay out in-game
 *   check                  – match open deposits against live EarthMC balances
 *   staff-overview         – Owner/Administrator: queue, bank balance and reserves
 *   staff-rebaseline       – Owner/Administrator: reset the matching baseline to the live bank balance
 *
 * Matching rules: ../_shared/logic/bank.ts (the same file the website uses, synced by `npm run sync:functions`).
 */
import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { BANK_LIMITS, MC_USERNAME, isWholeAmount, depositAmount, verifyAmount, reconcile, OpenDeposit } from '../_shared/logic/bank.ts';
import { secureRng } from '../_shared/logic/rng.ts';
import { cors, json } from '../_shared/cors.ts';
import { allow } from '../_shared/ratelimit.ts';

const EMC = Deno.env.get('EARTHMC_API') ?? 'https://api.earthmc.net/v4';
const EMC_KEY = Deno.env.get('EARTHMC_API_KEY') ?? '';
const BANK_NAME = (Deno.env.get('BANK_MC_NAME') ?? '').trim();
const CHECK_EVERY_MS = 8_000;

class UserError extends Error {}

interface EmcPlayer { name: string; uuid: string; stats?: { balance?: number } }

/** Look up players (names or UUIDs) in batches of 20. */
async function emcPlayers(ids: string[]): Promise<EmcPlayer[]> {
  if (!EMC_KEY) throw new UserError('The bank is not configured yet (missing EarthMC API key).');
  const out: EmcPlayer[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    const res = await fetch(`${EMC}/players`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${EMC_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: ids.slice(i, i + 20) }),
    });
    if (res.status === 429) throw new UserError('EarthMC is busy right now. Try again in a minute.');
    if (!res.ok) throw new UserError(`EarthMC API error ${res.status}. Try again shortly.`);
    out.push(...((await res.json()) as EmcPlayer[]).filter(Boolean));
  }
  return out;
}
const balanceOf = (p?: EmcPlayer) => (typeof p?.stats?.balance === 'number' ? p.stats.balance : null);
const findPlayer = (list: EmcPlayer[], id: string) => list.find((p) => p.uuid === id || p.name.toLowerCase() === id.toLowerCase());

async function snapshot(mcUuid: string) {
  if (!BANK_NAME) throw new UserError('The bank is not configured yet (missing bank account).');
  const list = await emcPlayers([BANK_NAME, mcUuid]);
  const bank = balanceOf(findPlayer(list, BANK_NAME));
  const player = balanceOf(findPlayer(list, mcUuid));
  if (bank === null) throw new UserError('Could not read the bank balance from EarthMC. Try again shortly.');
  if (player === null) throw new UserError('Could not read your EarthMC balance. Make sure your profile is visible in the EarthMC API.');
  return { bank, player };
}

async function openAmounts(admin: SupabaseClient): Promise<number[]> {
  const { data } = await admin.from('bank_transfers').select('amount').neq('kind', 'withdrawal').eq('status', 'pending');
  return (data ?? []).map((r) => Number(r.amount));
}

/** Match all open deposits against the live balances. Safe to call often; throttled globally. */
async function reconcileAll(admin: SupabaseClient) {
  const { data: st } = await admin.from('bank_state').select('*').eq('id', 1).single();
  if (!st) return;
  if (st.last_check_at && Date.now() - Date.parse(st.last_check_at) < CHECK_EVERY_MS) return;
  const { data: open } = await admin
    .from('bank_transfers')
    .select('id,amount,mc_uuid,player_before,created_at,expires_at')
    .neq('kind', 'withdrawal')
    .eq('status', 'pending')
    .order('created_at')
    .limit(40);
  if (!open?.length) return;
  const list = await emcPlayers([BANK_NAME, ...new Set(open.map((d) => d.mc_uuid as string))]);
  const bank = balanceOf(findPlayer(list, BANK_NAME));
  if (bank === null) return;
  const deposits: OpenDeposit[] = open.map((d) => ({
    id: d.id,
    amount: Number(d.amount),
    playerBefore: Number(d.player_before),
    playerNow: balanceOf(findPlayer(list, d.mc_uuid)),
    createdAt: Date.parse(d.created_at),
    expiresAt: Date.parse(d.expires_at),
  }));
  const r = reconcile(st.ledger === null ? null : bank - Number(st.ledger), deposits, Date.now());
  const matched = new Set(r.matched);
  await admin.rpc('bank_apply_reconciliation', {
    p_version: st.version,
    p_bank_now: bank,
    p_matched: r.matched,
    p_auto_limit: BANK_LIMITS.autoCreditMax,
    p_review: r.review.filter((id) => !matched.has(id)),
    p_expire: r.expire,
  });
}

async function status(admin: SupabaseClient, userId: string) {
  const [{ data: link }, { data: transfers }, { data: wallet }] = await Promise.all([
    admin.from('minecraft_links').select('mc_name,mc_uuid,verified_at').eq('user_id', userId).maybeSingle(),
    admin.from('bank_transfers').select('id,kind,status,amount,mc_name,created_at,expires_at,completed_at,note').eq('user_id', userId).order('created_at', { ascending: false }).limit(25),
    admin.from('player_wallets').select('balance').eq('user_id', userId).maybeSingle(),
  ]);
  return { bankName: BANK_NAME || null, link, transfers: transfers ?? [], balance: wallet?.balance ?? 0, limits: BANK_LIMITS };
}

async function isBankStaff(admin: SupabaseClient, userId: string) {
  const { data } = await admin.from('staff_roles').select('role').eq('user_id', userId).in('role', ['Owner', 'Administrator']);
  return !!data?.length;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: auth } = await userClient.auth.getUser();
  if (!auth.user) return json({ error: 'Please log in first.' }, 401);
  const userId = auth.user.id;
  if (!allow(`bank:${userId}`, 20, 10_000)) return json({ error: 'Too many requests. Slow down a little.' }, 429);
  const admin = createClient(url, service);

  let body: { action?: unknown; mcName?: unknown; amount?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'invalid json' }, 400); }

  try {
    switch (body.action) {
      case 'status':
        // Any visit to the Wallet page also advances matching (throttled), so a deposit is
        // processed even if the player closed the page after paying.
        await reconcileAll(admin).catch((e) => console.error('reconcile', e));
        return json(await status(admin, userId));

      case 'link': {
        const name = typeof body.mcName === 'string' ? body.mcName.trim() : '';
        if (!MC_USERNAME.test(name)) throw new UserError('Minecraft usernames are 3–16 letters, numbers or underscores.');
        const { data: existing } = await admin.from('minecraft_links').select('verified_at').eq('user_id', userId).maybeSingle();
        if (existing?.verified_at) throw new UserError('Your account is already verified. Contact support to change it.');
        const p = findPlayer(await emcPlayers([name]), name);
        if (!p) throw new UserError(`${name} was not found on EarthMC (or hides their profile from the API).`);
        const { data: taken } = await admin.from('minecraft_links').select('user_id').eq('mc_uuid', p.uuid).not('verified_at', 'is', null).maybeSingle();
        if (taken && taken.user_id !== userId) throw new UserError('That Minecraft account is already linked to another player.');
        await admin.from('bank_transfers').update({ status: 'cancelled', completed_at: new Date().toISOString(), note: 'Account link changed' }).eq('user_id', userId).eq('kind', 'verify').eq('status', 'pending');
        const { error } = await admin.from('minecraft_links').upsert({ user_id: userId, mc_uuid: p.uuid, mc_name: p.name, verified_at: null });
        if (error) throw new Error(error.message);
        await admin.from('profiles').update({ mc_username: p.name, mc_uuid: p.uuid }).eq('user_id', userId);
        return json(await status(admin, userId));
      }

      case 'verify':
      case 'deposit': {
        const { data: link } = await admin.from('minecraft_links').select('mc_uuid,verified_at').eq('user_id', userId).maybeSingle();
        if (!link) throw new UserError('Link your Minecraft account first.');
        let wanted = 0;
        if (body.action === 'deposit') {
          if (!isWholeAmount(body.amount, BANK_LIMITS.minDeposit, BANK_LIMITS.maxDeposit))
            throw new UserError(`Deposits must be a whole number from ${BANK_LIMITS.minDeposit} to ${BANK_LIMITS.maxDeposit.toLocaleString()} Gold.`);
          wanted = body.amount;
        }
        const snap = await snapshot(link.mc_uuid);
        // Retry if another request grabbed the same amount at the same moment.
        for (let attempt = 0; attempt < 3; attempt++) {
          const open = await openAmounts(admin);
          const amount = body.action === 'verify' ? verifyAmount(open, () => secureRng.float()) : depositAmount(wanted, open, () => secureRng.float());
          const { error } = await admin.rpc('bank_open_deposit', {
            p_user: userId,
            p_kind: body.action,
            p_amount: amount,
            p_player_before: snap.player,
            p_bank_now: snap.bank,
            p_minutes: BANK_LIMITS.depositWindowMinutes,
            p_daily_cap: BANK_LIMITS.dailyDepositCap,
          });
          if (!error) return json(await status(admin, userId));
          if (error.message.includes('bank_one_open_deposit')) throw new UserError('You already have an open deposit. Finish or cancel it first.');
          if (!error.message.includes('bank_pending_amount_unique')) throw new UserError(error.message);
        }
        throw new UserError('The bank is busy right now. Try again in a moment.');
      }

      case 'withdraw': {
        if (!isWholeAmount(body.amount, BANK_LIMITS.minWithdrawal, BANK_LIMITS.maxWithdrawal))
          throw new UserError(`Withdrawals must be a whole number from ${BANK_LIMITS.minWithdrawal} to ${BANK_LIMITS.maxWithdrawal.toLocaleString()} Gold.`);
        const { error } = await admin.rpc('bank_request_withdrawal', {
          p_user: userId,
          p_amount: body.amount,
          p_min: BANK_LIMITS.minWithdrawal,
          p_max: BANK_LIMITS.maxWithdrawal,
        });
        if (error) throw new UserError(error.message.includes('bank_one_open_withdrawal') ? 'You already have a withdrawal waiting to be paid.' : error.message);
        return json(await status(admin, userId));
      }

      case 'check':
        await reconcileAll(admin);
        return json(await status(admin, userId));

      case 'staff-overview': {
        if (!(await isBankStaff(admin, userId))) return json({ error: 'staff only' }, 403);
        await reconcileAll(admin);
        const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
        const [{ data: open }, { data: st }, { data: totals }, list] = await Promise.all([
          admin.from('bank_transfers').select('id,user_id,kind,status,amount,mc_name,mc_uuid,created_at,expires_at,completed_at,note')
            .or(`status.in.(pending,review,queued,sending),and(status.eq.expired,created_at.gte.${since})`).order('created_at').limit(200),
          admin.from('bank_state').select('ledger,last_check_at').eq('id', 1).single(),
          userClient.rpc('staff_bank_liabilities'), // runs as the staff member, so the role check applies
          BANK_NAME ? emcPlayers([BANK_NAME]).catch(() => [] as EmcPlayer[]) : Promise.resolve([] as EmcPlayer[]),
        ]);
        const t = Array.isArray(totals) ? totals[0] : totals;
        return json({
          bankName: BANK_NAME || null,
          bankBalance: balanceOf(findPlayer(list, BANK_NAME)),
          ledger: st?.ledger ?? null,
          lastCheck: st?.last_check_at ?? null,
          playerGold: Number(t?.player_gold ?? 0),
          held: Number(t?.held_withdrawals ?? 0),
          transfers: open ?? [],
        });
      }

      case 'staff-rebaseline': {
        if (!(await isBankStaff(admin, userId))) return json({ error: 'staff only' }, 403);
        const bank = balanceOf(findPlayer(await emcPlayers([BANK_NAME]), BANK_NAME));
        if (bank === null) throw new UserError('Could not read the bank balance.');
        const { error } = await admin.rpc('bank_set_ledger', { p_bank_now: bank, p_actor: userId });
        if (error) throw new UserError(error.message);
        return json({ ok: true, ledger: bank });
      }

      default:
        return json({ error: 'unknown action' }, 400);
    }
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});
