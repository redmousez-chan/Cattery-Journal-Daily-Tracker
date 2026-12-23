import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const loadedEnv = loadEnv(mode, process.cwd(), '');
  const pickBuildEnv = (...keys: string[]) => {
    for (const key of keys) {
      const val = (process.env[key] || loadedEnv[key] || '').trim();
      if (val && !/^MY_[A-Z0-9_]+$/i.test(val)) {
        return val;
      }
    }
    return '';
  };

  const vercelFirebaseEnv = {
    apiKey: pickBuildEnv(
      'VITE_FIREBASE_API_KEY',
      'NEXT_PUBLIC_FIREBASE_API_KEY',
      'FIREBASE_API_KEY'
    ),
    authDomain: pickBuildEnv(
      'VITE_FIREBASE_AUTH_DOMAIN',
      'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
      'FIREBASE_AUTH_DOMAIN'
    ),
    projectId: pickBuildEnv(
      'VITE_FIREBASE_PROJECT_ID',
      'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
      'FIREBASE_PROJECT_ID'
    ),
    storageBucket: pickBuildEnv(
      'VITE_FIREBASE_STORAGE_BUCKET',
      'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
      'FIREBASE_STORAGE_BUCKET'
    ),
    messagingSenderId: pickBuildEnv(
      'VITE_FIREBASE_MESSAGING_SENDER_ID',
      'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
      'FIREBASE_MESSAGING_SENDER_ID'
    ),
    appId: pickBuildEnv(
      'VITE_FIREBASE_APP_ID',
      'NEXT_PUBLIC_FIREBASE_APP_ID',
      'FIREBASE_APP_ID'
    ),
    databaseId: pickBuildEnv(
      'VITE_FIREBASE_DATABASE_ID',
      'NEXT_PUBLIC_FIREBASE_DATABASE_ID',
      'FIREBASE_DATABASE_ID'
    ),
    googleClientId: pickBuildEnv(
      'VITE_GOOGLE_CLIENT_ID',
      'NEXT_PUBLIC_GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_ID'
    ),
  };

  return {
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: {
      __VERCEL_FIREBASE_ENV__: JSON.stringify(vercelFirebaseEnv),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        manifestFilename: 'manifest.json',
        includeAssets: [
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Cattery Journal - Daily Trackers',
          short_name: 'Cattery',
          description:
            'Daily trackers, 6-dimension life goals, smart journal, and companion cat room by Saturday Sister.',
          lang: 'th',
          dir: 'ltr',
          categories: ['lifestyle', 'productivity'],
          prefer_related_applications: false,
          theme_color: '#2F6B4F',
          background_color: '#FDFBF7',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,woff,woff2,webp}'],
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:png|jpg|jpeg|svg|webp|gif)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cattery-media-assets-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/raw\.githubusercontent\.com\/redmousez-chan\/Cattery-Journal-Daily-Tracker\/.*\.(?:png|jpg|jpeg|webp)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cattery-github-assets-cache',
                expiration: {
                  maxEntries: 240,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
