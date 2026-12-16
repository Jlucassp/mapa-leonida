import { useSyncExternalStore } from 'react'

/** Abaixo disto, a barra lateral vira gaveta por cima do mapa (docs/05-ux.md). */
export const CONSULTA_DO_CELULAR = '(max-width: 899px)'

function consulta(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA_DO_CELULAR) : null
}

function assinar(avisar: () => void): () => void {
  const lista = consulta()
  lista?.addEventListener('change', avisar)
  return () => lista?.removeEventListener('change', avisar)
}

const agora = () => consulta()?.matches ?? false

/** Tela de celular (ou tablet em pé)? Acompanha a mudança de tamanho e de orientação. */
export function useEhCelular(): boolean {
  return useSyncExternalStore(assinar, agora, () => false)
}
