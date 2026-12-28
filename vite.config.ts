import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const INLINE_UI_PNGS = {
  seal: 'public/assets/atlases/boot_crucible_seal.png',
  weaponIcons: 'public/assets/atlases/weapon_icons_sheet.png',
  npcPortraits: 'public/assets/atlases/npc_portraits_sheet.png',
  minimapIcons: 'public/assets/atlases/minimap_ui_sheet.png',
  touchHud: 'public/assets/atlases/touch_hud_sheet.png',
} as const;

function qcVirtualAssetPlugin() {
  const UI_ID = 'virtual:qc-inline-assets';
  const CHUNKS_ID = 'virtual:qc-biome-chunks';
  return {
    name: 'qc-virtual-assets',
    resolveId(id: string) {
      if (id === UI_ID || id === CHUNKS_ID) return `\0${id}`;
      return null;
    },
    load(id: string) {
      if (id === `\0${UI_ID}`) {
        const out: Record<string, string> = {};
        for (const [key, rel] of Object.entries(INLINE_UI_PNGS)) {
          const abs = path.resolve(__dirname, rel);
          const b64 = fs.readFileSync(abs).toString('base64');
          out[key] = `data:image/png;base64,${b64}`;
        }
        return `export const INLINE_UI_ASSETS = ${JSON.stringify(out)};`;
      }
      if (id === `\0${CHUNKS_ID}`) {
        const idxPath = path.resolve(__dirname, 'public/assets/tilemaps/chunks/index.json');
        const idx = JSON.parse(fs.readFileSync(idxPath, 'utf-8')) as { chunks: string[] };
        const list = idx.chunks.map((cid) => {
          const fp = path.resolve(__dirname, `public/assets/tilemaps/chunks/${cid}.json`);
          return JSON.parse(fs.readFileSync(fp, 'utf-8'));
        });
        return `export const BUNDLED_ROOM_CHUNKS = ${JSON.stringify(list)};`;
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [
    qcVirtualAssetPlugin(),
    preact(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: false,
      includeAssets: [
        'manifest.webmanifest',
        'icons/apple-touch-icon-180.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,webmanifest,json,png,webm,m4a,woff2}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
    headers: {
      'Cache-Control': 'public, max-age=3600',
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    headers: {
      'Cache-Control': 'public, max-age=3600',
    },
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    sourcemap: true,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser'],
          supabase: ['@supabase/supabase-js'],
          storage: ['dexie'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
