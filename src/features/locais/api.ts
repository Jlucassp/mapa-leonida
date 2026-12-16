import type { Classe } from '../../lib/classes'
import type { ClienteSupabase } from '../../lib/supabase'
import type { Database } from '../../types/database'

type Tabelas = Database['public']['Tables']

/** A linha de `locais`: o que é público (o mapa é aberto, ADR-0009). */
export type LinhaDoLocal = Tabelas['locais']['Row']
/**
 * O local na tela: a linha, o "já peguei" de quem entrou (`encontrados`) e a pauta, que só
 * o admin lê (`pautas`). Sem login, ou sem ser admin, `coletado` é falso e `pauta` é nula.
 */
export type Local = LinhaDoLocal & { coletado: boolean; pauta: string | null }
export type Categoria = Tabelas['categorias']['Row']
export type NovoLocal = Tabelas['locais']['Insert']
export type AlteracaoDoLocal = Tabelas['locais']['Update']
export type Pauta = Pick<Tabelas['pautas']['Row'], 'local_id' | 'texto'>

// Todos leem os locais; só o admin cria, altera e exclui: quem garante é a RLS do banco
// (ADR-0005, ADR-0009), não um filtro aqui.

export async function listarLocais(cliente: ClienteSupabase): Promise<LinhaDoLocal[]> {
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

export async function criarLocal(cliente: ClienteSupabase, novo: NovoLocal): Promise<LinhaDoLocal> {
  const { data, error } = await cliente.from('locais').insert(novo).select().single()
  if (error) throw error
  return data
}

export async function atualizarLocal(
  cliente: ClienteSupabase,
  id: string,
  alteracao: AlteracaoDoLocal,
): Promise<LinhaDoLocal> {
  const { data, error } = await cliente
    .from('locais')
    .update(alteracao)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

/** Os locais que quem entrou marcou como "já peguei" (US-10): só os dele (RLS). */
export async function listarEncontrados(cliente: ClienteSupabase): Promise<string[]> {
  const { data, error } = await cliente.from('encontrados').select('local_id')
  if (error) throw error
  return data.map((linha) => linha.local_id)
}

/** Marca ou desmarca o "já peguei" de quem entrou. Marcar de novo não dá erro. */
export async function marcarEncontrado(
  cliente: ClienteSupabase,
  localId: string,
  encontrado: boolean,
): Promise<void> {
  const { error } = encontrado
    ? await cliente
        .from('encontrados')
        .upsert({ local_id: localId }, { onConflict: 'user_id,local_id', ignoreDuplicates: true })
    : await cliente.from('encontrados').delete().eq('local_id', localId)
  if (error) throw error
}

/** As pautas (ideias de vídeo): só o admin lê; para os outros, a lista vem vazia (RLS). */
export async function listarPautas(cliente: ClienteSupabase): Promise<Pauta[]> {
  const { data, error } = await cliente.from('pautas').select('local_id, texto')
  if (error) throw error
  return data
}

/** Grava a pauta de um local; sem texto, apaga (vazio é "sem pauta"). */
export async function salvarPauta(
  cliente: ClienteSupabase,
  localId: string,
  texto: string | null,
): Promise<void> {
  const { error } = texto
    ? await cliente.from('pautas').upsert({ local_id: localId, texto })
    : await cliente.from('pautas').delete().eq('local_id', localId)
  if (error) throw error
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
