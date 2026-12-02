import { MUNDO } from '../../lib/coordenadas'

// Pirâmide de blocos em public/tiles/{nível}/{coluna}_{linha}.webp (ADR-0003, tools/tiles/).

/** Lado de um bloco, em pixels da imagem. Os da borda direita e de baixo podem ser menores. */
export const LADO_DO_BLOCO = 2048

/** Nível 1: o mapa inteiro num bloco só. Nível 6: 0,5 m por pixel, o máximo da fonte. */
export const NIVEL_MIN = 1
export const NIVEL_MAX = 6

/** O nível em que o mapa mede exatamente `MUNDO` (~1 px por metro): o zoom 0 do Leaflet. */
export const NIVEL_DO_MUNDO = 5

export type Tamanho = { largura: number; altura: number }

/** Tamanho do mapa inteiro num nível; cada nível tem o dobro da resolução do anterior. */
export function tamanhoDoNivel(nivel: number): Tamanho {
  const fator = 2 ** (nivel - NIVEL_DO_MUNDO)
  return { largura: MUNDO.largura * fator, altura: MUNDO.altura * fator }
}

/** Tamanho da imagem de um bloco, ou `null` se o bloco não existe (fora do mapa ou do nível). */
export function tamanhoDoBloco(nivel: number, coluna: number, linha: number): Tamanho | null {
  if (!Number.isInteger(nivel) || nivel < NIVEL_MIN || nivel > NIVEL_MAX) return null
  if (!Number.isInteger(coluna) || !Number.isInteger(linha) || coluna < 0 || linha < 0) return null

  const doNivel = tamanhoDoNivel(nivel)
  const largura = Math.min(LADO_DO_BLOCO, doNivel.largura - coluna * LADO_DO_BLOCO)
  const altura = Math.min(LADO_DO_BLOCO, doNivel.altura - linha * LADO_DO_BLOCO)
  return largura > 0 && altura > 0 ? { largura, altura } : null
}

/**
 * Versão dos blocos, no fim do endereço. O navegador guarda cada bloco por 1 ano sem
 * perguntar de novo (cache imutável, vercel.json): ao regerar os blocos (tools/tiles/), suba
 * o número para ele buscar os novos.
 */
export const VERSAO_DOS_BLOCOS = 1

export function urlDoBloco(nivel: number, coluna: number, linha: number): string {
  return `${import.meta.env.BASE_URL}tiles/${nivel}/${coluna}_${linha}.webp?v=${VERSAO_DOS_BLOCOS}`
}
