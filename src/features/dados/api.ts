import type { ClienteSupabase } from '../../lib/supabase'
import type { LocalParaImportar, SequenciaDoPlano } from '../../lib/importacao'
import { importarSequencias } from '../etapas/api'
import type { LinhaDoLocal } from '../locais/api'

/** O Supabase devolve no máximo 1000 linhas por pedido: os prints vêm em páginas. */
const PAGINA = 1000

/** Os caminhos dos prints de todos os locais, agrupados por local, na ordem de cada um. */
export async function listarCaminhosDosPrints(
  cliente: ClienteSupabase,
): Promise<Map<string, string[]>> {
  const porLocal = new Map<string, string[]>()
  for (let inicio = 0; ; inicio += PAGINA) {
    const { data, error } = await cliente
      .from('prints')
      .select('local_id, caminho')
      .order('local_id')
      .order('ordem')
      .order('id')
      .range(inicio, inicio + PAGINA - 1)
    if (error) throw error
    for (const { local_id, caminho } of data) {
      porLocal.set(local_id, [...(porLocal.get(local_id) ?? []), caminho])
    }
    if (data.length < PAGINA) return porLocal
  }
}

export type ResultadoDaImportacao = {
  criados: LinhaDoLocal[]
  /** As pautas ou os "já peguei" que não entraram (os locais já estão no mapa). */
  faltou: string[]
}

/** O que o "Importar" grava: os locais novos e as sequências das etapas (#95). */
export type PlanoDaImportacao = {
  novos: readonly LocalParaImportar[]
  sequencias: readonly SequenciaDoPlano[]
}

/**
 * Cria todos de uma vez (um pedido só): ou entram todos, ou nenhum. Depois, as pautas e os
 * "já peguei" do arquivo, cada um na tabela dele (#80), e as etapas (#95). Se um desses falhar,
 * os locais ficam e o resultado diz o que faltou.
 */
export async function criarLocais(
  cliente: ClienteSupabase,
  { novos, sequencias }: PlanoDaImportacao,
): Promise<ResultadoDaImportacao> {
  // Só as colunas de locais: a pauta e o "já peguei" vão depois, cada um para a tabela dele.
  const linhas = novos.map(
    ({
      nome,
      categoria_id,
      classe_id,
      regiao,
      itens,
      detalhes,
      status,
      x,
      y,
      area,
      caracteristicas,
    }) => ({
      nome,
      categoria_id,
      classe_id,
      regiao,
      itens,
      detalhes,
      status,
      x,
      y,
      area,
      caracteristicas,
    }),
  )
  const { data: criados, error } = await cliente.from('locais').insert(linhas).select()
  if (error) throw error

  // O banco devolve os locais na ordem do pedido: cada um com o seu do arquivo.
  const pautas = criados.flatMap((local, indice) => {
    const texto = novos[indice]?.pauta
    return texto ? [{ local_id: local.id, texto }] : []
  })
  const encontrados = criados
    .filter((_local, indice) => novos[indice]?.coletado)
    .map((local) => ({ local_id: local.id }))
  const faltou: string[] = []
  if (pautas.length > 0) {
    const { error: erroNasPautas } = await cliente.from('pautas').insert(pautas)
    if (erroNasPautas) faltou.push('as pautas')
  }
  if (encontrados.length > 0) {
    const { error: erroNosEncontrados } = await cliente.from('encontrados').insert(encontrados)
    if (erroNosEncontrados) faltou.push('os “Já peguei”')
  }
  // As etapas: cada local da sequência é um dos criados agora ou um que já existia.
  const pedidas = sequencias.map((sequencia) => ({
    nome: sequencia.nome,
    locais: sequencia.etapas.flatMap((destino) => {
      const id = 'novo' in destino ? criados[destino.novo]?.id : destino.existente
      return id ? [id] : []
    }),
  }))
  try {
    await importarSequencias(cliente, pedidas)
  } catch {
    faltou.push('as etapas')
  }
  return { criados, faltou }
}
