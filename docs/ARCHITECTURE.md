# Architecture

```
Browser (GitHub Pages, static)                         Optional Supabase backend
┌──────────────────────────────────────┐             ┌──────────────────────────────────────┐
│ React pages + 40 game screens        │             │ Auth (email/password)                │
│ useGame() ──► wallet.ts (local store) │   online    │ Edge Function play-round ──► RPC     │
│      │            localStorage       │ ──────────► │   settle_instant_round (atomic,      │
│      └► games/logic (pure TS) ◄──────┼── shared ───┤   idempotent, row-locked)            │
│ multiplayer.ts: BroadcastChannel     │   code      │ Edge Function room-action (draws)    │
│                 or Realtime channel  │ ──────────► │ Realtime channels room:<code>        │
│ earthmc.ts ─► api.earthmc.net (key)  │             │ Edge Function earthmc-proxy (secret) │
└──────────────────────────────────────┘             │ Postgres + RLS on every table        │
                                                     └──────────────────────────────────────┘
```

## Game engine
- `src/games/logic/` contains **all game math** as pure functions with no DOM access: secure RNG, cards and hand
  evaluation, slot models, every instant resolver, and ladder multipliers. `npm run sync:functions` copies it into the
  Edge Functions so the server runs the exact code the site publishes.
- **Instant games** (31 of 40) resolve in one call: `resolveInstant(gameId, rng, stake, params)`. The screen then
  animates the already-decided result and calls `finalize()`; leaving early finalizes automatically, so results are
  never lost or changed.
- **Stateful games** (blackjack, poker, video poker, higher-or-lower, mines, tower, block drop, crash) open a round with
  `start()`, may `raise()` the stake, and `finish()` it. Abandoned rounds auto-cash-out when the player has progress,
  otherwise they are forfeited. Online, these games currently run against the local browser wallet;
  moving them server-side means adding a state-machine function per game using the same logic files.

## Wallet
`src/services/store.ts` is a tiny synchronous external store; `wallet.ts` performs every balance change inside one
synchronous update, so two quick clicks can never spend the same Gold. Bets pass `canBet()` (age gate, maintenance,
disabled games, min/max, cool-off, session limit, daily loss limit, balance) and a rate limiter.

## Socotra Bank
Everyone starts at 0 Gold. Real Gold exists only in the server wallet (`player_wallets`), never in the browser.
Deposits/withdrawals go through the `bank` Edge Function and `SECURITY DEFINER` functions in
`supabase/migrations/20261204000000_socotra_bank.sql`; the matching rules are in `src/games/logic/bank.ts`.
Full design and operating guide: [BANK.md](BANK.md).

## Fairness rules enforced in code
- No `Math.random` for outcomes (only for cosmetic jitter).
- Slot rows above/below the payline are independent draws from the same distribution.
- Scratch cards draw the prize first (like printed cards) and fill the rest randomly with at most two of any non-winning symbol.
- Rank, cosmetics and history are never read by any resolver.
