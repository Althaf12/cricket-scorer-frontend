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
        theme_color: '#070c19',
        background_color: '#070c19',
        display: 'standalone',
        icons: [
          { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Only the app itself is cached. Scores always come from the API or IndexedDB.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webp,woff2}'], navigateFallback: '/index.html' },
    }),
  ],
  server: { port: 5178, strictPort: true },
  preview: { port: 5178, strictPort: true },
})
