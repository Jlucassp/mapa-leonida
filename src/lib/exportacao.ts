import type { Database } from '../types/database'
import { lerArea, type Area } from './areas'
import { lerCaracteristicas, type Caracteristica } from './caracteristicas'
import type { Sequencia } from './etapas'

// Exportar (US-15, RF-43): o formato está em docs/04-modelo-de-dados.md.

/** O local como a tela tem: a linha, a pauta (do admin) e o "já peguei" de quem exporta. */
type Local = Database['public']['Tables']['locais']['Row'] & {
  pauta: string | null
  coletado: boolean
}

/**
 * 2: desde a divisão de "Missões e atividades" (#70), `missao` quer dizer só Missões. Num
 * arquivo da versão 1 (ou do protótipo), `missao` era "Missões e atividades" e vira Atividades.
 * 3: as sequências das etapas (#95), em `sequencias`. Os arquivos de antes não têm. As
 * características (#97) entraram sem mudar a versão: os arquivos de antes não têm, e o local
 * entra sem nenhuma.
 */
export const VERSAO_DO_FORMATO = 3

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
  /** As características (#97), na ordem do cartão. Arquivos antigos não têm. */
  caracteristicas: Caracteristica[]
  /** Só os caminhos no Storage: os arquivos ficam no app. */
  prints: string[]
}

/**
 * Uma sequência de etapas (#95): o nome e os locais na ordem, cada um pela posição dele em
 * `locais` (de 0 em diante). O arquivo não leva ids: ao importar, os locais ganham ids novos.
 */
export type SequenciaExportada = {
  nome: string
  etapas: number[]
}

export type Exportacao = {
  app: 'mapa-leonida'
  versao: typeof VERSAO_DO_FORMATO
  exportado_em: string
  locais: LocalExportado[]
  sequencias: SequenciaExportada[]
}

/**
 * Todos os locais no formato do arquivo, com os caminhos dos prints de cada um, e as sequências
 * das etapas (só com os locais exportados; a que fica sem nenhum, fora).
 */
export function montarExportacao(
  locais: readonly Local[],
  caminhosPorLocal: ReadonlyMap<string, readonly string[]>,
  agora: Date = new Date(),
  sequencias: readonly Sequencia[] = [],
): Exportacao {
  const posicao = new Map(locais.map((local, indice) => [local.id, indice]))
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
      caracteristicas: lerCaracteristicas(local.caracteristicas),
      prints: [...(caminhosPorLocal.get(local.id) ?? [])],
    })),
    sequencias: sequencias.flatMap((sequencia) => {
      const etapas = sequencia.locais.flatMap((id) => {
        const indice = posicao.get(id)
        return indice === undefined ? [] : [indice]
      })
      return etapas.length > 0 ? [{ nome: sequencia.nome, etapas }] : []
    }),
  }
}

/** `mapa-leonida-2026-12-02.json`, com a data do dia (no fuso de quem exporta). */
export function nomeDoArquivo(agora: Date = new Date()): string {
  const doisDigitos = (numero: number) => String(numero).padStart(2, '0')
  const data = `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`
  return `mapa-leonida-${data}.json`
}
