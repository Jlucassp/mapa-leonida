import type { Classe } from '../../lib/classes'
import type { ClienteSupabase } from '../../lib/supabase'
import type { Database } from '../../types/database'

type Tabelas = Database['public']['Tables']

export type Local = Tabelas['locais']['Row']
export type Categoria = Tabelas['categorias']['Row']
export type NovoLocal = Tabelas['locais']['Insert']
export type AlteracaoDoLocal = Tabelas['locais']['Update']

// Cada usuário só recebe os próprios locais: quem garante é a RLS do banco (ADR-0005),
// não um filtro aqui.

export async function listarLocais(cliente: ClienteSupabase): Promise<Local[]> {
  const { data, error } = await cliente.from('locais').select('*').order('criado_em')
  if (error) throw error
  return data
}

export async function listarCategorias(cliente: ClienteSupabase): Promise<Categoria[]> {
  const { data, error } = await cliente.from('categorias').select('*').order('ordem')
  if (error) throw error
  return data
}

/** Classes de todos os tipos, na ordem (US-18). Como as categorias, só mudam com migração. */
export async function listarClasses(cliente: ClienteSupabase): Promise<Classe[]> {
  const { data, error } = await cliente.from('classes').select('*').order('ordem')
  if (error) throw error
  return data
}

export async function criarLocal(cliente: ClienteSupabase, novo: NovoLocal): Promise<Local> {
  const { data, error } = await cliente.from('locais').insert(novo).select().single()
  if (error) throw error
  return data
}

export async function atualizarLocal(
  cliente: ClienteSupabase,
  id: string,
  alteracao: AlteracaoDoLocal,
): Promise<Local> {
  const { data, error } = await cliente
    .from('locais')
    .update(alteracao)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

const BUCKET_DOS_PRINTS = 'prints'

/**
 * Exclui um local e os arquivos dos prints dele (RN-05). Primeiro os arquivos: o banco
 * apaga as linhas de `prints` em cascata, mas não mexe no Storage. Se algo falhar no meio,
 * o local continua no mapa e tentar de novo termina o serviço (a pasta já vazia não atrapalha).
 */
export async function excluirLocal(
  cliente: ClienteSupabase,
  local: Pick<Local, 'id' | 'owner_id'>,
): Promise<void> {
  const pasta = `${local.owner_id}/${local.id}` // igual a prints.caminho (docs/04)
  const arquivos = cliente.storage.from(BUCKET_DOS_PRINTS)
  const { data: lista, error: erroAoListar } = await arquivos.list(pasta, { limit: 1000 })
  if (erroAoListar) throw erroAoListar
  const caminhos = lista
    .filter((item) => item.id !== null) // pastas vêm sem id
    .map((item) => `${pasta}/${item.name}`)
  if (caminhos.length > 0) {
    const { error: erroAoApagar } = await arquivos.remove(caminhos)
    if (erroAoApagar) throw erroAoApagar
  }
  const { error } = await cliente.from('locais').delete().eq('id', local.id)
  if (error) throw error
}
