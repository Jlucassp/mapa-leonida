import { defineConfig, devices } from '@playwright/test'
import type { OpcoesDaCsp } from './e2e/csp.ts'
import type { OpcoesDoSupabaseLocal } from './e2e/supabase-local/apoio.ts'
import { supabaseLocal } from './e2e/supabase-local/ambiente.ts'

// Os mesmos fluxos (E2E-01 a E2E-05 e o E2E-15), agora contra o Supabase local (`npm run db:start`):
// login, banco, Storage e RLS de verdade. Confere o que o Supabase falso não tem como
// conferir: se o que o app pede funciona no Supabase, e se o que ele salva fica salvo.
// Roda com `npm run test:e2e:supabase`. Porta própria, para rodar junto do `npm run test:e2e`.
const PORTA = 5181
const URL_LOCAL = `http://localhost:${PORTA}`
const supabase = supabaseLocal()

// https://playwright.dev/docs/test-configuration
export default defineConfig<OpcoesDaCsp & OpcoesDoSupabaseLocal>({
  testDir: './e2e/supabase-local',
  outputDir: './test-results-supabase',
  // Um teste por vez: o mapa é aberto (US-22), e cada teste começa com o banco sem locais
  // (e2e/supabase-local/apoio.ts). Em paralelo, um veria os locais do outro.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: URL_LOCAL,
    trace: 'on-first-retry',
    supabaseUrl: supabase.url,
    chavePublica: supabase.chavePublica,
    mailpitUrl: supabase.mailpit,
    // A página chega pelo teste, com a CSP (e2e/csp.ts), e não direto do servidor: para o
    // Chromium, ela deixa de ser "local", e um pedido dela ao Supabase em 127.0.0.1 pede
    // esta permissão (Local Network Access). Na produção, o Supabase não é local.
    permissions: ['local-network-access'],
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite build --outDir dist-e2e-supabase --emptyOutDir && npx vite preview --outDir dist-e2e-supabase --port ${PORTA} --strictPort`,
    url: URL_LOCAL,
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_SUPABASE_URL: supabase.url,
      VITE_SUPABASE_ANON_KEY: supabase.chavePublica,
    },
  },
})
