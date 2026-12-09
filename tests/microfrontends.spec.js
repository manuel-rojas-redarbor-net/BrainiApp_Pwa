import { expect, test } from '@playwright/test'

const modules = [
  { path: '/library/errors', heading: 'Errores', endpoint: '/errors/project/1' },
  { path: '/library/configurations', heading: 'Configuraciones', endpoint: '/configurations/project/1' },
  { path: '/library/adrs', heading: 'Decisiones de arquitectura', endpoint: '/adr-decisions/project/1' },
  { path: '/admin/users', heading: 'Usuarios', endpoint: '/auth/users', additionalEndpoints: ['/projects'] },
]

test('PWA service worker runtime-caches remote entries and scripts for offline use', async ({ request }) => {
  const response = await request.get('/sw.js')
  expect(response.ok()).toBeTruthy()
  const worker = await response.text()
  expect(worker).toContain('federated-remote-entries')
  expect(worker).toContain('federated-remote-assets')
})

test('remote configuration is published with the shell and selects the configured remote', async ({ request }) => {
  const response = await request.get('/microfrontends.json')
  expect(response.ok()).toBeTruthy()
  expect(await response.json()).toEqual({ errors: 'http://127.0.0.1:4174' })
  for (const name of ['configurations', 'adrs', 'administration']) {
    const remoteEntry = await request.get(`/microfrontends/${name}/assets/remoteEntry.js`)
    expect(remoteEntry.ok()).toBeTruthy()
  }
})

test('independent remote build embeds its public base URL', async () => {
  const { readFile } = await import('node:fs/promises')
  const entry = await readFile('dist-remotes/errors/assets/remoteEntry.js', 'utf8')
  expect(entry).toContain('http://127.0.0.1:4174/assets/')
  expect(entry).not.toContain('/microfrontends/errors/')
})

test('independent remote remains available offline after its first load', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'allow' })
  const page = await context.newPage()
  const remoteRequests = []
  page.on('request', request => {
    if (request.url().startsWith('http://127.0.0.1:4174/')) remoteRequests.push(request.url())
  })
  await page.addInitScript(() => {
    sessionStorage.setItem('brainiapp-token', 'test-token')
    localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
  })
  await page.route('https://localhost:7050/api/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
    if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
    return route.fulfill({ json: [] })
  })

  await page.goto('/')
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await page.goto('/library/errors')
  await expect(page.getByRole('heading', { name: 'Errores' })).toBeVisible()
  expect(remoteRequests.some(url => url.endsWith('/assets/remoteEntry.js'))).toBeTruthy()
  expect(remoteRequests.some(url => url.includes('/assets/__federation_expose_Module-'))).toBeTruthy()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Errores' })).toBeVisible()
  await context.close()
})

test('ADR dashboard shortcut opens the preserved /library/adrs route', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('brainiapp-token', 'test-token')
    localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
  })
  await page.route('https://localhost:7050/api/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
    if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
    return route.fulfill({ json: [] })
  })

  await page.goto('/')
  await page.locator('.stat-card').nth(2).click()
  await expect(page).toHaveURL(/\/library\/adrs$/)
  await expect(page.getByRole('heading', { name: 'Decisiones de arquitectura' })).toBeVisible()
})

for (const entry of [
  { type: 'error', heading: 'Documenta un error' },
  { type: 'configuration', heading: 'Guarda una configuración' },
  { type: 'adr', heading: 'Registra una decisión' },
]) {
  test(`shell loads the ${entry.type} entry form from its microfrontend`, async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('brainiapp-token', 'test-token')
      localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
    })
    await page.route('https://localhost:7050/api/**', async route => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
      if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
      return route.fulfill({ json: [] })
    })

    await page.goto(`/entry/new?type=${entry.type}`)
    await expect(page.getByRole('heading', { name: entry.heading })).toBeVisible()
    await expect(page.locator('.sidebar')).toBeVisible()
  })
}

for (const module of modules) {
  test(`shell loads the ${module.heading} microfrontend`, async ({ page }) => {
    if (module.path === '/library/errors') await page.setViewportSize({ width: 390, height: 844 })
    const apiRequests = []
    await page.addInitScript(() => {
      sessionStorage.setItem('brainiapp-token', 'test-token')
      localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
    })
    await page.route('https://localhost:7050/api/**', async route => {
      const url = new URL(route.request().url())
      apiRequests.push(url.pathname)
      if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
      if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
      return route.fulfill({ json: [] })
    })

    await page.goto(module.path)
    await expect(page.getByRole('heading', { name: module.heading }).first()).toBeVisible()
    for (const endpoint of [module.endpoint, ...(module.additionalEndpoints || [])]) {
      await expect.poll(() => apiRequests).toContain(`/api${endpoint}`)
    }
    if (module.path !== '/library/errors') await expect(page.locator('.sidebar')).toBeVisible()
    if (module.path === '/library/errors') {
      await expect(page.locator('.mobile-nav')).toBeVisible()
      await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390)
    }
  })
}
