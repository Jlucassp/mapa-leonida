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

/**
 * O raio de uma área (US-25) é uma fração da largura do mundo, como `x`. No nível 5 cada pixel
 * é cerca de 1 metro do jogo, e no `CRS.Simple` a unidade do Leaflet é esse pixel: o raio em
 * metros e o raio no Leaflet são o mesmo número.
 */
export function raioEmMetros(raio: number): number {
  return raio * MUNDO.largura
}

export function raioDeMetros(metros: number): number {
  return metros / MUNDO.largura
}

/** O raio de um `L.Circle` no `CRS.Simple`: em unidades do mapa (pixels do nível 5). */
export function raioParaLeaflet(raio: number): number {
  return raio * MUNDO.largura
}

/** Retângulo em coordenadas normalizadas: (x0, y0) é o canto superior esquerdo. */
export type RetanguloNormalizado = { x0: number; y0: number; x1: number; y1: number }

/** Limites no formato do Leaflet: canto superior esquerdo e canto inferior direito. */
export type LimitesSimples = [LatLngSimples, LatLngSimples]

/** Enquadramento inicial e do botão "ver a ilha inteira": a ilha, sem tanto oceano em volta. */
export const ILHA: RetanguloNormalizado = { x0: 0.17, y0: 0.08, x1: 0.83, y1: 0.95 }

export function limitesParaLeaflet(r: RetanguloNormalizado): LimitesSimples {
  return [paraLeaflet(r.x0, r.y0), paraLeaflet(r.x1, r.y1)]
}

/** O mundo inteiro no Leaflet: [[0, 0], [-22528, 18432]]. */
export const LIMITES_DO_MUNDO: LimitesSimples = limitesParaLeaflet({ x0: 0, y0: 0, x1: 1, y1: 1 })
