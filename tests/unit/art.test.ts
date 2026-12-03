import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { SPRITES, PALETTE } from '../../src/utils/sprites';
import { GAMES, SLOT_THEMES } from '../../src/games/catalog';

describe('artwork', () => {
  it('every sprite is a rectangular grid using only palette colours', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      expect(rows.length, name).toBeGreaterThan(0);
      const w = rows[0].length;
      for (const row of rows) {
        expect(row.length, `${name} row width`).toBe(w);
        for (const ch of row) if (ch !== '.') expect(PALETTE[ch], `${name} uses unknown colour "${ch}"`).toBeDefined();
      }
    }
  });

  it('every sprite referenced by a game or slot theme exists', () => {
    for (const g of GAMES) expect(SPRITES[g.sprite], g.id).toBeDefined();
    for (const [id, t] of Object.entries(SLOT_THEMES)) for (const s of t.symbols) expect(SPRITES[s.sprite], `${id}: ${s.name}`).toBeDefined();
  });

  it('every game has generated cover art', () => {
    for (const g of GAMES) expect(existsSync(resolve(__dirname, '../../public/images/games', `${g.id}.svg`)), g.id).toBe(true);
    for (const f of ['hero.svg', 'logo.svg', 'og-image.png', 'apple-touch-icon.png']) expect(existsSync(resolve(__dirname, '../../public/images', f)), f).toBe(true);
  });
});
