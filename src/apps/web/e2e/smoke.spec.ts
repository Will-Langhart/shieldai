import { test, expect, type Page } from '@playwright/test'

// Fail any test whose page throws an uncaught exception (hydration crashes,
// missing env, bad imports) — the cheapest signal that a page is broken.
function trackPageErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}

test.describe('smoke', () => {
  test('health endpoint responds', async ({ request }) => {
    const res = await request.get('/api/health')
    expect(res.ok()).toBeTruthy()
    expect(await res.json()).toMatchObject({ status: 'ok' })
  })

  test('landing page renders', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/')
    await expect(page).toHaveTitle(/Shield AI/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('chat is open to signed-out visitors', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await expect(composer).toBeVisible()
    await composer.fill('Did Jesus claim to be God?')
    await expect(composer).toHaveValue('Did Jesus claim to be God?')
    expect(errors).toEqual([])
  })

  test('bible prompts signed-out visitors to sign in', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/bible')
    await expect(page.locator('input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toBeVisible()
    expect(errors).toEqual([])
  })
})
