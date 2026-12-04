/**
 * Static checks on the database migration: every table has RLS enabled, and players have no
 * write path to balances, results, achievements or staff roles. (Run live policy tests with
 * `supabase test db` against a local stack — see docs/DEPLOYMENT.md.)
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/20261201000000_init.sql', 'utf8');
const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]);

describe('database access policies', () => {
  it('creates all required tables', () => {
    for (const t of ['users', 'profiles', 'player_wallets', 'wallet_transactions', 'games', 'game_rounds', 'game_results', 'multiplayer_rooms', 'multiplayer_participants', 'achievements', 'player_achievements', 'cosmetics', 'player_cosmetics', 'tournaments', 'tournament_entries', 'friends', 'notifications', 'support_tickets', 'player_reports', 'staff_roles', 'audit_logs', 'announcements', 'site_settings'])
      expect(tables, t).toContain(t);
  });
  it('enables RLS on every table', () => {
    for (const t of tables) expect(sql, t).toContain(`alter table public.${t} enable row level security`);
  });
  it('players cannot write balances, rounds, results or achievements', () => {
    for (const t of ['wallet_transactions', 'game_rounds', 'game_results', 'player_achievements']) {
      expect(sql).not.toMatch(new RegExp(`on public\\.${t} for (insert|update|delete|all)`));
    }
    expect(sql).toContain('revoke update on public.player_wallets from authenticated');
    expect(sql).not.toMatch(/grant update \([^)]*balance[^)]*\) on public\.player_wallets/);
  });
  it('balances cannot go negative and rounds settle once', () => {
    expect(sql).toMatch(/balance bigint not null default 10000 check \(balance >= 0\)/);
    expect(sql).toMatch(/round_id uuid primary key references public\.game_rounds/);
    expect(sql).toContain('unique (user_id, idempotency_key)');
  });
  it('staff cannot grant themselves roles and audit logs are append-only', () => {
    expect(sql).toContain('user_id <> auth.uid()');
    expect(sql).toContain('audit_logs are append-only');
    expect(sql).toContain('revoke all on function public.settle_instant_round from public, anon, authenticated');
  });
});

describe('Socotra Bank migration', () => {
  const bank = readFileSync('supabase/migrations/20261204000000_socotra_bank.sql', 'utf8');
  it('everyone starts at 0 Gold with no free top-ups', () => {
    expect(bank).toContain('alter table public.player_wallets alter column balance set default 0');
    expect(bank).toContain('drop function if exists public.reset_demo_balance()');
    expect(bank).not.toMatch(/'bonus',\s*10000/);
  });
  it('players and staff have no direct write access to bank tables', () => {
    for (const t of ['minecraft_links', 'bank_transfers', 'bank_state']) {
      expect(bank).toContain(`alter table public.${t} enable row level security`);
      expect(bank).not.toMatch(new RegExp(`on public\.${t} for (insert|update|delete|all)`));
    }
    expect(bank).toContain('revoke insert, update, delete on public.minecraft_links, public.bank_transfers, public.bank_state from anon, authenticated');
  });
  it('only the Edge Function can open deposits, reconcile, hold withdrawals or move the baseline', () => {
    for (const f of ['bank_credit_wallet', 'bank_confirm_deposit', 'bank_open_deposit', 'bank_apply_reconciliation', 'bank_request_withdrawal', 'bank_set_ledger']) {
      expect(bank).toContain(`revoke all on function public.${f} from public, anon, authenticated`);
      expect(bank).not.toContain(`grant execute on function public.${f} `);
    }
  });
  it('reconciliation is locked, versioned and re-checks the exact sum', () => {
    expect(bank).toContain("pg_advisory_xact_lock(hashtext('socotra-bank'))");
    expect(bank).toContain('if st.version <> p_version then return -1; end if;');
    expect(bank).toContain("raise exception 'Reconciliation does not add up'");
  });
  it('staff actions are role-checked, need reasons and are audit-logged', () => {
    expect(bank).toContain("r not in ('Owner', 'Administrator')");
    expect(bank).toContain("if p_action in ('approve', 'reject') and length(trim(coalesce(p_reason, ''))) < 3");
    expect(bank).toMatch(/insert into public\.audit_logs[\s\S]*'bank_' \|\| p_action/);
  });
  it('one open deposit/withdrawal per player, unique open amounts, one verified owner per Minecraft account', () => {
    expect(bank).toContain('create unique index bank_one_open_deposit');
    expect(bank).toContain('create unique index bank_one_open_withdrawal');
    expect(bank).toContain('create unique index bank_pending_amount_unique');
    expect(bank).toContain('create unique index minecraft_links_verified_uuid');
  });
  it('players can only cancel withdrawals before a payout starts, with a refund', () => {
    expect(bank).toMatch(/t\.kind = 'withdrawal' and t\.status = 'queued' then[\s\S]*'refund', 'Withdrawal cancelled'/);
  });
});
