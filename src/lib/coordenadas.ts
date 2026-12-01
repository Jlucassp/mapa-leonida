/**
 * Conversão entre coordenadas normalizadas (0 a 1) e o Leaflet com `CRS.Simple`.
 * Decisão em docs/adr/0004-coordenadas-normalizadas.md: o resto do app nunca usa lat/lng.
 */

/** Tamanho do mundo: nível 5 dos blocos, em pixels (cerca de 1 px por metro do jogo). */
export const MUNDO = { largura: 18432, altura: 22528 } as const

/** Posição sobre o mapa inteiro: (0, 0) é o canto superior esquerdo e (1, 1) o inferior direito. */
export type PontoNormalizado = { x: number; y: number }

/** Coordenada do Leaflet no `CRS.Simple`: `lat` é 0 no topo e fica negativa para baixo. */
export type LatLngSimples = [lat: number, lng: number]

// Nas duas funções, `0 - v` em vez de `-v`: na borda de cima, `-v` daria -0.

export function paraLeaflet(x: number, y: number): LatLngSimples {
  return [0 - y * MUNDO.altura, x * MUNDO.largura]
}

/** Devolve `null` se o ponto estiver fora do mapa (ou não for um número). */
export function deLeaflet(lat: number, lng: number): PontoNormalizado | null {
  const x = lng / MUNDO.largura
  const y = 0 - lat / MUNDO.altura
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
}
