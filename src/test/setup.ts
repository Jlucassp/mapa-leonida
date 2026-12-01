// Preparação de todos os testes do Vitest.
import '@testing-library/jest-dom/vitest' // toBeInTheDocument, toHaveAccessibleName etc.
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Sem `globals: true`, a Testing Library não limpa a tela sozinha entre os testes.
afterEach(() => {
  cleanup()
})
