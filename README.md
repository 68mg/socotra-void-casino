![Socotra Void Casino](public/images/og-image.png)

# Socotra Void Casino

**An unofficial, free-to-play, void-themed Minecraft-inspired social casino for the EarthMC community.**

> ⚠️ Socotra Void Casino is a fan project. It is **not** affiliated with EarthMC, Mojang Studios or Microsoft.
> Everyone starts with **0 Gold**. Gold only comes from EarthMC in-game Gold deposited at the **Socotra Bank**, and can
> be withdrawn back in-game. It is **never** bought or sold for real money. Every game has a house edge. 18+.
> Practice mode is always free.

## Features

- **40 playable games**, each with its own screen, cover art, rules, published odds/RTP, sound, practice mode and history
  - 8 slots · 8 table & card games · 14 arcade originals · 10 racing & arcade extras
- **Void theme**: End-dimension palette, original pixel art (void eye, End crystals, shulkers, chorus fruit, obsidian),
  generated cover art for every game, a starfield UI and a link-preview card for Discord
- **Fair by design**: Web Crypto secure RNG, no rigged outcomes, no engineered near-misses, identical odds for everyone,
  an in-browser “Run simulation” button to verify each instant game’s RTP
- **Socotra Bank** (needs the Supabase backend): deposit EarthMC Gold with an in-game `/pay`, confirmed automatically
  through the official read-only EarthMC API; withdrawals held instantly and paid in-game by staff from a payout queue.
  See [docs/BANK.md](docs/BANK.md)
- **Gold wallet**: starts at 0, integer-only, atomic and idempotent; transaction ledger, game history, statistics
- **Responsible play**: daily loss limits, max bet, session time limits, reality checks, cool-off breaks, 18+ gate
- **Progression**: 10 ranks (Coal → Ender Legend) earned by participation, never by wagering; 21 achievements
- **Cosmetic shop** paid with achievement points (cosmetics never affect odds); seasonal events
- **Multiplayer rooms**: public/private rooms, invite codes, spectators, moderated chat, practice bots, reconnection,
  match history (between tabs on one device; internet-wide with the optional Supabase backend)
- **Live EarthMC data** (read-only, official API v4): server stats, online players, player/town/nation lookup
- **Administration** (with the optional backend) with role-based access (Owner, Administrator, Developer, Moderator,
  Support Staff): game availability, bet limits, wallet adjustments with mandatory reasons, tournaments, announcements,
  shop, support tickets, player reports, append-only audit log, maintenance mode, error monitoring
- **Runs on GitHub Pages**: without a backend every game is free in Practice mode; the Supabase backend adds accounts,
  server-authoritative play and the Socotra Bank

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright)
npm run build      # production build in dist/
npm run art        # regenerate all SVG artwork (covers, hero, logo, favicon)
npm run art:png    # re-render the link-preview and home-screen PNGs
```

For live EarthMC data locally, put your key in `.env.local` (git-ignored):

```bash
VITE_EARTHMC_API_KEY=<your key>
```

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for the full GitHub Pages guide,
**[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for how it fits together, and **[docs/GAMES.md](docs/GAMES.md)** for every game’s math.

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · Framer Motion · Lucide · HTML5 Canvas · Supabase (Auth, Postgres, Realtime, Edge Functions) · Vitest · Playwright · GitHub Actions.

## Project layout

```
src/components   shared UI (game shell, bet input, cards, pixel art, modals)
src/games        40 game screens + logic/ (pure, shared with the server)
src/pages        every page (lobby, wallet, admin, EarthMC, legal…)
src/services     state store, wallet, sound, Supabase, EarthMC, multiplayer
src/layouts      sidebar + top bar
src/hooks, src/types, src/utils, src/styles
public/images    generated artwork: games/<id>.svg covers, hero, logo, og-image, icons
scripts/         art generators, function sync
supabase/        migrations, seed, Edge Functions (play-round, room-action, earthmc-proxy)
tests/unit       Vitest — wallet, RNG distributions, game rules, multiplayer, RLS, artwork
tests/e2e        Playwright — navigation, all 40 games, responsive layout
docs/            deployment, architecture, game math
```

## License

MIT — see [LICENSE](LICENSE). All artwork and sounds are original (drawn/synthesised in code).
