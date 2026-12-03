/**
 * Generates all of Socotra Void Casino's artwork as original SVG files:
 *   public/images/games/<id>.svg   – cover art for each of the 40 games (400×300)
 *   public/images/hero.svg         – home page banner (1600×560)
 *   public/images/logo.svg         – the void eye brand mark
 *   public/favicon.svg             – browser tab icon
 *
 * Run with:  npm run art
 * Everything is drawn from code (pixel sprites in src/utils/sprites.ts + vector shapes), so it is
 * deterministic, tiny, and free of third-party assets.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, SLOT_THEMES } from '../src/games/catalog';
import { SPRITES, PALETTE } from '../src/utils/sprites';
import type { GameMeta } from '../src/types';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/images');
const VOID = '#05030B';

// ---------- helpers ----------
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}
type Rnd = ReturnType<typeof rng>;
const f = (n: number) => Math.round(n * 10) / 10;

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** A pixel sprite as merged-run rects. */
function sprite(name: string, x: number, y: number, px: number, attrs = ''): string {
  const rows = SPRITES[name] ?? SPRITES.ingot;
  let out = '';
  rows.forEach((row, ry) => {
    let cx = 0;
    while (cx < row.length) {
      const ch = row[cx];
      if (ch === '.' || !PALETTE[ch]) {
        cx++;
        continue;
      }
      let n = 1;
      while (cx + n < row.length && row[cx + n] === ch) n++;
      out += `<rect x="${f(x + cx * px)}" y="${f(y + ry * px)}" width="${f(n * px)}" height="${f(px)}" fill="${PALETTE[ch]}"/>`;
      cx += n;
    }
  });
  return `<g shape-rendering="crispEdges"${attrs ? ' ' + attrs : ''}>${out}</g>`;
}
const spriteW = (name: string) => (SPRITES[name] ?? SPRITES.ingot)[0].length;
/** Sprite centred on (cx, cy) with a given on-screen width. */
function spriteAt(name: string, cx: number, cy: number, width: number, attrs = '') {
  const w = spriteW(name);
  const px = width / w;
  const h = (SPRITES[name] ?? SPRITES.ingot).length * px;
  return sprite(name, cx - width / 2, cy - h / 2, px, attrs);
}

function stars(r: Rnd, n: number, w: number, h: number, maxY = h): string {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * w);
    const y = Math.floor(r() * maxY);
    const big = r() < 0.12;
    const c = ['#ffffff', '#dcc7ff', '#b57bff', '#3ee6d2'][Math.floor(r() * 4)];
    const o = f(0.35 + r() * 0.6);
    if (big) {
      s += `<g fill="${c}" opacity="${o}"><rect x="${x}" y="${y - 2}" width="1.5" height="5.5"/><rect x="${x - 2}" y="${y}" width="5.5" height="1.5"/></g>`;
    } else {
      const sz = r() < 0.5 ? 1.2 : 2;
      s += `<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="${c}" opacity="${o}"/>`;
    }
  }
  return s;
}

function motes(r: Rnd, n: number, cx: number, cy: number, spread: number, colors: string[]): string {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = spread * (0.35 + r() * 0.65);
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.7;
    const sz = 2 + Math.floor(r() * 3);
    s += `<rect x="${f(x)}" y="${f(y)}" width="${sz}" height="${sz}" fill="${colors[i % colors.length]}" opacity="${f(0.45 + r() * 0.5)}"/>`;
  }
  return s;
}

/** A floating End-stone island made of pixel blocks, with a glowing underside. */
function island(cx: number, top: number, width: number, blk: number, r: Rnd, glow: string): string {
  let s = `<ellipse cx="${cx}" cy="${top + blk * 2.4}" rx="${f(width * 0.55)}" ry="${f(blk * 2.6)}" fill="${glow}" opacity=".32" filter="url(#blur)"/>`;
  s += '<g shape-rendering="crispEdges">';
  let w = Math.round(width / blk);
  let row = 0;
  const cuts = [0, 1, 3, 5, 8, 11, 14];
  while (w > 0 && row < 8) {
    const x0 = cx - (w * blk) / 2;
    for (let i = 0; i < w; i++) {
      // ragged edges on lower rows
      if (row > 0 && (i === 0 || i === w - 1) && r() < 0.4) continue;
      const shade = row === 0 ? (r() < 0.25 ? '#d9d49a' : '#ebe7b4') : mix(r() < 0.3 ? '#a39d63' : '#b8b27a', '#1c0d38', Math.min(0.92, row * 0.2));
      s += `<rect x="${f(x0 + i * blk)}" y="${f(top + row * blk)}" width="${blk}" height="${blk}" fill="${shade}"/>`;
    }
    row++;
    const next = Math.round(width / blk) - (cuts[row] ?? row * 3);
    w = Math.min(w - 1, next);
  }
  s += '</g>';
  return s;
}

function defs(a: string, b: string, top: string): string {
  return `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${VOID}"/></linearGradient>
<radialGradient id="na"><stop offset="0" stop-color="${a}" stop-opacity=".55"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<radialGradient id="nb"><stop offset="0" stop-color="${b}" stop-opacity=".42"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="${a}" stop-opacity=".6"/><stop offset=".55" stop-color="${a}" stop-opacity=".14"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
<linearGradient id="streak" x1="0" x2="1"><stop offset="0" stop-color="${b}" stop-opacity="0"/><stop offset="1" stop-color="${b}" stop-opacity=".85"/></linearGradient>
<filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
</defs>`;
}

// ---------- scenes ----------
const W = 400;
const H = 300;

function relicScene(g: GameMeta, r: Rnd, a: string, b: string, icon = g.sprite): string {
  return [
    `<ellipse cx="200" cy="130" rx="118" ry="112" fill="url(#halo)"/>`,
    `<circle cx="200" cy="128" r="92" fill="none" stroke="${a}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 9"/>`,
    `<circle cx="200" cy="128" r="70" fill="none" stroke="${b}" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="14 8"/>`,
    island(200, 204, 190, 10, r, a),
    `<ellipse cx="200" cy="200" rx="40" ry="6" fill="#000" opacity=".45"/>`,
    spriteAt(icon, 200, 140, 104, 'filter="url(#glow)"'),
    motes(r, 16, 200, 130, 150, [a, b, '#dcc7ff']),
  ].join('');
}

function slotScene(g: GameMeta, r: Rnd, a: string, b: string): string {
  const t = SLOT_THEMES[g.id];
  const sym = t ? [t.symbols[5].sprite, t.symbols[6].sprite, t.symbols[5].sprite] : [g.sprite, g.sprite, g.sprite];
  let s = `<ellipse cx="200" cy="150" rx="200" ry="120" fill="url(#halo)"/>`;
  s += spriteAt(g.sprite, 200, 46, 52, 'filter="url(#glow)"');
  s += `<rect x="58" y="86" width="284" height="132" rx="16" fill="#0b0716" stroke="${a}" stroke-width="3"/>`;
  s += `<rect x="58" y="86" width="284" height="132" rx="16" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1" transform="translate(0 2)"/>`;
  for (let i = 0; i < 3; i++) {
    const x = 72 + i * 88;
    s += `<rect x="${x}" y="100" width="80" height="104" rx="9" fill="#150d29" stroke="${b}" stroke-opacity=".35"/>`;
    s += spriteAt(sym[i], x + 40, 152, 56, 'filter="url(#glow)"');
  }
  s += `<line x1="64" y1="152" x2="336" y2="152" stroke="${b}" stroke-width="2" stroke-dasharray="6 6" opacity=".7"/>`;
  s += `<rect x="150" y="226" width="100" height="22" rx="11" fill="${a}" opacity=".9"/><rect x="156" y="230" width="88" height="5" rx="2.5" fill="#fff" opacity=".35"/>`;
  s += motes(r, 14, 200, 150, 190, [a, b, '#dcc7ff']);
  return s;
}

function cardBack(x: number, y: number, w: number, h: number, rot: number, a: string, b: string): string {
  return `<g transform="rotate(${rot} ${x + w / 2} ${y + h})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#f3eefe"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="5" fill="${mix(a, '#0b0716', 0.45)}"/><rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" rx="4" fill="none" stroke="${b}" stroke-opacity=".7"/>${spriteAt('eye', x + w / 2, y + h / 2, w * 0.42)}</g>`;
}
function cardFace(x: number, y: number, w: number, h: number, rot: number, red: boolean): string {
  const c = red ? '#e0364f' : '#1b1030';
  const suit = red
    ? `<path d="M0 -4 C -6 -12 -16 -4 -8 6 L0 14 L8 6 C16 -4 6 -12 0 -4Z" fill="${c}"/>`
    : `<path d="M0 -14 C 6 -6 16 0 8 8 C 4 12 1 10 1 8 L4 16 H-4 L-1 8 C-1 10 -4 12 -8 8 C-16 0 -6 -6 0 -14Z" fill="${c}"/>`;
  return `<g transform="rotate(${rot} ${x + w / 2} ${y + h})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#f6f2ff" stroke="#d9c7ff"/><g transform="translate(${x + w / 2} ${y + h / 2}) scale(1.6)">${suit}</g><g transform="translate(${x + 13} ${y + 18}) scale(.55)">${suit}</g><g transform="translate(${x + w - 13} ${y + h - 18}) scale(.55) rotate(180)">${suit}</g></g>`;
}

function wheel(cx: number, cy: number, rad: number, segs: number, colors: string[], hub: string, accent: string): string {
  let s = `<circle cx="${cx}" cy="${cy}" r="${rad + 8}" fill="#0b0716" stroke="${accent}" stroke-width="3"/>`;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2 - Math.PI / 2;
    const p = (a: number, rr: number) => `${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
    s += `<path d="M ${cx} ${cy} L ${p(a0, rad)} A ${rad} ${rad} 0 0 1 ${p(a1, rad)} Z" fill="${colors[i % colors.length]}" stroke="#05030B" stroke-width=".8"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${rad * 0.55}" fill="#120a24" stroke="${accent}" stroke-opacity=".6"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${rad * 0.18}" fill="${hub}"/>`;
  return s;
}

function tableScene(g: GameMeta, r: Rnd, a: string, b: string): string {
  let s = `<ellipse cx="200" cy="150" rx="190" ry="120" fill="url(#halo)"/>`;
  s += `<ellipse cx="200" cy="262" rx="210" ry="58" fill="${mix(a, '#0b0716', 0.6)}" opacity=".8"/><ellipse cx="200" cy="262" rx="210" ry="58" fill="none" stroke="${b}" stroke-opacity=".5" stroke-width="2"/>`;
  if (g.sprite === 'wheel') {
    const ring = g.id === 'american-roulette' ? ['#2a1150', '#0b0716'] : ['#3b1a78', '#0b0716'];
    s += wheel(200, 140, 92, 37, ring, '#B57BFF', a);
    s += `<circle cx="${200 + 60}" cy="${140 - 48}" r="7" fill="#f6f2ff"/>`;
    s += spriteAt('voidcoin', 72, 236, 40) + spriteAt('voidcoin', 330, 240, 34);
  } else if (g.id === 'baccarat' || g.id === 'blackjack') {
    s += cardBack(108, 58, 86, 124, -14, a, b);
    s += cardFace(196, 52, 86, 124, 10, g.id === 'blackjack');
    s += spriteAt('voidcoin', 120, 222, 40) + spriteAt('voidcoin', 290, 226, 36) + spriteAt('voidcoin', 315, 210, 30);
  } else if (g.id === 'video-poker') {
    s += `<rect x="40" y="40" width="320" height="170" rx="16" fill="#0b0716" stroke="${a}" stroke-width="3"/>`;
    for (let i = 0; i < 5; i++) s += cardFace(52 + i * 61, 62, 54, 80, 0, i % 2 === 0);
    s += `<rect x="60" y="160" width="280" height="30" rx="8" fill="${a}" opacity=".85"/><rect x="70" y="168" width="120" height="6" rx="3" fill="#fff" opacity=".4"/>`;
  } else if (g.id === 'higher-or-lower') {
    s += cardBack(96, 70, 80, 116, -10, a, b);
    s += cardFace(186, 56, 86, 124, 6, true);
    s += `<path d="M318 70 L338 100 L298 100 Z" fill="${b}" filter="url(#glow)"/><path d="M318 190 L338 160 L298 160 Z" fill="${a}" filter="url(#glow)"/>`;
  } else {
    s += cardBack(82, 66, 80, 116, -20, a, b);
    s += cardFace(160, 50, 80, 116, -4, true);
    s += cardFace(236, 62, 80, 116, 14, false);
    s += spriteAt(g.sprite === 'heart' ? 'voidstar' : 'voidcoin', 200, 230, 40, 'filter="url(#glow)"');
  }
  s += motes(r, 10, 200, 120, 180, [a, b]);
  return s;
}

function racingScene(g: GameMeta, r: Rnd, a: string, b: string): string {
  let s = `<ellipse cx="220" cy="150" rx="200" ry="110" fill="url(#halo)"/>`;
  for (let i = 0; i < 9; i++) {
    const y = 70 + i * 20 + r() * 8;
    const len = 90 + r() * 140;
    s += `<rect x="${f(30 + r() * 30)}" y="${f(y)}" width="${f(len)}" height="${i % 3 === 0 ? 3 : 2}" fill="url(#streak)" opacity="${f(0.4 + r() * 0.5)}"/>`;
  }
  // finish line (pixel checkers)
  let chk = '<g shape-rendering="crispEdges">';
  for (let y = 0; y < 12; y++) for (let x = 0; x < 2; x++) chk += `<rect x="${340 + x * 10}" y="${50 + y * 16}" width="10" height="16" fill="${(x + y) % 2 ? '#f6f2ff' : '#140d22'}"/>`;
  s += chk + '</g>';
  s += `<rect x="0" y="236" width="400" height="64" fill="${mix(a, '#0b0716', 0.75)}"/><rect x="0" y="236" width="400" height="3" fill="${b}" opacity=".6"/>`;
  s += spriteAt(g.sprite, 236, 168, 120, 'filter="url(#glow)"');
  s += spriteAt(g.sprite, 120, 214, 44, 'opacity=".55"');
  s += motes(r, 10, 240, 150, 150, [a, b]);
  return s;
}

function gridScene(cols: number, rows: number, size: number, gap: number, cy: number, reveal: (i: number, r: Rnd) => string | null, r: Rnd, a: string, b: string): string {
  const w = cols * size + (cols - 1) * gap;
  const h = rows * size + (rows - 1) * gap;
  const x0 = 200 - w / 2;
  const y0 = cy - h / 2;
  let s = `<rect x="${x0 - 10}" y="${y0 - 10}" width="${w + 20}" height="${h + 20}" rx="12" fill="#0b0716" stroke="${a}" stroke-opacity=".6" stroke-width="2"/>`;
  for (let i = 0; i < cols * rows; i++) {
    const x = x0 + (i % cols) * (size + gap);
    const y = y0 + Math.floor(i / cols) * (size + gap);
    const rv = reveal(i, r);
    s += `<rect x="${f(x)}" y="${f(y)}" width="${size}" height="${size}" rx="4" fill="${rv ? mix(a, '#0b0716', 0.55) : '#1a1030'}" stroke="${rv ? b : '#3a2a5a'}" stroke-opacity="${rv ? 0.9 : 0.6}"/>`;
    if (rv && rv !== 'lit') s += spriteAt(rv, x + size / 2, y + size / 2, size * 0.7);
  }
  return s;
}

function arcadeScene(g: GameMeta, r: Rnd, a: string, b: string): string {
  const halo = `<ellipse cx="200" cy="140" rx="190" ry="120" fill="url(#halo)"/>`;
  switch (g.id) {
    case 'elytra-crash': {
      let s = halo;
      for (let i = 1; i < 6; i++) s += `<line x1="40" y1="${250 - i * 36}" x2="370" y2="${250 - i * 36}" stroke="#fff" stroke-opacity=".06"/>`;
      s += `<path d="M40 252 C 170 250 250 200 318 86" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" filter="url(#glow)"/>`;
      s += `<path d="M40 252 C 170 250 250 200 318 86 L318 252 Z" fill="${a}" opacity=".12"/>`;
      s += spriteAt('elytra', 318, 74, 78, 'filter="url(#glow)"');
      return s + motes(r, 14, 260, 140, 150, [a, b]);
    }
    case 'gold-plinko': {
      let s = halo;
      for (let row = 0; row < 9; row++) for (let i = 0; i <= row + 2; i++) {
        const x = 200 + (i - (row + 2) / 2) * 26;
        s += `<circle cx="${f(x)}" cy="${f(64 + row * 20)}" r="3.2" fill="#dcc7ff" opacity=".85"/>`;
      }
      const bins = 11;
      for (let i = 0; i < bins; i++) {
        const t = Math.abs(i - (bins - 1) / 2) / ((bins - 1) / 2);
        s += `<rect x="${f(200 + (i - bins / 2) * 26 + 2)}" y="250" width="22" height="16" rx="3" fill="${mix(b, a, 1 - t)}" opacity="${f(0.5 + t * 0.5)}"/>`;
      }
      s += spriteAt('pearl', 213, 112, 30, 'filter="url(#glow)"');
      return s + motes(r, 8, 200, 140, 170, [a, b]);
    }
    case 'gold-mines':
    case 'tnt-mines': {
      const tnt = g.id === 'tnt-mines';
      return halo + gridScene(tnt ? 6 : 5, tnt ? 4 : 4, tnt ? 34 : 38, 6, 150, (i, rr) => {
        const v = rr();
        if (i === (tnt ? 9 : 7)) return tnt ? 'tnt' : 'fire';
        return v < 0.32 ? (tnt ? 'voidcoin' : 'ingot') : null;
      }, r, a, b);
    }
    case 'diamond-tower': {
      let s = halo;
      for (let fl = 0; fl < 7; fl++) {
        const y = 240 - fl * 28;
        for (let i = 0; i < 3; i++) {
          const lit = fl < 4 && i === Math.floor(r() * 3);
          s += `<rect x="${140 + i * 42}" y="${y}" width="36" height="22" rx="3" fill="${lit ? mix(b, '#0b0716', 0.35) : '#1a1030'}" stroke="${lit ? b : '#3a2a5a'}"/>`;
        }
      }
      s += spriteAt('diamond', 200, 34, 44, 'filter="url(#glow)"');
      return s + motes(r, 10, 200, 140, 170, [a, b]);
    }
    case 'keno':
    case 'bingo': {
      const bingo = g.id === 'bingo';
      return halo + gridScene(bingo ? 5 : 8, bingo ? 5 : 5, bingo ? 34 : 30, 6, 150, (i, rr) => (bingo ? (i === 12 || i % 6 === 0 ? (i === 12 ? 'voidstar' : 'lit') : rr() < 0.2 ? 'lit' : null) : rr() < 0.25 ? (rr() < 0.3 ? 'voidstar' : 'lit') : null), r, a, b);
    }
    case 'scratch-cards': {
      let s = halo + `<rect x="90" y="56" width="220" height="176" rx="14" fill="#f3eefe" transform="rotate(-6 200 144)"/>`;
      s += `<g transform="rotate(-6 200 144)"><rect x="102" y="68" width="196" height="40" rx="8" fill="${a}"/>`;
      for (let i = 0; i < 6; i++) {
        const x = 108 + (i % 3) * 64;
        const y = 118 + Math.floor(i / 3) * 54;
        s += `<rect x="${x}" y="${y}" width="56" height="46" rx="6" fill="${i < 4 ? mix(a, '#0b0716', 0.4) : '#a49cb8'}"/>`;
        if (i < 4) s += spriteAt(['crystal', 'crystal', 'pearl', 'crystal'][i], x + 28, y + 23, 30);
      }
      s += spriteAt('voidstar', 200, 88, 28) + '</g>';
      return s + motes(r, 8, 200, 140, 170, [a, b]);
    }
    case 'treasure-chests': {
      let s = halo + island(200, 206, 300, 10, r, a);
      s += spriteAt('chest', 110, 172, 64) + spriteAt('chest', 200, 160, 84, 'filter="url(#glow)"') + spriteAt('chest', 290, 172, 64);
      return s + motes(r, 12, 200, 140, 160, [a, b, '#f5c84b']);
    }
    case 'block-drop': {
      let s = halo;
      s += island(200, 258, 170, 9, r, a);
      const blocks = ['endstone', 'obsidian', 'endstone', 'block', 'obsidian', 'endstone'];
      blocks.forEach((bl, i) => {
        s += spriteAt(bl, 200 + Math.round((r() - 0.5) * 10), 236 - i * 34, 36);
      });
      s += spriteAt('obsidian', 236, 26, 36, 'filter="url(#glow)"');
      s += `<line x1="236" y1="48" x2="236" y2="58" stroke="${b}" stroke-width="2" stroke-dasharray="3 3"/>`;
      return s + motes(r, 10, 200, 140, 170, [a, b]);
    }
    case 'ender-pearl-drop': {
      let s = halo + `<path d="M50 240 Q 200 10 350 210" fill="none" stroke="${b}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>`;
      s += island(70, 246, 80, 8, r, a) + island(340, 222, 90, 8, r, b);
      s += spriteAt('pearl', 248, 74, 56, 'filter="url(#glow)"') + spriteAt('enderman', 70, 222, 30);
      return s + motes(r, 10, 220, 130, 160, [a, b]);
    }
    case 'lucky-dice':
    case 'double-dice': {
      let s = halo + island(200, 214, 200, 10, r, a);
      s += `<g transform="rotate(-12 160 160)">${spriteAt('dice', 160, 160, 84, 'filter="url(#glow)"')}</g>`;
      s += `<g transform="rotate(14 250 170)">${spriteAt('dice', 250, 170, 70)}</g>`;
      return s + motes(r, 12, 200, 140, 160, [a, b]);
    }
    case 'coin-flip': {
      let s = halo + spriteAt('iron', 248, 150, 86, 'opacity=".75"');
      s += spriteAt('voidcoin', 172, 130, 112, 'filter="url(#glow)"');
      return s + motes(r, 14, 200, 140, 160, [a, b, '#f5c84b']);
    }
    case 'lucky-wheel':
      return halo + wheel(200, 148, 100, 18, ['#3b1a78', '#6d28d9', '#2a1150', '#3ee6d2', '#8b5cf6', '#140d22'], '#3ee6d2', a) + `<path d="M192 30 L208 30 L200 50 Z" fill="#f6f2ff"/>` + motes(r, 10, 200, 140, 170, [a, b]);
    case 'gold-wheel':
      return halo + wheel(200, 148, 100, 20, ['#140d22', '#4c1d95', '#7c3aed', '#B57BFF', '#4c1d95', '#2EE6A8'], '#B57BFF', a) + `<path d="M192 30 L208 30 L200 50 Z" fill="#f6f2ff"/>` + motes(r, 10, 200, 140, 170, [a, b]);
    case 'mob-battles': {
      let s = halo + island(200, 218, 300, 10, r, a);
      s += spriteAt('zombie', 120, 160, 80) + spriteAt('skeleton', 280, 160, 80);
      s += `<path d="M200 118 L188 150 L204 150 L194 186 L216 140 L200 140 L210 118 Z" fill="${b}" filter="url(#glow)"/>`;
      return s + motes(r, 10, 200, 140, 170, [a, b]);
    }
    case 'rock-paper-scissors': {
      let s = halo + `<circle cx="200" cy="150" r="78" fill="none" stroke="${b}" stroke-opacity=".5" stroke-dasharray="6 8"/>`;
      s += spriteAt('coal', 200, 76, 60, 'filter="url(#glow)"') + spriteAt('book', 128, 196, 60) + spriteAt('sword', 272, 196, 60);
      return s + spriteAt('golem', 200, 154, 44, 'opacity=".8"') + motes(r, 10, 200, 140, 170, [a, b]);
    }
    case 'fishing-fortune': {
      let s = halo;
      for (let i = 0; i < 4; i++) s += `<path d="M0 ${214 + i * 18} Q 50 ${206 + i * 18} 100 ${214 + i * 18} T 200 ${214 + i * 18} T 300 ${214 + i * 18} T 400 ${214 + i * 18}" fill="none" stroke="${i ? a : b}" stroke-opacity="${0.7 - i * 0.12}" stroke-width="3"/>`;
      s += `<rect x="0" y="222" width="400" height="80" fill="${mix(a, '#05030B', 0.7)}" opacity=".7"/>`;
      s += `<path d="M330 20 L250 120" stroke="#dcc7ff" stroke-width="1.5"/>`;
      s += `<g transform="rotate(-25 200 140)">${spriteAt('fish', 200, 140, 96, 'filter="url(#glow)"')}</g>`;
      s += spriteAt('salmon', 300, 236, 40, 'opacity=".6"');
      return s + motes(r, 10, 200, 140, 170, [a, b]);
    }
    case 'villagers-mystery': {
      let s = relicScene(g, r, a, b, 'villager');
      return s + spriteAt('emerald', 278, 112, 36, 'filter="url(#glow)"');
    }
    default:
      return relicScene(g, r, a, b);
  }
}

function cover(g: GameMeta): string {
  const [a, b] = g.colors;
  const r = rng(g.id);
  const top = mix(a, VOID, 0.8);
  const body =
    g.category === 'slots' ? slotScene(g, r, a, b) : g.category === 'table' ? tableScene(g, r, a, b) : g.category === 'racing' && g.id.endsWith('-racing') ? racingScene(g, r, a, b) : arcadeScene(g, r, a, b);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(a, b, top)}
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<ellipse cx="${f(60 + r() * 120)}" cy="${f(40 + r() * 60)}" rx="170" ry="100" fill="url(#na)"/>
<ellipse cx="${f(240 + r() * 120)}" cy="${f(180 + r() * 80)}" rx="180" ry="110" fill="url(#nb)"/>
${stars(r, 70, W, H)}
${body}
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;
}

// ---------- hero, logo, favicon ----------
function hero(): string {
  const w = 1600;
  const h = 560;
  const r = rng('socotra-hero');
  const a = '#8b5cf6';
  const b = '#d946ef';
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${defs(a, '#3ee6d2', '#160a33')}`;
  s += `<rect width="${w}" height="${h}" fill="url(#bg)"/>`;
  s += `<ellipse cx="300" cy="60" rx="520" ry="260" fill="url(#na)"/><ellipse cx="1250" cy="420" rx="520" ry="240" fill="url(#nb)"/>`;
  s += `<ellipse cx="1500" cy="40" rx="300" ry="180" fill="${b}" opacity=".18" filter="url(#blur)"/>`;
  s += stars(r, 300, w, h);
  // the void eye watching from the sky
  s += `<circle cx="1180" cy="150" r="170" fill="url(#halo)"/>`;
  s += `<circle cx="1180" cy="150" r="128" fill="none" stroke="${a}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="5 12"/>`;
  s += `<circle cx="1180" cy="150" r="98" fill="none" stroke="#3ee6d2" stroke-opacity=".35" stroke-width="2" stroke-dasharray="20 10"/>`;
  s += spriteAt('logo', 1180, 150, 208, 'filter="url(#glow)"');
  // main floating island with obsidian pillars, crystals and a portal
  s += island(1180, 420, 560, 20, r, a);
  const pillar = (x: number, hgt: number) => {
    let p = '';
    for (let i = 0; i < hgt; i++) p += sprite('obsidian', x, 420 - (i + 1) * 32, 4);
    return p + spriteAt('crystal', x + 16, 420 - hgt * 32 - 26, 40, 'filter="url(#glow)"') + `<rect x="${x + 14}" y="${420 - hgt * 32 - 300}" width="4" height="${300 - 40}" fill="${b}" opacity=".18"/>`;
  };
  s += pillar(960, 5) + pillar(1380, 4) + pillar(1060, 3);
  // End portal frame
  s += `<g shape-rendering="crispEdges"><rect x="1140" y="396" width="120" height="24" fill="#b8b27a"/><rect x="1150" y="400" width="100" height="16" fill="#08040f"/>`;
  for (let i = 0; i < 14; i++) s += `<rect x="${1152 + Math.floor(r() * 94)}" y="${401 + Math.floor(r() * 13)}" width="2" height="2" fill="${r() < 0.5 ? '#3ee6d2' : '#dcc7ff'}"/>`;
  s += `</g>`;
  // small islands drifting on the left and bottom
  s += island(140, 470, 150, 12, r, b) + island(620, 500, 110, 10, r, a) + island(760, 300, 70, 8, r, '#3ee6d2');
  s += spriteAt('shulker', 140, 446, 36) + spriteAt('chorus', 620, 480, 30) + spriteAt('enderman', 760, 266, 34);
  s += motes(r, 60, 1000, 300, 650, [a, b, '#3ee6d2', '#dcc7ff']);
  s += `<rect width="${w}" height="${h}" fill="url(#vig)"/></svg>`;
  return s;
}

function logo(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160"><defs><radialGradient id="h"><stop offset="0" stop-color="#8b5cf6" stop-opacity=".6"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient></defs><circle cx="80" cy="80" r="78" fill="url(#h)"/>${spriteAt('logo', 80, 80, 128)}</svg>`;
}

function favicon(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#0D0A18"/>${sprite('logo', 0, 0, 1)}</svg>`;
}

// ---------- write ----------
mkdirSync(resolve(OUT, 'games'), { recursive: true });
for (const g of GAMES) writeFileSync(resolve(OUT, 'games', `${g.id}.svg`), cover(g));
writeFileSync(resolve(OUT, 'hero.svg'), hero());
writeFileSync(resolve(OUT, 'logo.svg'), logo());
writeFileSync(resolve(ROOT, 'public/favicon.svg'), favicon());
console.log(`Wrote ${GAMES.length} game covers, hero, logo and favicon.`);
