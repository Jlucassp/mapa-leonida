import { defineConfig, devices } from '@playwright/test'

const URL_LOCAL = 'http://localhost:5173'

// https://playwright.dev/docs/test-configuration
export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: URL_LOCAL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: URL_LOCAL,
    reuseExistingServer: !process.env.CI,
  },
})
