import type { Database } from '../types/database'
import { lerArea, type Area } from './areas'

// Exportar (US-15, RF-43): o formato está em docs/04-modelo-de-dados.md.

/** O local como a tela tem: a linha, a pauta (do admin) e o "já peguei" de quem exporta. */
type Local = Database['public']['Tables']['locais']['Row'] & {
  pauta: string | null
  coletado: boolean
}

/**
 * 2: desde a divisão de "Missões e atividades" (#70), `missao` quer dizer só Missões. Num
 * arquivo da versão 1 (ou do protótipo), `missao` era "Missões e atividades" e vira Atividades.
 */
export const VERSAO_DO_FORMATO = 2

export type LocalExportado = {
  nome: string
  categoria: string
  /** Id da classe dentro do tipo (US-18), ou null. Arquivos antigos não têm. */
  classe: string | null
  regiao: string | null
  itens: string[]
  detalhes: string | null
  pauta: string | null
  status: 'confirmado' | 'a_confirmar'
  coletado: boolean
  x: number | null
  y: number | null
  /** A área em volta do pino (US-25), ou null. Arquivos antigos não têm. */
  area: Area | null
  /** Só os caminhos no Storage: os arquivos ficam no app. */
  prints: string[]
}

export type Exportacao = {
  app: 'mapa-leonida'
  versao: typeof VERSAO_DO_FORMATO
  exportado_em: string
  locais: LocalExportado[]
}

/** Todos os locais no formato do arquivo, com os caminhos dos prints de cada um. */
export function montarExportacao(
  locais: readonly Local[],
  caminhosPorLocal: ReadonlyMap<string, readonly string[]>,
  agora: Date = new Date(),
): Exportacao {
  return {
    app: 'mapa-leonida',
    versao: VERSAO_DO_FORMATO,
    exportado_em: agora.toISOString(),
    locais: locais.map((local) => ({
      nome: local.nome,
      categoria: local.categoria_id,
      classe: local.classe_id,
      regiao: local.regiao,
      itens: [...local.itens],
      detalhes: local.detalhes,
      pauta: local.pauta,
      status: local.status === 'a_confirmar' ? 'a_confirmar' : 'confirmado',
      coletado: local.coletado,
      x: local.x,
      y: local.y,
      area: lerArea(local.area),
      prints: [...(caminhosPorLocal.get(local.id) ?? [])],
    })),
  }
}

/** `mapa-leonida-2026-12-02.json`, com a data do dia (no fuso de quem exporta). */
export function nomeDoArquivo(agora: Date = new Date()): string {
  const doisDigitos = (numero: number) => String(numero).padStart(2, '0')
  const data = `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`
  return `mapa-leonida-${data}.json`
}
