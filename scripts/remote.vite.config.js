import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import federation from '@originjs/vite-plugin-federation'

const remotes = {
  errors: { name: 'mf_errors', entry: './src/microfrontends/errors/main.js', module: './src/microfrontends/errors/Module.vue' },
  configurations: { name: 'mf_configurations', entry: './src/microfrontends/configurations/main.js', module: './src/microfrontends/configurations/Module.vue' },
  adrs: { name: 'mf_adrs', entry: './src/microfrontends/adrs/main.js', module: './src/microfrontends/adrs/Module.vue' },
  administration: { name: 'mf_administration', entry: './src/microfrontends/administration/main.js', module: './src/microfrontends/administration/Module.vue' },
}

const remote = remotes[process.env.BRAINIAPP_REMOTE]
if (!remote) throw new Error('BRAINIAPP_REMOTE must identify a configured module.')
const deploymentUrl = process.env[`VITE_MF_${process.env.BRAINIAPP_REMOTE.toUpperCase()}_URL`]
const deploymentBase = deploymentUrl
  ? `${deploymentUrl.replace(/\/$/, '')}/`
  : `/microfrontends/${process.env.BRAINIAPP_REMOTE}/`

export default defineConfig({
  configFile: false,
  root: process.cwd(),
  base: deploymentBase,
  plugins: [vue(), federation({
    name: remote.name,
    filename: 'remoteEntry.js',
    exposes: { './Module': resolve(process.cwd(), remote.module) },
    shared: { vue: { generate: false }, 'vue-router': { generate: false } },
  })],
  publicDir: false,
  build: {
    target: 'esnext',
    outDir: resolve(process.cwd(), process.env.BRAINIAPP_REMOTE_OUT_DIR || `public/microfrontends/${process.env.BRAINIAPP_REMOTE}`),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(process.cwd(), remote.entry),
      output: { entryFileNames: 'assets/[name]-[hash].js', chunkFileNames: 'assets/[name]-[hash].js' },
    },
  },
})
