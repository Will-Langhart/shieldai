import { defineConfig, devices } from '@playwright/test'

// Point the suite at an already-deployed URL (e.g. a Vercel preview) with
// PLAYWRIGHT_BASE_URL; otherwise Playwright boots the app itself.
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL
const isCI = !!process.env.CI
// Override when :3001 is taken by another local app.
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3001)
const localURL = `http://localhost:${port}`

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
  // Every browser runs every spec. The setup project signs in the e2e user
  // first; *.auth.spec.ts files opt into that session with test.use.
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    ...[
      { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
      { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit', use: { ...devices['Desktop Safari'] } },
      { name: 'Mobile Chrome', use: { ...devices['Pixel 5'] } },
      { name: 'Mobile Safari', use: { ...devices['iPhone 12'] } },
      { name: 'Microsoft Edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
      { name: 'Google Chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    ].map((project) => ({ ...project, dependencies: ['setup'] })),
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
