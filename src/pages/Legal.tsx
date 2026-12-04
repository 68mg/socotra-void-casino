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
      <h2>Socotra Bank</h2>
      <p>If you use the bank we store your linked Minecraft username and UUID, your deposit and withdrawal requests, and the EarthMC balances we read to confirm them. Staff (Owners and Administrators) can see bank records to process payouts and check deposits; every staff action is written to an audit log.</p>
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
      <h2>2. Gold and the Socotra Bank</h2><p>Everyone starts with 0 Gold. Gold is credited only when you deposit EarthMC in-game Gold at the Socotra Bank (1 EarthMC Gold = 1 Gold), and it can be withdrawn back to your verified EarthMC account. Gold is never sold for, bought with or exchanged into real money, cryptocurrency or anything outside EarthMC. Buying or selling Gold or EarthMC Gold for real money breaks these terms and EarthMC’s rules, and accounts involved will be closed.</p><p>Deposits are confirmed using the official, read-only EarthMC API. A deposit counts only if it is the exact amount shown, paid in one payment from your verified account before the request expires; anything that cannot be matched automatically is checked by staff. Withdrawals are held from your balance immediately and paid in-game by staff, normally within 24 hours. Staff may refuse or reverse transfers linked to fraud, bugs or rule-breaking, and every decision is logged.</p>
      <h2>3. Age</h2><p>You must be 18 or older to use this site because it contains casino-style games.</p>
      <h2>4. Fair play</h2><p>Do not exploit bugs, automate play, attack the service or harass other players. Staff may restrict accounts that break these rules. Staff cannot and will not alter individual game outcomes.</p>
      <h2>5. EarthMC</h2><p>The site never asks for your Minecraft or Microsoft password and never automates anything on the EarthMC server: it only reads public data from the official API, and payouts are sent by a person. If EarthMC staff ask us to stop the bank, deposits close and remaining balances are paid out in-game.</p>
      <h2>6. Risk and no warranty</h2><p>Casino games have a house edge; you can lose the Gold you deposit. Only deposit what you can afford to lose. The service is provided “as is”.</p>
    </Doc>
  );
}

export function ResponsiblePlay() {
  return (
    <Doc title="Responsible Play">
      <p>Socotra Void Casino is for entertainment. When you play with deposited EarthMC Gold you can lose it, and casino-style games can be habit-forming, so we include tools to help you stay in control. Practice mode is always free.</p>
      <h2>Tools available</h2>
      <ul className="list-disc pl-5 space-y-1"><li>Daily loss limits, maximum bet limits and session time limits.</li><li>Reality-check reminders while you play.</li><li>Cool-off breaks from 1 to 30 days (deposits and bets pause; withdrawals always work).</li><li>A daily deposit cap of 250,000 Gold.</li><li>Practice mode with nothing at stake.</li><li>Full transaction and game history.</li></ul>
      <p>Set them in <Link className="underline" to="/settings#limits">Settings</Link>.</p>
      <h2>Know the odds</h2><p>Every game publishes its rules, probabilities and return-to-player. Over time the house edge means you will lose more Gold than you win. Past results never affect future rounds.</p>
      <h2>Need help?</h2><p>If gambling is affecting you or someone you know, free confidential help is available: <a className="underline" href="https://www.begambleaware.org" rel="noopener noreferrer" target="_blank">BeGambleAware (UK)</a>, <a className="underline" href="https://www.ncpgambling.org/help-treatment/" rel="noopener noreferrer" target="_blank">NCPG 1-800-GAMBLER (US)</a>, <a className="underline" href="https://www.gamblingtherapy.org" rel="noopener noreferrer" target="_blank">Gambling Therapy (international)</a>.</p>
    </Doc>
  );
}
