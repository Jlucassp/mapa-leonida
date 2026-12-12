import { defineConfig, devices } from '@playwright/test'
import { SUPABASE_FALSO } from './e2e/supabase-falso.ts'

// Porta própria: os testes não usam o `npm run dev` de quem está programando (nem o
// .env.local dele). As chaves do Supabase são falsas: os testes respondem no lugar dele.
// Os testes rodam no build de produção, como na Vercel, e com a CSP do vercel.json
// (e2e/csp.ts): o servidor de desenvolvimento põe estilos e scripts inline, que ela bloqueia.
// Os testes contra o Supabase local (e2e/supabase-local) têm config própria:
// playwright.supabase-local.config.ts.
const PORTA = 5180
const URL_LOCAL = `http://localhost:${PORTA}`

// https://playwright.dev/docs/test-configuration
export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/supabase-local/**',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: URL_LOCAL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${PORTA} --strictPort`,
    url: URL_LOCAL,
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_SUPABASE_URL: SUPABASE_FALSO,
      VITE_SUPABASE_ANON_KEY: 'chave-publica-de-teste',
    },
  },
})
