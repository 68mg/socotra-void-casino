/**
 * Renders the PNG images that must be bitmaps:
 *   public/images/og-image.png          – 1200×630 link preview (Discord, X, etc.)
 *   public/images/apple-touch-icon.png  – 180×180 home-screen icon
 * Run after `npm run art`:  node scripts/render-png.mjs
 * Uses Playwright's Chromium (set PW_CHANNEL=msedge or chrome to use an installed browser instead).
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const img = (p) => `data:image/svg+xml;base64,${readFileSync(resolve(ROOT, p)).toString('base64')}`;
const hero = img('public/images/hero.svg');
const logo = img('public/images/logo.svg');
const font = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700;800&family=Press+Start+2P&display=swap" rel="stylesheet">';

const og = `<!doctype html><html><head>${font}<style>
body{margin:0;width:1200px;height:630px;overflow:hidden;background:#05030B;font-family:Inter,sans-serif;color:#fff}
.bg{position:absolute;inset:0;background:url(${hero}) 70% 50%/cover}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#05030B 0%,rgba(5,3,11,.88) 42%,rgba(5,3,11,.1) 75%)}
.c{position:absolute;left:72px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:640px}
h1{font-family:'Press Start 2P';font-size:46px;line-height:1.35;margin:18px 0 0;background:linear-gradient(180deg,#f3e8ff,#c9a2ff 40%,#9b5cf6 70%,#d946ef);-webkit-background-clip:text;color:transparent}
p{font-size:26px;color:#e9e3f7;margin:22px 0 0;line-height:1.4}
.tag{font-size:16px;letter-spacing:.35em;font-weight:700;color:#cbb6f2;text-transform:uppercase}
.chips{display:flex;gap:12px;margin-top:30px}
.chip{font-size:18px;font-weight:700;padding:8px 16px;border-radius:999px;background:rgba(139,92,246,.18);border:1px solid rgba(181,123,255,.45);color:#e4d4ff}
.foot{position:absolute;left:72px;bottom:34px;font-size:15px;color:#a49cb8}
</style></head><body><div class="bg"></div><div class="fade"></div>
<div class="c"><div style="display:flex;align-items:center;gap:18px"><img src="${logo}" width="92"><span class="tag">Stare into the void</span></div>
<h1>SOCOTRA<br>VOID CASINO</h1>
<p>40 free Minecraft-inspired casino games for the EarthMC community.</p>
<div class="chips"><span class="chip">Published odds</span><span class="chip">Multiplayer</span><span class="chip">EarthMC Gold bank</span></div></div>
<div class="foot">Unofficial fan project · Not affiliated with EarthMC, Mojang or Microsoft · Never real money · 18+</div>
</body></html>`;

const icon = `<!doctype html><html><body style="margin:0;width:180px;height:180px;background:radial-gradient(circle at 50% 45%,#3b1a78,#0D0A18 70%);display:flex;align-items:center;justify-content:center"><img src="${logo}" width="164"></body></html>`;

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(og, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(ROOT, 'public/images/og-image.png') });
  await page.setViewportSize({ width: 180, height: 180 });
  await page.setContent(icon, { waitUntil: 'load' });
  await page.screenshot({ path: resolve(ROOT, 'public/images/apple-touch-icon.png') });
  console.log('Wrote og-image.png and apple-touch-icon.png');
} finally {
  await browser.close();
}
