import type { ClienteSupabase } from '../../lib/supabase'
import type { LocalParaImportar } from '../../lib/importacao'
import type { Local } from '../locais/api'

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

/** Cria todos de uma vez (um pedido só): ou entram todos, ou nenhum. */
export async function criarLocais(
  cliente: ClienteSupabase,
  novos: readonly LocalParaImportar[],
): Promise<Local[]> {
  const { data, error } = await cliente
    .from('locais')
    .insert([...novos])
    .select()
  if (error) throw error
  return data
}
