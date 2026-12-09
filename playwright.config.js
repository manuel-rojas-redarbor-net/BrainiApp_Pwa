import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://127.0.0.1:4173', ...devices['Desktop Chrome'] },
  webServer: [
    { command: 'npm run preview -- --host 127.0.0.1 --port 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
    { command: 'npm run preview -- --host 127.0.0.1 --port 4174 --outDir dist-remotes/errors', url: 'http://127.0.0.1:4174/assets/remoteEntry.js', reuseExistingServer: false },
  ],
})
