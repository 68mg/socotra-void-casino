/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project sites from /<repo-name>/.
// The deploy workflow sets VITE_BASE automatically; locally it defaults to "/".
const base = process.env.VITE_BASE ?? '/';
// Absolute site URL for link previews (Discord, etc). Set by the deploy workflow.
const siteUrl = process.env.VITE_SITE_URL ?? '';

const siteUrlPlugin = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml: (html) => (siteUrl ? html.replace(/__SITE_URL__/g, siteUrl) : html.replace(/__SITE_URL__/g, './')),
});

export default defineConfig({
  base,
  plugins: [react(), siteUrlPlugin()],
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1200 },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
