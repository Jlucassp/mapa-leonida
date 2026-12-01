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
