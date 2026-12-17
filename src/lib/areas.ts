import { raioDeMetros, raioEmMetros, type PontoNormalizado } from './coordenadas'

// Áreas no mapa (US-25): o formato de `locais.area` está em docs/04-modelo-de-dados.md e a
// mesma regra é conferida no banco (`area_valida`, supabase/migrations).

/**
 * Um círculo em volta do pino (o raio é uma fração da largura do mundo, ADR-0004) ou uma região
 * desenhada ponto a ponto (cada ponto é `[x, y]`, de 0 a 1).
 */
export type Area =
  { tipo: 'circulo'; raio: number } | { tipo: 'regiao'; pontos: [x: number, y: number][] }

export const LIMITES_DA_AREA = {
  /** O banco aceita até 0.2 (uns 3,7 km); a barra do raio vai de 10 m a 2 km. */
  raio: 0.2,
  raioMinimoEmMetros: 10,
  raioMaximoEmMetros: 2000,
  passoDoRaioEmMetros: 10,
  /** O raio com que o círculo começa, quando o local ainda não tem um. */
  raioInicialEmMetros: 200,
  pontosMinimos: 3,
  pontosMaximos: 100,
} as const

function entreZeroEUm(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1
}

function soAsChaves(objeto: object, chaves: readonly string[]): boolean {
  const deVerdade = Object.keys(objeto).sort()
  return deVerdade.length === chaves.length && chaves.every((chave, i) => deVerdade[i] === chave)
}

/**
 * Lê a área de um local (do banco ou de um arquivo importado). O que não estiver no formato vira
 * `null`: o local fica sem área, e o mapa não desenha nada estranho.
 */
export function lerArea(valor: unknown): Area | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null
  const dado = valor as Record<string, unknown>
  if (dado['tipo'] === 'circulo') {
    const raio = dado['raio']
    return soAsChaves(dado, ['raio', 'tipo']) &&
      typeof raio === 'number' &&
      Number.isFinite(raio) &&
      raio > 0 &&
      raio <= LIMITES_DA_AREA.raio
      ? { tipo: 'circulo', raio }
      : null
  }
  if (dado['tipo'] === 'regiao') {
    const pontos = dado['pontos']
    if (
      !soAsChaves(dado, ['pontos', 'tipo']) ||
      !Array.isArray(pontos) ||
      pontos.length < LIMITES_DA_AREA.pontosMinimos ||
      pontos.length > LIMITES_DA_AREA.pontosMaximos
    ) {
      return null
    }
    const lidos: [number, number][] = []
    for (const ponto of pontos as unknown[]) {
      if (!Array.isArray(ponto) || ponto.length !== 2) return null
      const [x, y] = ponto as unknown[]
      if (!entreZeroEUm(x) || !entreZeroEUm(y)) return null
      lidos.push([x, y])
    }
    return { tipo: 'regiao', pontos: lidos }
  }
  return null
}

/** O raio em metros, arredondado: o que a barra e o cartão mostram. */
export function metrosDoRaio(raio: number): number {
  return Math.round(raioEmMetros(raio))
}

/** "250 m" ou "1,2 km". */
export function textoDaDistancia(metros: number): string {
  if (metros < 1000) return `${metros} m`
  const km = Math.round(metros / 100) / 10
  return `${km.toLocaleString('pt-BR')} km`
}

/** Para o cartão (e para quem usa leitor de tela, que não vê a área no mapa). */
export function descreverArea(area: Area): string {
  return area.tipo === 'circulo'
    ? `Área: círculo de ${textoDaDistancia(metrosDoRaio(area.raio))} em volta do pino.`
    : `Área: região de ${area.pontos.length} pontos desenhada no mapa.`
}

/**
 * O que se está desenhando no modo "Área": o tipo escolhido e os dois desenhos (trocar de
 * Círculo para Região e voltar não perde nada).
 */
export type Rascunho = {
  tipo: 'circulo' | 'regiao'
  raioEmMetros: number
  pontos: readonly PontoNormalizado[]
}

function noLimiteDoRaio(metros: number): number {
  const { raioMinimoEmMetros: minimo, raioMaximoEmMetros: maximo } = LIMITES_DA_AREA
  return Math.min(maximo, Math.max(minimo, metros))
}

/** O rascunho começa com a área do local (ou com um círculo, se ele não tem). */
export function rascunhoDaArea(area: Area | null): Rascunho {
  if (area?.tipo === 'regiao') {
    return {
      tipo: 'regiao',
      raioEmMetros: LIMITES_DA_AREA.raioInicialEmMetros,
      pontos: area.pontos.map(([x, y]) => ({ x, y })),
    }
  }
  return {
    tipo: 'circulo',
    raioEmMetros: area
      ? noLimiteDoRaio(metrosDoRaio(area.raio))
      : LIMITES_DA_AREA.raioInicialEmMetros,
    pontos: [],
  }
}

/** A área que o rascunho salva; a região com menos de 3 pontos ainda não é uma área. */
export function areaDoRascunho(rascunho: Rascunho): Area | null {
  if (rascunho.tipo === 'circulo') {
    return { tipo: 'circulo', raio: raioDeMetros(noLimiteDoRaio(rascunho.raioEmMetros)) }
  }
  if (rascunho.pontos.length < LIMITES_DA_AREA.pontosMinimos) return null
  return { tipo: 'regiao', pontos: rascunho.pontos.map(({ x, y }) => [x, y]) }
}

/** Mais um ponto na região (até o limite; depois, o toque não faz nada). */
export function comMaisUmPonto(rascunho: Rascunho, ponto: PontoNormalizado): Rascunho {
  if (rascunho.pontos.length >= LIMITES_DA_AREA.pontosMaximos) return rascunho
  return { ...rascunho, pontos: [...rascunho.pontos, ponto] }
}

export function semOUltimoPonto(rascunho: Rascunho): Rascunho {
  return { ...rascunho, pontos: rascunho.pontos.slice(0, -1) }
}

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/** O que a faixa diz enquanto se marca a região (o leitor de tela anuncia a cada ponto). */
export function situacaoDaRegiao(pontos: number): string {
  const { pontosMinimos, pontosMaximos } = LIMITES_DA_AREA
  if (pontos === 0) {
    return `Toque no mapa para marcar os cantos da área (pelo menos ${pontosMinimos}).`
  }
  if (pontos < pontosMinimos) {
    return `${plural(pontos, 'ponto marcado', 'pontos marcados')}. Falta${pontosMinimos - pontos === 1 ? '' : 'm'} ${plural(pontosMinimos - pontos, 'ponto', 'pontos')} para fechar a área.`
  }
  if (pontos >= pontosMaximos) {
    return `${pontos} pontos, o máximo. Desfaça um para mudar.`
  }
  return `${pontos} pontos marcados. Toque para marcar mais ou salve a área.`
}
