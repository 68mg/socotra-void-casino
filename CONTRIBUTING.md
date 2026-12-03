# Contributing

Thanks for helping build Socotra Void Casino!

1. Fork and create a branch: `git checkout -b feature/my-change`.
2. `npm install`, then `npm run dev`.
3. Keep game math in `src/games/logic` (pure TypeScript, no DOM) so the server can reuse it. Run `npm run sync:functions`.
4. Any new chance game **must** publish its rules and odds in `src/games/catalog.ts` and have an RTP below 100% with a test.
5. Never add real-money payments, purchasable currency, cash-outs or EarthMC Gold transfers.
6. Only use original or properly licensed assets.
7. Run `npm run typecheck && npm test && npm run test:e2e` before opening a pull request.

Code style: TypeScript strict mode, functional React components, Tailwind utility classes, small reusable components.
