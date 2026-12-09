import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import federation from '@originjs/vite-plugin-federation'

const remote = name => ({
  external: `fetch('/microfrontends.json').then(response => response.ok ? response.json() : {}).catch(() => ({})).then(remotes => { const base = remotes.${name}; return base ? new URL('assets/remoteEntry.js', base.endsWith('/') ? base : base + '/').href : new URL('/microfrontends/${name}/assets/remoteEntry.js', window.location.href).href })`,
  externalType: 'promise',
})

export default defineConfig({
  plugins: [vue(), federation({
    name: 'brainiapp_shell',
    remotes: {
      mf_errors: remote('errors'),
      mf_configurations: remote('configurations'),
      mf_adrs: remote('adrs'),
      mf_administration: remote('administration'),
    },
    shared: ['vue', 'vue-router'],
  }), VitePWA({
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
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg}'],
      runtimeCaching: [
        {
          urlPattern: ({ url }) => url.pathname.endsWith('/remoteEntry.js') && url.origin !== self.location.origin,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'federated-remote-entries',
            networkTimeoutSeconds: 2,
            cacheableResponse: { statuses: [0, 200] },
          },
        },
        {
          urlPattern: ({ url }) => url.pathname.endsWith('/microfrontends.json') && url.origin === self.location.origin,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'microfrontend-configuration',
            networkTimeoutSeconds: 3,
            cacheableResponse: { statuses: [0, 200] },
          },
        },
        {
          urlPattern: ({ url }) => url.origin !== self.location.origin && url.pathname.endsWith('.js'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'federated-remote-assets',
            cacheableResponse: { statuses: [0, 200] },
            expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
          },
        },
      ],
    },
  })],
  optimizeDeps: { include: ['vue', 'vue-router'] },
  build: { target: 'esnext', chunkSizeWarningLimit: 700 },
  server: { host: 'localhost', port: 5173 },
  preview: { host: 'localhost', port: 4173, cors: true },
})
