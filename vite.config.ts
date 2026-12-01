import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/ · https://vitest.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // Só testes de unidade e componente; os ponta a ponta (e2e/) são do Playwright.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Listar os arquivos faz os que nenhum teste importa contarem como 0 %.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/test/**', 'src/types/**', 'src/main.tsx'],
      // RNF-10: a lógica (src/lib) precisa de pelo menos 70 %; componentes não têm meta.
      thresholds: {
        'src/lib/**': { statements: 70, branches: 70, functions: 70, lines: 70 },
      },
    },
  },
})
