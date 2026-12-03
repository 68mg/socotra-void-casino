# Security Policy

## Reporting a vulnerability
Please report security issues privately via GitHub’s “Report a vulnerability” (Security tab) rather than a public issue.
We aim to respond within 7 days.

## Security model
- **No secrets in the repository.** GitHub Pages only receives the public Supabase URL and anon key, plus the EarthMC
  API key from the `VITE_EARTHMC_API_KEY` Actions secret. That key is visible in the built site, so it must be a
  read-only EarthMC key that can be revoked in-game; for full secrecy use the `earthmc-proxy` Edge Function instead.
  The Supabase service-role key lives only in Supabase secrets.
- **Server-authoritative online play.** Balances, round results and staff roles can only change inside Postgres
  `SECURITY DEFINER` functions called by Edge Functions. Row-level security is enabled on every table; players have no
  INSERT/UPDATE/DELETE path to wallets, transactions, rounds, results, achievements or staff roles.
- **Integrity.** Integer-only amounts, `CHECK (balance >= 0)`, row locks for concurrent bets, one result per round,
  `UNIQUE (user_id, idempotency_key)` for duplicate requests.
- **Fairness.** Outcomes use `crypto.getRandomValues` with rejection sampling. There is no code path that lets staff
  change an individual outcome. Odds and RTP are published per game and covered by tests.
- **Abuse controls.** Per-user rate limits (client and Edge Functions), input validation on every game parameter,
  chat moderation, player blocking/reporting, account restrictions, append-only audit log.
- **Without the backend** data is stored in the browser; it is a practice environment and is not tamper-proof by design
  (players can only “cheat” themselves out of free, valueless Gold).

## Supported versions
The latest `main` branch.
