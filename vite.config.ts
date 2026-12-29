import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults, defineConfig } from 'vitest/config'
import { APP_DESCRIPTION, APP_NAME, MANIFEST_COLOR } from './src/config/app.ts'

/** Replaces %APP_NAME% and %APP_DESCRIPTION% in index.html, so the name lives only in src/config/app.ts. */
function appNameInHtml(): Plugin {
  return {
    name: 'candlehaven:app-name',
    transformIndexHtml: (html) =>
      html.replaceAll('%APP_NAME%', APP_NAME).replaceAll('%APP_DESCRIPTION%', APP_DESCRIPTION),
  }
}

export default defineConfig({
  base: '/candlehaven/',
  plugins: [
    react(),
    tailwindcss(),
    appNameInHtml(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: APP_NAME,
        short_name: APP_NAME,
        description: APP_DESCRIPTION,
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: MANIFEST_COLOR,
        background_color: MANIFEST_COLOR,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything goes into the precache: the app must work offline from the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Libraries in their own file, apart from the app's code: both stay in the precache.
        codeSplitting: { groups: [
            // Loaded only by whoever shares a campaign.
            { name: 'firebase', test: /node_modules[\\/](@firebase|firebase|idb)[\\/]/, priority: 2 },
            { name: 'vendor', test: /node_modules/, priority: 1 },
          ] },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // The Firestore rules need the emulator: npm run test:rules.
    exclude: [...configDefaults.exclude, 'firestore/**'],
  },
})
