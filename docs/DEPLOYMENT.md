# Deployment guide

Socotra Void Casino deploys as a **static site on GitHub Pages**. It runs fully without a backend
(everything is saved in each player's browser). The Supabase backend is optional and adds accounts, server-authoritative play, cross-device leaderboards
and internet-wide multiplayer.

## 1. Create the GitHub repository
1. On GitHub, click **New repository**. Name it e.g. `socotra-void-casino` (or `<your-username>.github.io` to serve from the root).
2. Push this project:
   ```bash
   git init
   git add .
   git commit -m "Socotra Void Casino"
   git branch -M main
   git remote add origin https://github.com/<you>/socotra-void-casino.git
   git push -u origin main
   ```

## 2. Install dependencies
Node.js 20 or newer is required.
```bash
npm install
```

## 3. Run locally
```bash
npm run dev            # http://localhost:5173
```

## 4. Environment variables
Copy `.env.example` to `.env.local` (git-ignored). All `VITE_` variables end up in the browser bundle.

| Variable | Where | Purpose |
|---|---|---|
| `VITE_EARTHMC_API_KEY` | `.env.local` / repo **secret** | EarthMC API key for live server data |
| `VITE_SUPABASE_URL` | `.env.local` / repo **variable** | Supabase project URL (optional) |
| `VITE_SUPABASE_ANON_KEY` | `.env.local` / repo **variable** | Public anon key (optional, safe to expose) |
| `VITE_EARTHMC_API` | `.env.local` | Override the EarthMC API base (default `https://api.earthmc.net/v4`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secrets only | **Never** in the frontend |
| `EARTHMC_API_KEY` | Supabase secrets only | Your EarthMC API key for the proxy |
| `ALLOWED_ORIGIN` | Supabase secrets | e.g. `https://<you>.github.io` (CORS for Edge Functions) |

### EarthMC API key
The live EarthMC API v4 requires a bearer API key (create one in-game with `/api key create`).
- **GitHub Pages (default):** add it as the repository **secret** `VITE_EARTHMC_API_KEY`
  (*Settings → Secrets and variables → Actions → New repository secret*). The deploy workflow passes it to the build.
  It is never committed, but because the site is static the key **is readable in the published JavaScript**.
  Only use a read-only EarthMC key, and revoke and replace it in-game if it is ever abused.
  The site caches EarthMC responses in each browser and throttles look-ups so many visitors share the 180 requests/minute limit.
- **With the Supabase backend:** leave `VITE_EARTHMC_API_KEY` unset and store the key as the `EARTHMC_API_KEY` Supabase
  secret instead. The `earthmc-proxy` function then keeps the key fully server-side.

## 5. Create the optional backend (Supabase)
1. Create a free project at <https://supabase.com>.
2. Install the CLI: `npm i -g supabase` (or see Supabase docs), then `supabase login`.
3. Link: `supabase link --project-ref <project-ref>`.
4. Under *Authentication → Providers* keep Email enabled (users sign up with email + password, never Minecraft credentials).

## 6. Apply database migrations
```bash
supabase db push                         # applies supabase/migrations/*
psql "$DATABASE_URL" -f supabase/seed.sql # or paste seed.sql into the SQL editor
```
Then make yourself Owner (SQL editor):
```sql
insert into public.staff_roles (user_id, role)
select id, 'Owner' from auth.users where email = 'you@example.com';
```

## 7. Deploy the Edge Functions
```bash
npm run sync:functions                   # copies shared game logic into supabase/functions/_shared/logic
supabase secrets set EARTHMC_API_KEY=<key> BANK_MC_NAME=<your Minecraft name> ALLOWED_ORIGIN=https://<you>.github.io
supabase functions deploy play-round room-action earthmc-proxy bank
```
`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by Supabase.
Alternatively run the **“Deploy Supabase backend (optional)”** workflow after adding the `SUPABASE_PROJECT_REF`
variable and the `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_PASSWORD` secrets.

`BANK_MC_NAME` is the Minecraft account that receives deposits and sends withdrawals. It must be your **main**
account (EarthMC forbids alt accounts). Read [BANK.md](BANK.md) before opening the bank.

## 8. Configure GitHub Actions
1. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Repo → **Settings → Secrets and variables → Actions → Secrets**: add `VITE_EARTHMC_API_KEY`.
3. (Optional, for online mode) Repo → **Settings → Secrets and variables → Actions → Variables**:
   add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
The workflow `.github/workflows/deploy.yml` sets the correct `VITE_BASE` (`/<repo>/`) automatically.

## 9. Publish to GitHub Pages
Push to `main`. The workflow type-checks, runs unit + browser tests, builds and deploys.
Your site appears at `https://<you>.github.io/<repo>/`. Routing uses `#/` URLs so deep links always work on Pages.

## 10. Test the production deployment
- Open the site, confirm the 18+ gate, play a few games and check the Wallet ledger.
- Open two tabs on **Multiplayer**, create a room in one and join from the other.
- Visit **EarthMC Statistics** and confirm live data (requires the `VITE_EARTHMC_API_KEY` secret, see step 4).
- Online mode: sign up, play an instant game, then confirm in Supabase that `game_rounds`, `game_results` and
  `wallet_transactions` rows were written and that a direct `update player_wallets set balance=…` from the browser fails.
- Run `npm run test:e2e` against production: `PLAYWRIGHT_BASE_URL` can be set by editing `playwright.config.ts`.
