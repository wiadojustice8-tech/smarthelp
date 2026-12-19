import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // './' makes the built site work from any folder, e.g. https://<you>.github.io/smarthelp/
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // Makes SmartHelp an installable app that also works offline (a "PWA").
    VitePWA({
      registerType: 'prompt', // ask before switching to a new version (see src/lib/pwa.ts)
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'SmartHelp – Study Planner',
        short_name: 'SmartHelp',
        description: 'Your personal study planner. Everything stays on your device.',
        lang: 'en-GB',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#070712',
        theme_color: '#070712',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Save the whole app for offline use (the 3D and PDF reader files are large, hence 4 MB).
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}'],
        globIgnores: ['samples/**', 'tesseract/**', '**/*cyrillic*', '**/*greek*', '**/*vietnamese*'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // The photo-reading (OCR) engine is ~15 MB, so it's only saved the first time you use it.
            urlPattern: ({ url }) => url.pathname.includes('/tesseract/') || url.pathname.includes('/samples/'),
            handler: 'CacheFirst',
            options: { cacheName: 'smarthelp-ocr-and-samples', expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
  // The 3D chunk is big (Three.js) but it's loaded lazily, after the page is already visible.
  build: { chunkSizeWarningLimit: 1100 },
})
