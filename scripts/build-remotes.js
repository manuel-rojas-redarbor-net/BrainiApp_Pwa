import { spawnSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'

const root = new URL('../', import.meta.url)
const rootPath = fileURLToPath(root)
const vite = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const configuredRemotes = ['errors', 'configurations', 'adrs', 'administration']
const requestedRemotes = process.argv.slice(2)
const requestedBaseUrl = requestedRemotes[1]
const mode = process.env.npm_lifecycle_event === 'predev' ? 'development' : 'production'
const env = { ...loadEnv(mode, rootPath, 'VITE_'), ...process.env }
const runtimeRemotes = JSON.parse(readFileSync(new URL('../public/microfrontends.json', import.meta.url), 'utf8'))

if (requestedRemotes.some((name, index) => index === 0 && !configuredRemotes.includes(name)) || requestedRemotes.length > 2) {
  throw new Error(`Build one remote from: ${configuredRemotes.join(', ')}`)
}
if (requestedRemotes.length && !requestedBaseUrl) {
  throw new Error('Provide the remote public base URL as the second argument.')
}
if (requestedBaseUrl && !['http:', 'https:'].includes(new URL(requestedBaseUrl).protocol)) {
  throw new Error('The remote public base URL must use HTTP or HTTPS.')
}

for (const name of requestedRemotes.length ? [requestedRemotes[0]] : configuredRemotes) {
  if (!requestedRemotes.length && runtimeRemotes[name]) {
    rmSync(new URL(`../public/microfrontends/${name}`, import.meta.url), { recursive: true, force: true })
    continue
  }
  const result = spawnSync(process.execPath, [vite, 'build', '--config', 'scripts/remote.vite.config.js'], {
    cwd: rootPath,
    env: {
      ...env,
      BRAINIAPP_REMOTE: name,
      ...(requestedBaseUrl ? { [`VITE_MF_${name.toUpperCase()}_URL`]: requestedBaseUrl } : {}),
      BRAINIAPP_REMOTE_OUT_DIR: env.BRAINIAPP_REMOTE_OUT_DIR || (requestedRemotes.length ? `dist-remotes/${name}` : undefined),
    },
    stdio: 'inherit',
  })

  if (result.status !== 0) process.exit(result.status ?? 1)
}
