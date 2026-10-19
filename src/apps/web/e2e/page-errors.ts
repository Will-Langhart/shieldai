import type { Page } from '@playwright/test'

// Fail any test whose page throws an uncaught exception (hydration crashes,
// missing env, bad imports) — the cheapest signal that a page is broken.
export function trackPageErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}
