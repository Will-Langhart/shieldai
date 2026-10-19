import { defineConfig, devices } from '@playwright/test'
import { authFile, hasTestUser } from './e2e/test-user'

// Point the suite at an already-deployed URL (e.g. a Vercel preview) with
// PLAYWRIGHT_BASE_URL; otherwise Playwright boots the app itself.
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL
const isCI = !!process.env.CI
// Override when :3001 is taken by another local app.
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3001)
const localURL = `http://localhost:${port}`

// Signed-in specs (*.auth.spec.ts) reuse a session saved by e2e/auth.setup.ts.
// Without E2E_USER_EMAIL / E2E_USER_PASSWORD they skip instead of failing.
const signedIn = { storageState: hasTestUser ? authFile : undefined }
const authSpecs = /.*\.auth\.spec\.ts/

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: externalBaseURL ?? localURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: authSpecs },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] }, testIgnore: authSpecs },
    {
      name: 'chromium-signed-in',
      use: { ...devices['Desktop Chrome'], ...signedIn },
      testMatch: authSpecs,
      dependencies: ['setup'],
    },
    {
      name: 'mobile-safari-signed-in',
      use: { ...devices['iPhone 13'], ...signedIn },
      testMatch: authSpecs,
      dependencies: ['setup'],
    },
  ],
  webServer: externalBaseURL
    ? undefined
    : {
        // CI runs `next build` beforehand and serves the production bundle;
        // locally this reuses a running `npm run dev` if one is up.
        command: isCI ? `npx next start -p ${port}` : `npx next dev -p ${port}`,
        url: `${localURL}/api/health`,
        reuseExistingServer: !isCI,
        timeout: 120_000,
      },
})
