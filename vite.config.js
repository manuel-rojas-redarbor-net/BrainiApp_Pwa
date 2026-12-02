import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [vue(), VitePWA({
    registerType: 'autoUpdate',
    manifest: {
      name: 'BrainiApp',
      short_name: 'BrainiApp',
      description: 'Tu cerebro digital para guardar y recuperar conocimiento técnico.',
      theme_color: '#f6f7f5',
      background_color: '#f6f7f5',
      display: 'standalone',
      icons: [
        { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,svg}'] },
  })],
  optimizeDeps: { include: ['vue', 'vue-router'] },
  build: { chunkSizeWarningLimit: 700 },
  server: { host: 'localhost', port: 5173 },
})
