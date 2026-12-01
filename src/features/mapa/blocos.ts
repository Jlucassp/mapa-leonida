import { MUNDO } from '../../lib/coordenadas'

// Pirâmide de blocos em public/tiles/{nível}/{coluna}_{linha}.webp (ADR-0003, tools/tiles/).

/** Lado de um bloco, em pixels da imagem. Os da borda direita e de baixo podem ser menores. */
export const LADO_DO_BLOCO = 2048

/** Nível 1: o mapa inteiro num bloco só. Nível 5: o mundo em tamanho real (~1 px por metro). */
export const NIVEL_MIN = 1
export const NIVEL_MAX = 5

export type Tamanho = { largura: number; altura: number }

/** Tamanho do mapa inteiro num nível; cada nível tem metade da resolução do seguinte. */
export function tamanhoDoNivel(nivel: number): Tamanho {
  const fator = 2 ** (NIVEL_MAX - nivel)
  return { largura: MUNDO.largura / fator, altura: MUNDO.altura / fator }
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

export function urlDoBloco(nivel: number, coluna: number, linha: number): string {
  return `${import.meta.env.BASE_URL}tiles/${nivel}/${coluna}_${linha}.webp`
}
