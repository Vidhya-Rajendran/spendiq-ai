import { expect, test } from '@playwright/test'

const destinations = [
  { label: 'Dashboard', path: '/' },
  { label: 'Transactions', path: '/transactions' },
  { label: 'Accounts', path: '/accounts' },
  { label: 'Budgets', path: '/budgets' },
  { label: 'Financial Simulator', path: '/simulator' },
  { label: 'Settings', path: '/settings' },
]

const isDesktop = (width: number) => width >= 1024

test('API readiness is reachable through the web origin', async ({ request }) => {
  const response = await request.get('/api/v1/health/ready')
  expect(response.ok()).toBeTruthy()
  expect(await response.json()).toMatchObject({ status: 'ok', database: 'ok' })
})

test('dashboard shows a connected backend and database', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText('System status')).toBeVisible()
  await expect(page.getByText('Connected', { exact: true })).toHaveCount(2)
})

test('every navigation destination is reachable', async ({ page, viewport }) => {
  await page.goto('/')
  for (const destination of destinations) {
    if (!isDesktop(viewport?.width ?? 0)) {
      await page.getByRole('button', { name: 'Open navigation' }).click()
    }
    await page
      .getByRole('dialog')
      .or(page.locator('aside'))
      .getByRole('link', { name: destination.label })
      .click()
    await expect(page).toHaveURL(destination.path)
    await expect(page.getByRole('heading', { level: 1, name: destination.label })).toBeVisible()
  }
})

test('theme can be switched to dark and persists after reload', async ({ page }) => {
  await page.goto('/settings')
  await page.locator('label').filter({ hasText: 'Dark' }).click()
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
})

test('layout has no horizontal overflow', async ({ page }) => {
  for (const destination of destinations) {
    await page.goto(destination.path)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, destination.path).toBeLessThanOrEqual(0)
  }
})
