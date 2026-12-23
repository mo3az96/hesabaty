import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

import { ar } from './src/i18n/ar.ts';

// 127.0.0.1 and not "localhost": Node resolves localhost to ::1 first, artisan serve listens on IPv4.
const backend = 'http://127.0.0.1:8010';

// A build is served by Laravel out of public/app; the dev server serves from the root.
const BASE = '/app/';

const icons = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png'];

/** Writes the manifest, and sw.js with the list of everything this build produced. */
function pwa(): Plugin {
  return {
    name: 'hesabaty-pwa',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [
        `${BASE}index.html`,
        '/manifest.webmanifest',
        // Files from public/ are not part of the bundle, so they are listed by hand.
        ...icons.map((name) => BASE + name),
        ...Object.keys(bundle)
          .filter((name) => name !== 'index.html')
          .map((name) => BASE + name),
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source: JSON.stringify({
          name: ar.appName,
          short_name: ar.appName,
          lang: 'ar',
          dir: 'rtl',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#f3f6f5',
          theme_color: '#0f766e',
          icons: [
            { src: `${BASE}icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `${BASE}icon-512.png`, sizes: '512x512', type: 'image/png' },
            {
              src: `${BASE}icon-512-maskable.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        }),
      });
      const template = readFileSync(new URL('./src/sw.template.js', import.meta.url), 'utf8');
      // The file names carry content hashes, so the list itself identifies the build.
      const version = createHash('sha256')
        .update(files.join() + template)
        .digest('hex')
        .slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace("'__VERSION__'", `'${version}'`)
          .replace('= __FILES__', `= ${JSON.stringify(files)}`),
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? BASE : '/',
  build: { outDir: '../backend/public/app', emptyOutDir: true },
  // Data kept on the phone is only read back by the build that wrote it.
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
  plugins: [react(), pwa()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5183,
    // Sanctum only trusts localhost:5183, so never fall back to another port.
    strictPort: true,
    proxy: { '/api': backend, '/sanctum': backend },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
}));
