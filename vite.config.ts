import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Zero-dependency build-time Brotli (.br) and Gzip (.gz) precompression plugin.
 * Nginx / CDN / Cloudflare serve .br automatically to modern browsers for drastically smaller transfers.
 */
function brotliGzipPrecompress(): Plugin {
  return {
    name: 'hiet-brotli-gzip-precompress',
    apply: 'build',
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(outDir)) return;

      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(fullPath);
            continue;
          }
          if (!/\.(js|css|html|svg|json|webmanifest)$/i.test(entry.name)) continue;
          const raw = fs.readFileSync(fullPath);
          if (raw.length < 1024) continue;

          const br = zlib.brotliCompressSync(raw, {
            params: {
              [zlib.constants.BROTLI_PARAM_QUALITY]: 6,
            },
          });
          fs.writeFileSync(`${fullPath}.br`, br);

          const gz = zlib.gzipSync(raw, { level: 6 });
          fs.writeFileSync(`${fullPath}.gz`, gz);
        }
      };

      walk(outDir);
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/icon.svg', 'icons/pwa-192x192.png', 'icons/pwa-512x512.png', 'icons/pwa-maskable-512x512.png'],
      manifest: {
        name: 'HIET Digital Campus',
        short_name: 'HIET Campus',
        description: 'Institutional ERP & Smart Campus PWA for Himachal Institute of Engineering & Technology, Shahpur, HP — Engineered by Orbinq',
        theme_color: '#0A192F',
        background_color: '#090D16',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/rest\/v1/, /^\/auth\/v1/, /^\/storage\/v1/],
        runtimeCaching: [
          {
            // NEVER cache Supabase Auth, REST, RPC, or Private Storage calls
            urlPattern: ({ url }) =>
              url.hostname.endsWith('supabase.co') ||
              url.pathname.startsWith('/rest/v1') ||
              url.pathname.startsWith('/auth/v1') ||
              url.pathname.startsWith('/rpc/') ||
              url.pathname.startsWith('/storage/v1'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
    brotliGzipPrecompress(),
  ],
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-query': ['@tanstack/react-query', 'zod'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-qr': ['qrcode', 'html5-qrcode'],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
