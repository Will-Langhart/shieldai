import { test, expect, type Page } from '@playwright/test'
import { trackPageErrors } from './page-errors'
import { splitScriptureRefs, parseReaderRef } from '../utils/scriptureRefs'

// Every page shares one palette: the warm canvas, read from the token the
// whole app is built on, so a page that drifts back to its own colours fails.
const canvas = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sh-canvas').trim())
const bodyBg = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

test.describe('one theme across the app', () => {
  test.use({ colorScheme: 'light' })

  for (const path of ['/', '/chat', '/bible', '/journal', '/insights-history', '/email-confirm', '/no-such-page']) {
    test(`${path} uses the shared warm palette`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('html')).toHaveClass(/warm-theme/)
      expect(await canvas(page)).toBe('245 242 234')
      expect(await bodyBg(page)).toBe('rgb(245, 242, 234)')
    })
  }

  test('saved dark choice applies before first paint and is shared across pages', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('shieldai-chat-theme', 'dark'))
    await page.goto('/bible')
    await expect(page.locator('html')).toHaveAttribute('data-warm-theme', 'dark')
    expect(await canvas(page)).toBe('38 38 36')
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-warm-theme', 'dark')
  })

  test('header theme toggle cycles system → light → dark', async ({ page }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: /^Theme:/ })
    await expect(toggle).toHaveAttribute('title', 'Theme: System')
    await toggle.click()
    await expect(page.locator('html')).toHaveAttribute('data-warm-theme', 'light')
    await toggle.click()
    await expect(page.locator('html')).toHaveAttribute('data-warm-theme', 'dark')
  })
})

test.describe('signed-out states', () => {
  test('bible gate explains what signing in unlocks and uses the brand logo', async ({ page }) => {
    await page.goto('/bible')
    await expect(page.getByText('Sign in to read Scripture')).toBeVisible()
    await expect(page.locator('img[src="/logo.png"]').first()).toBeVisible()
  })

  test('sending from chat while signed out explains the sign-up step', async ({ page }) => {
    const errors = trackPageErrors(page)
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await composer.fill('Did Jesus claim to be God?')
    await composer.press('Enter')
    await expect(page.getByRole('dialog')).toContainText('your question is saved and sends as soon as you')
    expect(errors).toEqual([])
  })

  test('unknown routes get the branded 404', async ({ page }) => {
    const res = await page.goto('/no-such-page')
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: "We couldn't find that page" })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ask a question' })).toHaveAttribute('href', '/chat')
  })

  test('email confirmation page has a title', async ({ page }) => {
    await page.goto('/email-confirm')
    await expect(page).toHaveTitle(/Confirm your email/)
  })
})

test.describe('scripture references', () => {
  test('finds references and maps them to reader ids', () => {
    const refs = (text: string) =>
      splitScriptureRefs(text).flatMap((p) => (typeof p === 'string' ? [] : [p.ref]))
    expect(refs('In John 8:58 Jesus says; 1 John 4:8 says God is love.')).toEqual(['JHN.8.58', '1JN.4.8'])
    expect(refs('See Mark 2:5–7, Ps. 23:1, Song of Songs 2:4 and 1 Cor 15:3-8.')).toEqual([
      'MRK.2.5', 'PSA.23.1', 'SNG.2.4', '1CO.15.3',
    ])
    // Names without chapter:verse are left alone.
    expect(refs('Mark said hello to John.')).toEqual([])
  })

  test('parses reader ref values', () => {
    expect(parseReaderRef('JHN.8.58')).toEqual({ bookId: 'JHN', chapter: 8, verse: 58 })
    expect(parseReaderRef('1CO.15')).toEqual({ bookId: '1CO', chapter: 15, verse: undefined })
    expect(parseReaderRef('nonsense')).toBeNull()
  })
})
