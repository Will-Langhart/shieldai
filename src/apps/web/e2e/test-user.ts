// Credentials for the dedicated Supabase e2e user. Supplied via env (locally
// or as CI secrets) — never hardcode them.
export const testUser = {
  email: process.env.E2E_USER_EMAIL ?? '',
  password: process.env.E2E_USER_PASSWORD ?? '',
}

export const hasTestUser = !!(testUser.email && testUser.password)

export const missingTestUserReason =
  'Set E2E_USER_EMAIL and E2E_USER_PASSWORD to run signed-in tests'

// Session saved by auth.setup.ts for the signed-in specs (gitignored).
export const authFile = 'e2e/.auth/user.json'
