import { ReactNode } from 'react';
import { Link } from 'react-router-dom';

function Doc({ title, children }: { title: string; children: ReactNode }) {
  return <article className="panel p-6 max-w-3xl space-y-4 text-sm leading-relaxed [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-4 text-white/85"><h1 className="text-2xl font-extrabold text-white">{title}</h1>{children}<p className="text-xs text-muted pt-4">Last updated: December 2026</p></article>;
}

export function Privacy() {
  return (
    <Doc title="Privacy Policy">
      <p>Socotra Void Casino is an unofficial community project. We collect as little as possible.</p>
      <h2>Data stored in your browser</h2>
      <p>All data — username, balance, history, achievements and settings — is stored only in your browser’s local storage. It is never sent to us. You can export or delete it at any time from <Link className="underline" to="/settings">Settings</Link>.</p>
      <h2>Optional online accounts</h2>
      <p>If the operator connects the optional Supabase backend and you create an account, we store your email address (for login), username, Gold wallet, game rounds, achievements, cosmetics, friends and support tickets. Data is protected by row-level security so other players cannot read your private data. We do not sell data or use advertising trackers.</p>
      <h2>EarthMC data</h2>
      <p>The EarthMC page reads public information from the official EarthMC API (api.earthmc.net) directly from your browser. We never request your Minecraft or Microsoft password. Minecraft skins — yours, if you add your Minecraft username, and those of players you look up — are loaded from the public skin service mc-heads.net, which receives that username or UUID.</p>
      <h2>Third parties</h2>
      <p>GitHub Pages hosts the website and may log IP addresses as part of normal web hosting. Google Fonts serves the fonts.</p>
      <h2>Your rights</h2>
      <p>You may request access to or deletion of online account data through the <Link className="underline" to="/help">Help Center</Link>.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms of Use">
      <h2>1. Unofficial project</h2><p>Socotra Void Casino is a fan-made community project for EarthMC players. It is not affiliated with, endorsed by or operated by EarthMC, Mojang Studios or Microsoft. “Minecraft” is a trademark of Mojang Studios.</p>
      <h2>2. Virtual currency only</h2><p>“Gold” on this site is free, virtual currency. It has no monetary value, cannot be purchased, sold, transferred, traded, cashed out or exchanged for EarthMC server Gold, real money, cryptocurrency or anything of value. Any offer to buy or sell Socotra Void Casino Gold is a scam and breaks these terms.</p>
      <h2>3. Age</h2><p>You must be 18 or older to use this site because it contains casino-style games.</p>
      <h2>4. Fair play</h2><p>Do not exploit bugs, automate play, attack the service or harass other players. Staff may restrict accounts that break these rules. Staff cannot and will not alter individual game outcomes.</p>
      <h2>5. EarthMC Gold</h2><p>No feature on this site moves real EarthMC Gold. Any such integration would require explicit approval by EarthMC staff and a verified, permitted mechanism.</p>
      <h2>6. No warranty</h2><p>The service is provided “as is”. Balances may be reset.</p>
    </Doc>
  );
}

export function ResponsiblePlay() {
  return (
    <Doc title="Responsible Play">
      <p>Socotra Void Casino is for entertainment with free virtual Gold. Casino-style games can still be habit-forming, so we include tools to help you stay in control.</p>
      <h2>Tools available</h2>
      <ul className="list-disc pl-5 space-y-1"><li>Daily loss limits, maximum bet limits and session time limits.</li><li>Reality-check reminders while you play.</li><li>Cool-off breaks from 1 to 30 days.</li><li>Practice mode with nothing at stake.</li><li>Full transaction and game history.</li></ul>
      <p>Set them in <Link className="underline" to="/settings#limits">Settings</Link>.</p>
      <h2>Know the odds</h2><p>Every game publishes its rules, probabilities and return-to-player. Over time the house edge means you will lose more Gold than you win. Past results never affect future rounds.</p>
      <h2>Need help?</h2><p>If gambling is affecting you or someone you know, free confidential help is available: <a className="underline" href="https://www.begambleaware.org" rel="noopener noreferrer" target="_blank">BeGambleAware (UK)</a>, <a className="underline" href="https://www.ncpgambling.org/help-treatment/" rel="noopener noreferrer" target="_blank">NCPG 1-800-GAMBLER (US)</a>, <a className="underline" href="https://www.gamblingtherapy.org" rel="noopener noreferrer" target="_blank">Gambling Therapy (international)</a>.</p>
    </Doc>
  );
}
