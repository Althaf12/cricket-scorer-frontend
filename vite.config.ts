import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Eternivity Cricket Scorer',
        short_name: 'Cricket Scorer',
        description: 'Score cricket ball by ball, with or without signal.',
        theme_color: '#060e1c',
        background_color: '#060e1c',
        display: 'standalone',
        icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: '/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }],
      },
      // Only the app itself is cached. Scores always come from the API or IndexedDB.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], navigateFallback: '/index.html' },
    }),
  ],
  server: { port: 5178, strictPort: true },
  preview: { port: 5178, strictPort: true },
})
