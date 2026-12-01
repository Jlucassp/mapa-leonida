import { defineConfig, devices } from '@playwright/test'
import { SUPABASE_FALSO } from './e2e/supabase-falso.ts'

// Porta própria: os testes não usam o `npm run dev` de quem está programando (nem o
// .env.local dele). As chaves do Supabase são falsas: os testes respondem no lugar dele.
const PORTA = 5180
const URL_LOCAL = `http://localhost:${PORTA}`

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
    command: `npx vite --port ${PORTA} --strictPort`,
    url: URL_LOCAL,
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_SUPABASE_URL: SUPABASE_FALSO,
      VITE_SUPABASE_ANON_KEY: 'chave-publica-de-teste',
    },
  },
})
