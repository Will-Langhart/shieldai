import { test, expect, type Page } from '@playwright/test'
import { trackPageErrors } from './page-errors'
import { authFile, hasTestUser, missingTestUserReason } from './test-user'

test.skip(!hasTestUser, missingTestUserReason)
// Reuse the session saved by auth.setup.ts.
test.use({ storageState: hasTestUser ? authFile : undefined })

// api.bible returns passage HTML with one data-number span per verse, which
// Bible.tsx splits into verses. Served locally so the test needs no BIBLE_API_KEY.
const JOHN_1 = {
  id: 'JHN.1',
  reference: 'John 1',
  content:
    '<p class="p"><span data-number="1" data-sid="JHN 1:1" class="v">1</span>In the beginning was the Word, and the Word was with God, and the Word was God. ' +
    '<span data-number="2" data-sid="JHN 1:2" class="v">2</span>The same was in the beginning with God.</p>',
}

async function mockBibleApi(page: Page) {
  // Everything the reader fetches besides the passage (versions, sections, audio,
  // preferences, AI insights) gets an empty 200: the page tolerates missing data,
  // and the test user's saved reading progress stays untouched.
  await page.route(
    (url) => url.pathname.startsWith('/api/bible/') || url.pathname.startsWith('/api/ai-insights/'),
    (route) => {
      const { pathname } = new URL(route.request().url())
      switch (pathname) {
        case '/api/bible/books':
          return route.fulfill({ json: { books: [{ id: 'JHN', name: 'John', abbreviation: 'Jhn' }] } })
        case '/api/bible/book-chapters':
          return route.fulfill({ json: { chapters: [{ id: 'JHN.1', number: '1' }] } })
        case '/api/bible/passage':
          return route.fulfill({ json: { passage: JOHN_1 } })
        default:
          return route.fulfill({ json: {} })
      }
    },
  )
}

// The chat client posts to /api/chat-rag and falls back to /api/chat; both
// stream the reply as raw text/plain chunks (no SSE framing). Mock both so the
// test never reaches OpenAI or Pinecone.
async function mockChatApi(page: Page, reply: string) {
  const requests: { url: string; auth: string | null; body: any }[] = []
  await page.route(
    (url) => url.pathname === '/api/chat' || url.pathname === '/api/chat-rag',
    (route) => {
      const req = route.request()
      requests.push({ url: req.url(), auth: req.headers()['authorization'] ?? null, body: req.postDataJSON() })
      return route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' },
        body: reply,
      })
    },
  )
  return requests
}

test.describe('signed in', () => {
  test('bible shows Scripture instead of the sign-in gate', async ({ page }) => {
    const errors = trackPageErrors(page)
    await mockBibleApi(page)
    await page.goto('/bible')
    await expect(page.locator('#verse-1')).toContainText('In the beginning was the Word')
    await expect(page.locator('#verse-2')).toContainText('The same was in the beginning with God')
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('chat sends a message and renders the streamed reply', async ({ page }) => {
    const errors = trackPageErrors(page)
    const reply = 'Yes. In John 8:58 Jesus says, "Before Abraham was, I am."'
    const requests = await mockChatApi(page, reply)

    await page.goto('/chat')
    const question = 'Did Jesus claim to be God?'
    const composer = page.locator('textarea').first()
    await composer.fill(question)
    await composer.press('Enter')

    await expect(page.getByText(reply)).toBeVisible()
    await expect(page.getByText(question).first()).toBeVisible()
    // A signed-in send goes straight to the API — no auth modal.
    await expect(page.locator('input[type="password"]')).toHaveCount(0)

    expect(requests).toHaveLength(1)
    expect(requests[0].auth).toMatch(/^Bearer .+/)
    expect(requests[0].body).toMatchObject({ message: question, stream: true })
    expect(errors).toEqual([])
  })

  test('chat links scripture references into the reader', async ({ page }) => {
    await mockChatApi(page, 'In John 8:58 Jesus says, "Before Abraham was, I am."')
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await composer.fill('Did Jesus claim to be God?')
    await composer.press('Enter')
    await expect(page.getByRole('link', { name: 'John 8:58' })).toHaveAttribute('href', '/bible?ref=JHN.8.58')
  })

  test('a failed reply shows an error notice with retry, not a fake answer', async ({ page }) => {
    let calls = 0
    await page.route(
      (url) => url.pathname === '/api/chat' || url.pathname === '/api/chat-rag',
      (route) => {
        calls++
        if (calls === 1) return route.fulfill({ status: 500, json: { error: 'Internal server error' } })
        return route.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'Recovered answer.' })
      },
    )
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await composer.fill('Is the Bible reliable?')
    await composer.press('Enter')
    const alert = page.getByRole('alert').filter({ hasText: "couldn't finish that answer" })
    await expect(alert).toBeVisible()
    // No rating/copy actions on a failure.
    await expect(page.getByRole('button', { name: 'Good response' })).toHaveCount(0)
    await alert.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByText('Recovered answer.')).toBeVisible()
    await expect(alert).toHaveCount(0)
  })

  test('a plan-locked request shows the server message without a retry button', async ({ page }) => {
    const message = 'Scholarly mode is part of the Bible Student plan.'
    await page.route(
      (url) => url.pathname === '/api/chat' || url.pathname === '/api/chat-rag',
      (route) => route.fulfill({ status: 403, json: { error: 'upgrade_required', message } }),
    )
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await composer.fill('Steel-man the objection')
    await composer.press('Enter')
    const alert = page.getByRole('alert').filter({ hasText: message })
    await expect(alert).toBeVisible()
    await expect(alert.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  })

  test('stop ends a streaming reply and keeps the composer usable', async ({ page }) => {
    await page.route(
      (url) => url.pathname === '/api/chat' || url.pathname === '/api/chat-rag',
      async (route) => {
        await new Promise((r) => setTimeout(r, 5_000))
        return route.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain' }, body: 'Too late.' }).catch(() => {})
      },
    )
    await page.goto('/chat')
    const composer = page.locator('textarea').first()
    await composer.fill('Long question')
    await composer.press('Enter')
    await page.getByRole('button', { name: 'Stop generating' }).click()
    await expect(page.getByRole('button', { name: 'Send' })).toBeVisible()
    await expect(page.getByText('Too late.')).toHaveCount(0)
  })

  test('the reader opens a linked verse from /bible?ref=', async ({ page }) => {
    await mockBibleApi(page)
    await page.goto('/bible?ref=JHN.1.2')
    await expect(page.locator('#verse-2')).toContainText('The same was in the beginning with God')
    await expect(page.locator('#verse-2')).toHaveClass(/bg-shield-brand/)
  })
})
