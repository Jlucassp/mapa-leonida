// Preparação de todos os testes do Vitest.
import '@testing-library/jest-dom/vitest' // toBeInTheDocument, toHaveAccessibleName etc.
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Sem `globals: true`, a Testing Library não limpa a tela sozinha entre os testes.
afterEach(() => {
  cleanup()
})

// O jsdom ainda não tem showModal()/close() do <dialog>: o mínimo para abrir e fechar.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}
