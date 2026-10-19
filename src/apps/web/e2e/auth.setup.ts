import { test as setup, expect } from '@playwright/test'
import { authFile, hasTestUser, missingTestUserReason, testUser } from './test-user'

// Sign in once through the real login form and save the Supabase session
// (kept in localStorage) for the *.auth.spec.ts projects.
setup('sign in test user', async ({ page }) => {
  setup.skip(!hasTestUser, missingTestUserReason)

  await page.goto('/bible')
  await page.locator('input[type="email"]').fill(testUser.email)
  await page.locator('input[type="password"]').fill(testUser.password)
  await page.locator('button[type="submit"]').click()

  // ProtectedRoute swaps the gate for the reader once the session lands.
  await expect(page.locator('input[type="password"]')).toBeHidden({ timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k))))
    .toBe(true)

  await page.context().storageState({ path: authFile })
})
