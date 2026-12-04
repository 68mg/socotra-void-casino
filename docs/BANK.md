# The Socotra Bank

How players deposit EarthMC Gold to play for real, and withdraw it back in-game.

## Ground rules

- **Everyone starts at 0 Gold.** No welcome bonus, no resets. Gold only comes from deposits (1 EarthMC Gold = 1 Gold).
  Practice mode is always free.
- **Never real money.** Gold is never sold for or bought with money. EarthMC rule 2.10 forbids selling in-game items
  for real money, so the site must never offer it, and accounts caught trading Gold for money should be closed.
- **No automation on the server.** The official EarthMC API is read-only: it shows each player's balance, not who paid
  whom, and it can't move Gold. EarthMC forbids alt accounts (rule 1.4) and automation clients or macros (rule 1.1).
  So the bank is the owner's **main** Minecraft account, deposits are confirmed by reading balances through the API,
  and withdrawals are paid by a person typing `/pay`.
- **Ask EarthMC staff first.** EarthMC's rules don't mention gambling, but the bank holds other players' Gold. Confirm
  with EarthMC staff that it's allowed before opening it, and close it if they ask. The Terms promise that remaining
  balances are then paid out.

## How a player uses it (Wallet page)

1. **Link** their Minecraft username. It must exist in the EarthMC API.
2. **Verify** it: the site asks for a random 2–19 Gold payment, `/pay <bank> <amount>`, from that account. When it
   arrives the account is verified and the amount is added to their balance. An account can be verified by only one
   casino account.
3. **Deposit**: they choose an amount; the site shows `/pay <bank> <amount + 1–99>`. The extra 1–99 Gold is a unique
   tag so the payment can be recognised, and it is credited too. They have 15 minutes to pay. The page checks every
   20 seconds and the Gold appears when it's matched.
4. **Withdraw**: the Gold leaves their balance immediately and joins the staff payout queue. They can cancel until a
   staff member starts the payout.

## How a deposit is confirmed

Every 8+ seconds (when anyone has a deposit open) the `bank` Edge Function reads the bank's and the depositors' live
balances and runs `reconcile()` from `src/games/logic/bank.ts`:

- A deposit can only count if **the depositor's own balance dropped** by at least its amount.
- The **bank's change since the last reconciled baseline must equal exactly** the total of the deposits confirmed
  together. Exactly one combination may match; if two combinations fit, nothing is credited automatically.
- The matched deposits are credited (amounts up to 10,000 Gold) or sent to **staff review** (larger amounts).
  Postgres re-checks the sum under a lock and only applies the result if nobody else reconciled first.
- A request that expires is sent to review if the player's balance shows they paid, otherwise it simply lapses.

Why this resists cheating: paying a friend makes your balance drop but doesn't change the bank, so it can't match;
Gold that reaches the bank is counted once; players can't choose amounts that collide with someone else's; and
unclear cases go to a person instead of being guessed.

## Running the bank (Administration → Socotra Bank)

Only Owners and Administrators see this tab (the role is read from the server's `staff_roles` table).

- **Payout queue**: press **Start payout** (the player can no longer cancel), send the `/pay` shown from the bank
  account in-game, then press **Mark paid**. Use **Reject & refund** with a reason if a withdrawal shouldn't be paid.
- **Deposits to check**: compare with the in-game message "<player> paid you <amount>" before **Approve**; otherwise
  **Reject** with a reason. Every action is written to the append-only audit log.
- **Reserve**: the live bank balance minus everything owed to players. It should never go negative; the house edge
  normally makes it grow. Keep at least the amount owed in the bank account.
- **Keep the bank account quiet while deposits are open.** Any other payment in or out of the bank account during a
  deposit window stops automatic matching (those deposits go to review). If matching stops, handle the reviews and
  press **Reset baseline** when no deposits are open.

## Setting it up

The bank needs the Supabase backend (static GitHub Pages can't hold real balances: anyone can edit browser storage).

1. Create a free Supabase project and follow [DEPLOYMENT.md](DEPLOYMENT.md) steps 5–7. The migration
   `20261204000000_socotra_bank.sql` creates the bank tables and starts every wallet at 0.
2. Set the secrets and deploy the function:
   ```bash
   supabase secrets set EARTHMC_API_KEY=<key> BANK_MC_NAME=<your main Minecraft name>
   supabase functions deploy bank
   ```
3. Make yourself Owner (SQL in DEPLOYMENT.md step 6).
4. Add the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` so the site connects, then push.
5. Test with a small deposit and withdrawal of your own before announcing it.

## Limits (src/games/logic/bank.ts)

| Setting | Value |
|---|---|
| Deposit | 10 – 100,000 Gold (+ 1–99 tag) |
| Auto-credit | up to 10,000 Gold; larger deposits are staff-checked |
| Payment window | 15 minutes |
| Daily deposit cap | 250,000 Gold per player |
| Withdrawal | 10 – 100,000 Gold, one open at a time |

## Not yet covered

- The 10 step-by-step games (Blackjack, Texas Hold'em, Three Card Poker, Video Poker, Higher or Lower, Gold Mines,
  TNT Mines, Diamond Tower, Block Drop, Elytra Crash) still run in the browser, so they are Practice-only until they
  get server-side versions. The other 30 games play with real Gold through the server wallet.
