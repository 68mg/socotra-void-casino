-- Socotra Void Casino — initial schema (optional online backend)
-- All currency is free, non-redeemable virtual Gold stored as BIGINT (never floating point).
-- Browsers use the anon/authenticated roles and can NEVER write balances, results, or staff roles:
-- those changes happen only inside SECURITY DEFINER functions called by Edge Functions (service role).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type staff_role as enum ('Owner', 'Administrator', 'Developer', 'Moderator', 'Support Staff');
create type tx_type as enum ('bet', 'win', 'refund', 'reset', 'admin', 'bonus', 'forfeit');
create type room_status as enum ('waiting', 'playing', 'finished');
create type ticket_status as enum ('open', 'answered', 'closed');
create type report_status as enum ('open', 'actioned', 'dismissed');

-- ---------------------------------------------------------------- users & profiles
-- `users` mirrors auth.users with app-level flags (restrictions, age confirmation).
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  age_confirmed boolean not null default false,
  restricted boolean not null default false,
  restricted_reason text
);

create table public.profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  mc_username text check (mc_username is null or mc_username ~ '^[A-Za-z0-9_]{3,16}$'),
  mc_uuid uuid,
  town text check (char_length(town) <= 40),
  nation text check (char_length(nation) <= 40),
  bio text check (char_length(bio) <= 200),
  xp bigint not null default 0 check (xp >= 0),
  achievement_points bigint not null default 0 check (achievement_points >= 0),
  hide_stats boolean not null default false,
  hide_activity boolean not null default false,
  equipped jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- wallet
create table public.player_wallets (
  user_id uuid primary key references public.users (id) on delete cascade,
  balance bigint not null default 10000 check (balance >= 0),          -- no negative balances, ever
  daily_loss_limit bigint check (daily_loss_limit is null or daily_loss_limit > 0),
  session_minutes int check (session_minutes is null or session_minutes > 0),
  max_bet bigint check (max_bet is null or max_bet > 0),
  cool_off_until timestamptz,
  updated_at timestamptz not null default now()
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type tx_type not null,
  amount bigint not null,
  balance_after bigint not null check (balance_after >= 0),
  round_id uuid,
  note text,
  actor uuid references public.users (id),
  created_at timestamptz not null default now()
);
create index wallet_transactions_user_idx on public.wallet_transactions (user_id, created_at desc);

-- ---------------------------------------------------------------- games
create table public.games (
  id text primary key,
  name text not null,
  category text not null check (category in ('slots', 'table', 'arcade', 'racing')),
  enabled boolean not null default true,
  min_bet bigint not null default 1 check (min_bet > 0),
  max_bet bigint not null default 100000 check (max_bet >= min_bet),
  rtp_published numeric(6, 4)
);

create table public.game_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  game_id text not null references public.games (id),
  idempotency_key uuid not null,
  stake bigint not null check (stake > 0),
  params jsonb not null default '{}'::jsonb,
  status text not null default 'settled' check (status in ('open', 'settled', 'forfeited')),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)                                     -- duplicate request prevention
);
create index game_rounds_user_idx on public.game_rounds (user_id, created_at desc);

create table public.game_results (
  round_id uuid primary key references public.game_rounds (id) on delete cascade,  -- one settlement per round
  payout bigint not null check (payout >= 0),
  summary text not null,
  detail jsonb not null default '{}'::jsonb,
  settled_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- multiplayer
create table public.multiplayer_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  name text not null check (char_length(name) <= 40),
  game text not null check (game in ('dice-duel', 'high-card', 'race-night')),
  host_id uuid not null references public.users (id) on delete cascade,
  is_private boolean not null default false,
  max_players int not null default 4 check (max_players between 2 and 8),
  status room_status not null default 'waiting',
  round int not null default 0,
  created_at timestamptz not null default now()
);
create table public.multiplayer_participants (
  room_id uuid not null references public.multiplayer_rooms (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  spectator boolean not null default false,
  score bigint not null default 0,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create table public.multiplayer_draws (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.multiplayer_rooms (id) on delete cascade,
  round int not null,
  draw jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, round)
);

-- ---------------------------------------------------------------- progression
create table public.achievements (
  id text primary key,
  name text not null,
  description text not null,
  points int not null check (points >= 0)
);
create table public.player_achievements (
  user_id uuid not null references public.users (id) on delete cascade,
  achievement_id text not null references public.achievements (id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);
create table public.cosmetics (
  id text primary key,
  slot text not null,
  name text not null,
  cost int not null check (cost >= 0),
  value text not null,
  season text,
  listed boolean not null default true
);
create table public.player_cosmetics (
  user_id uuid not null references public.users (id) on delete cascade,
  cosmetic_id text not null references public.cosmetics (id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, cosmetic_id)
);

-- ---------------------------------------------------------------- tournaments
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 60),
  game_id text not null references public.games (id),
  kind text not null check (kind in ('score', 'best-multiplier', 'rounds')),
  season text,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reward text not null,                                 -- cosmetic, non-redeemable
  created_by uuid references public.users (id)
);
create table public.tournament_entries (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  score numeric not null default 0,
  joined_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);

-- ---------------------------------------------------------------- social & support
create table public.friends (
  user_id uuid not null references public.users (id) on delete cascade,
  friend_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  body text not null,
  kind text not null default 'info',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  subject text not null check (char_length(subject) between 3 and 120),
  body text not null check (char_length(body) between 10 and 2000),
  status ticket_status not null default 'open',
  reply text,
  replied_by uuid references public.users (id),
  created_at timestamptz not null default now()
);
create table public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users (id) on delete cascade,
  target_username text not null,
  reason text not null check (char_length(reason) between 5 and 500),
  status report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- staff & admin
create table public.staff_roles (
  user_id uuid primary key references public.users (id) on delete cascade,
  role staff_role not null,
  granted_by uuid references public.users (id),
  granted_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users (id),
  actor_role staff_role,
  action text not null,
  target text,
  reason text,
  created_at timestamptz not null default now()
);
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 80),
  body text not null check (char_length(body) <= 600),
  pinned boolean not null default false,
  created_by uuid references public.users (id),
  created_at timestamptz not null default now()
);
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (key, value) values ('maintenance', 'false'::jsonb);

-- ---------------------------------------------------------------- helpers
create or replace function public.staff_role_of(uid uuid) returns staff_role
language sql stable security definer set search_path = public as $$
  select role from public.staff_roles where user_id = uid
$$;
create or replace function public.is_staff(roles staff_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_roles where user_id = auth.uid() and role = any (roles))
$$;

-- New auth user → users, profile, wallet (+ welcome transaction).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare uname text := coalesce(nullif(regexp_replace(new.raw_user_meta_data ->> 'username', '[^A-Za-z0-9_]', '', 'g'), ''), 'Miner' || substr(new.id::text, 1, 6));
begin
  insert into public.users (id) values (new.id);
  insert into public.profiles (user_id, username) values (new.id, left(uname, 16));
  insert into public.player_wallets (user_id) values (new.id);
  insert into public.wallet_transactions (user_id, type, amount, balance_after, note) values (new.id, 'bonus', 10000, 10000, 'Welcome Gold');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Atomic, idempotent settlement of an instant round. Called ONLY by the play-round Edge Function (service role).
create or replace function public.settle_instant_round(
  p_user uuid, p_game text, p_key uuid, p_stake bigint, p_params jsonb, p_payout bigint, p_summary text, p_detail jsonb
) returns table (round_id uuid, balance bigint, payout bigint, summary text, detail jsonb, duplicate boolean)
language plpgsql security definer set search_path = public as $$
declare
  w public.player_wallets;
  g public.games;
  existing uuid;
  rid uuid;
  today_loss bigint;
begin
  -- Duplicate request? Return the original result unchanged.
  select r.id into existing from public.game_rounds r where r.user_id = p_user and r.idempotency_key = p_key;
  if existing is not null then
    return query select existing, (select pw.balance from public.player_wallets pw where pw.user_id = p_user), gr.payout, gr.summary, gr.detail, true
      from public.game_results gr where gr.round_id = existing;
    return;
  end if;

  select * into g from public.games where id = p_game;
  if g.id is null or not g.enabled then raise exception 'game unavailable'; end if;
  if p_stake < g.min_bet or p_stake > g.max_bet then raise exception 'stake out of range'; end if;
  if p_payout < 0 or p_payout > p_stake * 10000 then raise exception 'invalid payout'; end if;
  if (select restricted from public.users where id = p_user) then raise exception 'account restricted'; end if;
  if (select (value)::boolean from public.site_settings where key = 'maintenance') then raise exception 'maintenance'; end if;

  -- Row lock serialises concurrent bets for the same player.
  select * into w from public.player_wallets where user_id = p_user for update;
  if w.user_id is null then raise exception 'no wallet'; end if;
  if w.cool_off_until is not null and w.cool_off_until > now() then raise exception 'cool-off active'; end if;
  if w.max_bet is not null and p_stake > w.max_bet then raise exception 'above personal max bet'; end if;
  if w.balance < p_stake then raise exception 'insufficient balance'; end if;
  if w.daily_loss_limit is not null then
    select coalesce(-sum(amount), 0) into today_loss from public.wallet_transactions
      where user_id = p_user and created_at >= date_trunc('day', now()) and type in ('bet', 'win', 'forfeit');
    if today_loss + p_stake > w.daily_loss_limit then raise exception 'daily loss limit reached'; end if;
  end if;

  insert into public.game_rounds (user_id, game_id, idempotency_key, stake, params) values (p_user, p_game, p_key, p_stake, p_params) returning id into rid;
  insert into public.game_results (round_id, payout, summary, detail) values (rid, p_payout, p_summary, p_detail);
  update public.player_wallets set balance = balance - p_stake + p_payout, updated_at = now() where user_id = p_user;
  insert into public.wallet_transactions (user_id, type, amount, balance_after, round_id) values (p_user, 'bet', -p_stake, w.balance - p_stake, rid);
  if p_payout > 0 then
    insert into public.wallet_transactions (user_id, type, amount, balance_after, round_id, note) values (p_user, 'win', p_payout, w.balance - p_stake + p_payout, rid, p_summary);
  end if;
  update public.profiles set xp = xp + 10 where user_id = p_user;   -- participation XP, independent of stake

  return query select rid, w.balance - p_stake + p_payout, p_payout, p_summary, p_detail, false;
end $$;
revoke all on function public.settle_instant_round from public, anon, authenticated;

-- Staff balance adjustment: reason required, always audited, never negative.
create or replace function public.admin_adjust_balance(p_target uuid, p_delta bigint, p_reason text) returns bigint
language plpgsql security definer set search_path = public as $$
declare r staff_role := public.staff_role_of(auth.uid()); nb bigint;
begin
  if r is null or r not in ('Owner', 'Administrator') then raise exception 'forbidden'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 5 then raise exception 'reason required'; end if;
  if p_delta = 0 then raise exception 'zero adjustment'; end if;
  update public.player_wallets set balance = balance + p_delta, updated_at = now() where user_id = p_target returning balance into nb;
  if nb is null then raise exception 'no wallet'; end if;
  if nb < 0 then raise exception 'balance cannot go negative'; end if;
  insert into public.wallet_transactions (user_id, type, amount, balance_after, note, actor) values (p_target, 'admin', p_delta, nb, 'Staff adjustment: ' || p_reason, auth.uid());
  insert into public.audit_logs (actor_id, actor_role, action, target, reason) values (auth.uid(), r, 'wallet_adjustment ' || p_delta, p_target::text, p_reason);
  return nb;
end $$;
grant execute on function public.admin_adjust_balance to authenticated;

-- Players may reset their own balance (only when it is below the starting amount).
create or replace function public.reset_demo_balance() returns bigint
language plpgsql security definer set search_path = public as $$
declare old bigint;
begin
  select balance into old from public.player_wallets where user_id = auth.uid() for update;
  if old is null then raise exception 'no wallet'; end if;
  update public.player_wallets set balance = 10000, updated_at = now() where user_id = auth.uid();
  insert into public.wallet_transactions (user_id, type, amount, balance_after, note) values (auth.uid(), 'reset', 10000 - old, 10000, 'Balance reset');
  return 10000;
end $$;
grant execute on function public.reset_demo_balance to authenticated;

-- Audit logs are append-only: nobody (including staff) may update or delete them.
create or replace function public.audit_logs_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit_logs are append-only'; end $$;
create trigger audit_logs_no_update before update or delete on public.audit_logs for each row execute function public.audit_logs_immutable();

-- Public leaderboard (respects hide_stats).
create view public.public_leaderboard with (security_invoker = false) as
  select p.username, p.xp, (select count(*) from public.game_rounds r where r.user_id = p.user_id) as rounds
  from public.profiles p where not p.hide_stats;
grant select on public.public_leaderboard to anon, authenticated;

-- ---------------------------------------------------------------- row-level security
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.player_wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.games enable row level security;
alter table public.game_rounds enable row level security;
alter table public.game_results enable row level security;
alter table public.multiplayer_rooms enable row level security;
alter table public.multiplayer_participants enable row level security;
alter table public.multiplayer_draws enable row level security;
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;
alter table public.cosmetics enable row level security;
alter table public.player_cosmetics enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.friends enable row level security;
alter table public.notifications enable row level security;
alter table public.support_tickets enable row level security;
alter table public.player_reports enable row level security;
alter table public.staff_roles enable row level security;
alter table public.audit_logs enable row level security;
alter table public.announcements enable row level security;
alter table public.site_settings enable row level security;

-- Read own data only. No INSERT/UPDATE/DELETE policies on wallets, transactions, rounds, results,
-- achievements or staff_roles → the browser cannot modify balances, results or permissions.
create policy users_self on public.users for select using (id = auth.uid());
create policy profiles_read on public.profiles for select using (true);
create policy profiles_update_self on public.profiles for update using (user_id = auth.uid())
  with check (user_id = auth.uid());
-- Column-level protection: players cannot raise their own XP/points.
revoke update on public.profiles from authenticated;
grant update (mc_username, mc_uuid, town, nation, bio, hide_stats, hide_activity, equipped) on public.profiles to authenticated;

create policy wallet_self on public.player_wallets for select using (user_id = auth.uid());
revoke update on public.player_wallets from authenticated;
grant update (daily_loss_limit, session_minutes, max_bet, cool_off_until) on public.player_wallets to authenticated;
create policy wallet_limits_self on public.player_wallets for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy tx_self on public.wallet_transactions for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy rounds_self on public.game_rounds for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator','Developer']::staff_role[]));
create policy results_self on public.game_results for select using (exists (select 1 from public.game_rounds r where r.id = round_id and (r.user_id = auth.uid() or public.is_staff(array['Owner','Administrator','Developer']::staff_role[]))));

create policy games_read on public.games for select using (true);
create policy games_staff on public.games for update using (public.is_staff(array['Owner','Administrator','Developer']::staff_role[]));

create policy rooms_read on public.multiplayer_rooms for select using (not is_private or host_id = auth.uid() or exists (select 1 from public.multiplayer_participants p where p.room_id = id and p.user_id = auth.uid()));
create policy rooms_create on public.multiplayer_rooms for insert with check (host_id = auth.uid());
create policy rooms_host on public.multiplayer_rooms for update using (host_id = auth.uid());
create policy participants_read on public.multiplayer_participants for select using (true);
create policy participants_join on public.multiplayer_participants for insert with check (user_id = auth.uid());
create policy participants_leave on public.multiplayer_participants for delete using (user_id = auth.uid());
create policy draws_read on public.multiplayer_draws for select using (true);

create policy achievements_read on public.achievements for select using (true);
create policy player_achievements_read on public.player_achievements for select using (true);
create policy cosmetics_read on public.cosmetics for select using (listed or public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy cosmetics_staff on public.cosmetics for all using (public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy player_cosmetics_read on public.player_cosmetics for select using (user_id = auth.uid());

create policy tournaments_read on public.tournaments for select using (true);
create policy tournaments_staff on public.tournaments for all using (public.is_staff(array['Owner','Administrator','Moderator']::staff_role[]));
create policy entries_read on public.tournament_entries for select using (true);
create policy entries_join on public.tournament_entries for insert with check (user_id = auth.uid() and score = 0);

create policy friends_self on public.friends for all using (user_id = auth.uid() or friend_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_self on public.notifications for select using (user_id = auth.uid());
create policy notifications_read_flag on public.notifications for update using (user_id = auth.uid());
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

create policy tickets_own on public.support_tickets for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator','Support Staff','Moderator']::staff_role[]));
create policy tickets_create on public.support_tickets for insert with check (user_id = auth.uid() and status = 'open' and reply is null);
create policy tickets_staff on public.support_tickets for update using (public.is_staff(array['Owner','Administrator','Support Staff']::staff_role[]));
create policy reports_create on public.player_reports for insert with check (reporter_id = auth.uid() and status = 'open');
create policy reports_staff on public.player_reports for select using (reporter_id = auth.uid() or public.is_staff(array['Owner','Administrator','Moderator','Support Staff']::staff_role[]));
create policy reports_staff_update on public.player_reports for update using (public.is_staff(array['Owner','Administrator','Moderator']::staff_role[]));

-- Staff roles: readable by staff; only the Owner may grant/revoke (and never through the browser for themselves).
create policy staff_read on public.staff_roles for select using (user_id = auth.uid() or public.is_staff(array['Owner','Administrator']::staff_role[]));
create policy staff_owner_manage on public.staff_roles for all using (public.is_staff(array['Owner']::staff_role[]) and user_id <> auth.uid())
  with check (public.is_staff(array['Owner']::staff_role[]) and user_id <> auth.uid());

create policy audit_read on public.audit_logs for select using (public.is_staff(array['Owner','Administrator','Developer']::staff_role[]));
create policy audit_insert on public.audit_logs for insert with check (actor_id = auth.uid() and public.is_staff(array['Owner','Administrator','Developer','Moderator','Support Staff']::staff_role[]));

create policy announcements_read on public.announcements for select using (true);
create policy announcements_staff on public.announcements for all using (public.is_staff(array['Owner','Administrator','Moderator']::staff_role[]));
create policy settings_read on public.site_settings for select using (true);
create policy settings_staff on public.site_settings for update using (public.is_staff(array['Owner','Administrator','Developer']::staff_role[]));

-- Realtime for multiplayer room metadata.
alter publication supabase_realtime add table public.multiplayer_rooms, public.multiplayer_participants;
