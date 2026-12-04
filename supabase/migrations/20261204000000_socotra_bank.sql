-- =============================================================================================
-- Socotra Bank — EarthMC Gold deposits and withdrawals. Everyone starts with 0 Gold.
--
-- The matching rules live in src/games/logic/bank.ts (shared with the `bank` Edge Function).
-- Only the Edge Function (service role) opens deposits and records reconciliations, because it
-- needs the EarthMC API key. Players and staff act only through the narrow SECURITY DEFINER
-- functions below; no table here has an insert/update/delete policy.
-- =============================================================================================

alter type tx_type add value if not exists 'deposit';
alter type tx_type add value if not exists 'withdrawal';

-- ----------------------------------------------------------------------- no free Gold
alter table public.player_wallets alter column balance set default 0;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare uname text := coalesce(nullif(regexp_replace(new.raw_user_meta_data ->> 'username', '[^A-Za-z0-9_]', '', 'g'), ''), 'Miner' || substr(new.id::text, 1, 6));
begin
  insert into public.users (id) values (new.id);
  insert into public.profiles (user_id, username) values (new.id, left(uname, 16));
  insert into public.player_wallets (user_id, balance) values (new.id, 0);   -- no welcome bonus
  return new;
end $$;

-- Players can no longer give themselves Gold.
drop function if exists public.reset_demo_balance();

-- ----------------------------------------------------------------------- tables
create type bank_kind as enum ('verify', 'deposit', 'withdrawal');
create type bank_status as enum ('pending', 'credited', 'review', 'expired', 'cancelled', 'queued', 'sending', 'paid', 'rejected');

-- A casino account's Minecraft account. Verified by a small random payment from that account.
create table public.minecraft_links (
  user_id uuid primary key references public.users (id) on delete cascade,
  mc_uuid uuid not null,
  mc_name text not null check (mc_name ~ '^[A-Za-z0-9_]{3,16}$'),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
-- A Minecraft account can be verified by only one casino account.
create unique index minecraft_links_verified_uuid on public.minecraft_links (mc_uuid) where verified_at is not null;

create table public.bank_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind bank_kind not null,
  status bank_status not null,
  amount bigint not null check (amount > 0),
  mc_uuid uuid not null,
  mc_name text not null,
  player_before numeric,                 -- depositor's EarthMC balance when the request opened
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  handled_by uuid references public.users (id),
  note text
);
create index bank_transfers_user_idx on public.bank_transfers (user_id, created_at desc);
create index bank_transfers_open_idx on public.bank_transfers (status) where status in ('pending', 'review', 'queued', 'sending');
-- One open deposit and one open withdrawal per player.
create unique index bank_one_open_deposit on public.bank_transfers (user_id) where kind in ('verify', 'deposit') and status = 'pending';
create unique index bank_one_open_withdrawal on public.bank_transfers (user_id) where kind = 'withdrawal' and status in ('queued', 'sending');
-- Open deposit amounts are unique, so the exact-sum matching stays unambiguous.
create unique index bank_pending_amount_unique on public.bank_transfers (amount) where kind in ('verify', 'deposit') and status = 'pending';

-- The bank's reconciled balance ("ledger"): every deposit is matched against changes from this baseline.
create table public.bank_state (
  id int primary key default 1 check (id = 1),
  ledger numeric,
  version bigint not null default 0,
  last_check_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.bank_state (id) values (1) on conflict do nothing;

alter table public.minecraft_links enable row level security;
alter table public.bank_transfers enable row level security;
alter table public.bank_state enable row level security;
create policy links_read on public.minecraft_links for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy bank_read on public.bank_transfers for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy bank_state_read on public.bank_state for select using (public.is_staff(array['Owner','Administrator']::staff_role[]));
revoke insert, update, delete on public.minecraft_links, public.bank_transfers, public.bank_state from anon, authenticated;

-- ----------------------------------------------------------------------- internal helpers
create or replace function public.bank_credit_wallet(p_user uuid, p_amount bigint, p_type tx_type, p_note text, p_actor uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare nb bigint;
begin
  update public.player_wallets set balance = balance + p_amount, updated_at = now() where user_id = p_user returning balance into nb;
  if nb is null then raise exception 'no wallet'; end if;
  insert into public.wallet_transactions (user_id, type, amount, balance_after, note, actor) values (p_user, p_type, p_amount, nb, p_note, p_actor);
  return nb;
end $$;
revoke all on function public.bank_credit_wallet from public, anon, authenticated;

-- Credit one deposit exactly once (used by automatic matching and by staff approval).
create or replace function public.bank_confirm_deposit(p_id uuid, p_actor uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare t public.bank_transfers;
begin
  select * into t from public.bank_transfers where id = p_id for update;
  if t.id is null or t.kind = 'withdrawal' then raise exception 'not a deposit'; end if;
  if t.status not in ('pending', 'review', 'expired') then return; end if;   -- already settled: idempotent
  if t.kind = 'verify' and exists (select 1 from public.minecraft_links where mc_uuid = t.mc_uuid and verified_at is not null and user_id <> t.user_id) then
    update public.bank_transfers set status = 'review', note = 'This Minecraft account is already verified by another player' where id = p_id;
    return;
  end if;
  update public.bank_transfers set status = 'credited', completed_at = now(), handled_by = p_actor, note = coalesce(p_note, note) where id = p_id;
  perform public.bank_credit_wallet(t.user_id, t.amount, 'deposit', 'Deposit from EarthMC (' || t.mc_name || ')', p_actor);
  if t.kind = 'verify' then
    update public.minecraft_links set verified_at = now() where user_id = t.user_id and mc_uuid = t.mc_uuid and verified_at is null;
  end if;
end $$;
revoke all on function public.bank_confirm_deposit from public, anon, authenticated;

-- ----------------------------------------------------------------------- Edge Function only
-- Open a verification or deposit request. Called by the `bank` Edge Function after it has read the
-- player's and the bank's live balances from the EarthMC API.
create or replace function public.bank_open_deposit(
  p_user uuid, p_kind bank_kind, p_amount bigint, p_player_before numeric, p_bank_now numeric, p_minutes int, p_daily_cap bigint
) returns public.bank_transfers
language plpgsql security definer set search_path = public as $$
declare l public.minecraft_links; w public.player_wallets; t public.bank_transfers; today_total bigint;
begin
  perform pg_advisory_xact_lock(hashtext('socotra-bank'));
  if p_kind = 'withdrawal' or p_amount <= 0 then raise exception 'invalid request'; end if;
  select * into l from public.minecraft_links where user_id = p_user;
  if l.user_id is null then raise exception 'Link your Minecraft account first'; end if;
  if p_kind = 'deposit' and l.verified_at is null then raise exception 'Verify your Minecraft account first'; end if;
  if p_kind = 'verify' and l.verified_at is not null then raise exception 'Your Minecraft account is already verified'; end if;
  select * into w from public.player_wallets where user_id = p_user;
  if w.cool_off_until is not null and w.cool_off_until > now() then raise exception 'You are on a cool-off break, so deposits are paused'; end if;
  select coalesce(sum(amount), 0) into today_total from public.bank_transfers
    where user_id = p_user and kind <> 'withdrawal' and status in ('pending', 'credited', 'review') and created_at > now() - interval '1 day';
  if today_total + p_amount > p_daily_cap then raise exception 'Daily deposit limit reached'; end if;
  -- Nothing else is waiting to be matched: start a fresh baseline from the bank's live balance.
  if not exists (select 1 from public.bank_transfers where kind <> 'withdrawal' and status = 'pending') then
    update public.bank_state set ledger = p_bank_now, version = version + 1, updated_at = now() where id = 1;
  end if;
  insert into public.bank_transfers (user_id, kind, status, amount, mc_uuid, mc_name, player_before, expires_at)
  values (p_user, p_kind, 'pending', p_amount, l.mc_uuid, l.mc_name, p_player_before, now() + make_interval(mins => p_minutes))
  returning * into t;
  return t;
end $$;
revoke all on function public.bank_open_deposit from public, anon, authenticated;

-- Apply one reconciliation computed by the Edge Function (src/games/logic/bank.ts → reconcile()).
-- Optimistic concurrency: only applies if nobody else reconciled since `p_version` was read.
-- The matched deposits are re-checked here: their total must equal the bank's change exactly.
create or replace function public.bank_apply_reconciliation(
  p_version bigint, p_bank_now numeric, p_matched uuid[], p_auto_limit bigint, p_review uuid[], p_expire uuid[]
) returns bigint
language plpgsql security definer set search_path = public as $$
declare st public.bank_state; total numeric; n int; d record;
begin
  perform pg_advisory_xact_lock(hashtext('socotra-bank'));
  select * into st from public.bank_state where id = 1 for update;
  if st.version <> p_version then return -1; end if;
  p_matched := coalesce(p_matched, '{}'); p_review := coalesce(p_review, '{}'); p_expire := coalesce(p_expire, '{}');
  if cardinality(p_matched) > 0 then
    select coalesce(sum(amount), 0), count(*) into total, n from public.bank_transfers
      where id = any (p_matched) and status = 'pending' and kind <> 'withdrawal';
    if n <> cardinality(p_matched) or st.ledger is null or abs((p_bank_now - st.ledger) - total) > 0.001 then
      raise exception 'Reconciliation does not add up';
    end if;
    for d in select id, amount from public.bank_transfers where id = any (p_matched) order by created_at loop
      if d.amount <= p_auto_limit then
        perform public.bank_confirm_deposit(d.id, null, 'Matched automatically');
      else
        update public.bank_transfers set status = 'review', note = 'Large deposit: payment matched, waiting for staff to confirm' where id = d.id;
      end if;
    end loop;
  end if;
  update public.bank_transfers set status = 'review', note = 'Your balance dropped but the bank payment could not be matched automatically'
    where id = any (p_review) and status = 'pending';
  update public.bank_transfers set status = 'expired', completed_at = now() where id = any (p_expire) and status = 'pending';
  -- Move the baseline when the bank's change was fully explained, or when nothing is left to match.
  if cardinality(p_matched) > 0 or not exists (select 1 from public.bank_transfers where kind <> 'withdrawal' and status = 'pending') then
    update public.bank_state set ledger = p_bank_now where id = 1;
  end if;
  update public.bank_state set version = version + 1, last_check_at = now(), updated_at = now() where id = 1;
  return st.version + 1;
end $$;
revoke all on function public.bank_apply_reconciliation from public, anon, authenticated;

-- Hold Gold for a withdrawal. The amount leaves the player's balance immediately.
create or replace function public.bank_request_withdrawal(p_user uuid, p_amount bigint, p_min bigint, p_max bigint)
returns public.bank_transfers
language plpgsql security definer set search_path = public as $$
declare l public.minecraft_links; w public.player_wallets; t public.bank_transfers; nb bigint;
begin
  if p_amount < p_min or p_amount > p_max then raise exception 'Withdrawals must be between % and % Gold', p_min, p_max; end if;
  select * into l from public.minecraft_links where user_id = p_user;
  if l.verified_at is null then raise exception 'Verify your Minecraft account first'; end if;
  select * into w from public.player_wallets where user_id = p_user for update;
  if w.balance < p_amount then raise exception 'Not enough Gold'; end if;
  nb := w.balance - p_amount;
  update public.player_wallets set balance = nb, updated_at = now() where user_id = p_user;
  insert into public.wallet_transactions (user_id, type, amount, balance_after, note)
    values (p_user, 'withdrawal', -p_amount, nb, 'Withdrawal to EarthMC (' || l.mc_name || ')');
  insert into public.bank_transfers (user_id, kind, status, amount, mc_uuid, mc_name)
    values (p_user, 'withdrawal', 'queued', p_amount, l.mc_uuid, l.mc_name) returning * into t;
  return t;
end $$;
revoke all on function public.bank_request_withdrawal from public, anon, authenticated;

-- Staff reset of the baseline (after reviews are handled), audit-logged.
create or replace function public.bank_set_ledger(p_bank_now numeric, p_actor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('socotra-bank'));
  if exists (select 1 from public.bank_transfers where kind <> 'withdrawal' and status = 'pending') then
    raise exception 'Wait until no deposits are pending';
  end if;
  update public.bank_state set ledger = p_bank_now, version = version + 1, updated_at = now() where id = 1;
  insert into public.audit_logs (actor_id, actor_role, action, target, reason)
    values (p_actor, public.staff_role_of(p_actor), 'bank_rebaseline', p_bank_now::text, 'Bank baseline set to live balance');
end $$;
revoke all on function public.bank_set_ledger from public, anon, authenticated;

-- ----------------------------------------------------------------------- players
-- Cancel your own open request. Deposits: only before paying. Withdrawals: only until staff start the payout.
create or replace function public.bank_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.bank_transfers;
begin
  select * into t from public.bank_transfers where id = p_id and user_id = auth.uid() for update;
  if t.id is null then raise exception 'not found'; end if;
  if t.kind <> 'withdrawal' and t.status = 'pending' then
    update public.bank_transfers set status = 'cancelled', completed_at = now(), note = 'Cancelled by player' where id = p_id;
  elsif t.kind = 'withdrawal' and t.status = 'queued' then
    update public.bank_transfers set status = 'cancelled', completed_at = now(), note = 'Cancelled by player' where id = p_id;
    perform public.bank_credit_wallet(t.user_id, t.amount, 'refund', 'Withdrawal cancelled', null);
  else
    raise exception 'This request can no longer be cancelled';
  end if;
end $$;
grant execute on function public.bank_cancel to authenticated;

-- ----------------------------------------------------------------------- staff
-- Owner/Administrator actions. A reason is required for approvals and rejections; everything is audit-logged.
--   approve  – credit a deposit in review (or expired) after checking the in-game payment
--   reject   – reject a deposit, or reject a withdrawal and refund the held Gold
--   claim    – start paying a withdrawal (the player can no longer cancel it)
--   unclaim  – put a claimed withdrawal back in the queue
--   paid     – the in-game /pay was sent; also moves the bank baseline down by the amount
create or replace function public.staff_bank_action(p_id uuid, p_action text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare r staff_role := public.staff_role_of(auth.uid()); t public.bank_transfers;
begin
  if r is null or r not in ('Owner', 'Administrator') then raise exception 'Only Owners and Administrators can handle bank transfers'; end if;
  if p_action in ('approve', 'reject') and length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A reason is required'; end if;
  perform pg_advisory_xact_lock(hashtext('socotra-bank'));
  select * into t from public.bank_transfers where id = p_id for update;
  if t.id is null then raise exception 'not found'; end if;

  if p_action = 'approve' and t.kind <> 'withdrawal' and t.status in ('pending', 'review', 'expired') then
    perform public.bank_confirm_deposit(p_id, auth.uid(), 'Approved by staff: ' || p_reason);
  elsif p_action = 'reject' and t.kind <> 'withdrawal' and t.status in ('pending', 'review', 'expired') then
    update public.bank_transfers set status = 'rejected', completed_at = now(), handled_by = auth.uid(), note = 'Rejected: ' || p_reason where id = p_id;
  elsif p_action = 'reject' and t.kind = 'withdrawal' and t.status in ('queued', 'sending') then
    update public.bank_transfers set status = 'rejected', completed_at = now(), handled_by = auth.uid(), note = 'Rejected: ' || p_reason where id = p_id;
    perform public.bank_credit_wallet(t.user_id, t.amount, 'refund', 'Withdrawal rejected: ' || p_reason, auth.uid());
  elsif p_action = 'claim' and t.kind = 'withdrawal' and t.status = 'queued' then
    update public.bank_transfers set status = 'sending', handled_by = auth.uid() where id = p_id;
  elsif p_action = 'unclaim' and t.kind = 'withdrawal' and t.status = 'sending' then
    update public.bank_transfers set status = 'queued', handled_by = null where id = p_id;
  elsif p_action = 'paid' and t.kind = 'withdrawal' and t.status in ('queued', 'sending') then
    update public.bank_transfers set status = 'paid', completed_at = now(), handled_by = auth.uid(), note = nullif(trim(coalesce(p_reason, '')), '') where id = p_id;
    update public.bank_state set ledger = ledger - t.amount, version = version + 1, updated_at = now() where id = 1 and ledger is not null;
  else
    raise exception 'That action is not possible for this transfer (%, %)', t.kind, t.status;
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, target, reason)
    values (auth.uid(), r, 'bank_' || p_action || ' ' || t.kind || ' ' || t.amount || ' G', t.mc_name || ' / ' || t.id, coalesce(p_reason, ''));
end $$;
grant execute on function public.staff_bank_action to authenticated;

-- Totals for the staff reserve check: Gold owed to players vs. the bank's real balance.
create or replace function public.staff_bank_liabilities() returns table (player_gold bigint, held_withdrawals bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(array['Owner','Administrator']::staff_role[]) then raise exception 'staff only'; end if;
  return query select
    (select coalesce(sum(balance), 0)::bigint from public.player_wallets),
    (select coalesce(sum(amount), 0)::bigint from public.bank_transfers where kind = 'withdrawal' and status in ('queued', 'sending'));
end $$;
grant execute on function public.staff_bank_liabilities to authenticated;
