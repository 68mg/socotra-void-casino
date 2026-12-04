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
- **Without the backend** data is stored in the browser and every game is Practice-only (balances start at 0 and there
  is no way to add Gold), so editing browser storage gains nothing.
- **Socotra Bank.** Deposited Gold exists only in the server wallet. Deposits are credited only when the depositor's
  own EarthMC balance dropped by the amount AND the bank's balance changed by exactly the total of the deposits being
  confirmed (optimistic-locked, re-checked in SQL). Amounts carry a random tag so unrelated payments can't match.
  Large or ambiguous deposits go to staff review. Minecraft accounts are verified with a random payment before use.
  Withdrawals debit the wallet atomically before staff pay out in-game, can't be cancelled once a payout has started,
  and every staff approval, rejection and payout is audit-logged. Staff roles are read from the server, never the
  browser. See [docs/BANK.md](docs/BANK.md).

## Supported versions
The latest `main` branch.
