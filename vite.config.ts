import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const pagina = (arquivo: string) => fileURLToPath(new URL(arquivo, import.meta.url))

// https://vite.dev/config/ · https://vitest.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Duas páginas: o app e a sobreposição do OBS (obs.html, US-17), que dividem o código.
    rolldownOptions: {
      input: { app: pagina('./index.html'), obs: pagina('./obs.html') },
    },
  },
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
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/test/**',
        'src/types/**',
        'src/main.tsx',
        'src/obs.tsx',
      ],
      // RNF-10: a lógica (src/lib) precisa de pelo menos 70 %; componentes não têm meta.
      thresholds: {
        'src/lib/**': { statements: 70, branches: 70, functions: 70, lines: 70 },
      },
    },
  },
})
