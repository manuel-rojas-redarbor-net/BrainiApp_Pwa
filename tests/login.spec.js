import { expect, test } from '@playwright/test'

test('login screen renders and rejects empty credentials', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  await expect(page.getByLabel('Usuario o correo electrónico')).toBeVisible()
  await expect(page.getByLabel('Contraseña')).toBeVisible()
  await expect(page.getByRole('button', { name: /Iniciar sesión/ })).toBeDisabled()
})

test('authenticated layout responds to mobile dimensions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    sessionStorage.setItem('brainiapp-token', 'test-token')
    localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
  })
  await page.route('https://localhost:7050/api/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
    if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
    if (url.pathname.includes('/project/1')) return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Tu conocimiento, conectado.' })).toBeVisible()
  await expect(page.locator('.mobile-nav')).toBeVisible()
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390)
  await page.screenshot({ path: 'test-results/mobile-home.png', fullPage: true })
})

test('desktop authenticated home lays out workspace navigation and content', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.addInitScript(() => {
    sessionStorage.setItem('brainiapp-token', 'test-token')
    localStorage.setItem('brainiapp-user', JSON.stringify({ id: 1, userName: 'admin', role: 'Admin' }))
  })
  await page.route('https://localhost:7050/api/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { id: '1', userName: 'admin', role: 'Admin' } })
    if (url.pathname.endsWith('/projects')) return route.fulfill({ json: [{ id: 1, projectName: 'Proyecto de prueba', projectDescription: '' }] })
    if (url.pathname.includes('/project/1')) return route.fulfill({ json: [] })
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Tu conocimiento, conectado.' })).toBeVisible()
  await expect(page.locator('.sidebar')).toBeVisible()
  await expect(page.locator('.mobile-nav')).toBeHidden()
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 1440)
  await page.screenshot({ path: 'test-results/desktop-home.png', fullPage: true })
})
