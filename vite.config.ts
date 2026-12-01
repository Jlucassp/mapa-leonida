import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/ · https://vitest.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Só testes de unidade e componente; os ponta a ponta (e2e/) são do Playwright.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    // Até a issue #2 trazer o primeiro teste, a suíte vazia não pode quebrar o CI.
    passWithNoTests: true,
  },
})
