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
