import { lerRespostaDaLive, type RespostaDaLive } from '../../lib/live'
import type { ClienteSupabase } from '../../lib/supabase'
import { DURACAO_DA_URL_EM_SEGUNDOS } from '../prints/api'
import type { Database } from '../../types/database'

// Sobreposição para o OBS (US-17, ADR-0008). A linha de `sobreposicoes` é só do dono (RLS);
// a página no OBS, sem login, lê o local da live pela função `local_na_live`, com a chave, e
// pede ao Storage a URL do primeiro print (#93), que já é público (ADR-0009).

/** A chave do link e o local que está na live agora (nulo: nenhum). */
export type Sobreposicao = Pick<
  Database['public']['Tables']['sobreposicoes']['Row'],
  'chave' | 'local_id'
>

/** A linha do usuário, ou `null` se ele ainda não criou o link. */
export async function lerSobreposicao(cliente: ClienteSupabase): Promise<Sobreposicao | null> {
  const { data, error } = await cliente
    .from('sobreposicoes')
    .select('chave, local_id')
    .maybeSingle()
  if (error) throw error
  return data
}

/**
 * Cria o link ou troca a chave (o link antigo para de funcionar na hora). A chave sai do
 * banco: o navegador não escolhe. Devolve a chave nova.
 */
export async function novaChaveDaLive(cliente: ClienteSupabase): Promise<string> {
  const { data, error } = await cliente.rpc('nova_chave_da_live')
  if (error) throw error
  return data
}

/** Põe um local na live, ou tira (`null`). Um local de outra conta, o banco recusa. */
export async function mostrarNaLive(
  cliente: ClienteSupabase,
  donoId: string,
  localId: string | null,
): Promise<Sobreposicao> {
  const { data, error } = await cliente
    .from('sobreposicoes')
    .update({ local_id: localId })
    .eq('owner_id', donoId)
    .select('chave, local_id')
    .single()
  if (error) throw error
  return data
}

/** O que a página no OBS mostra (sem login): o local da live do dono desta chave. */
export async function lerLocalNaLive(
  cliente: ClienteSupabase,
  chave: string,
): Promise<RespostaDaLive> {
  const { data, error } = await cliente.rpc('local_na_live', { chave })
  if (error) throw error
  return lerRespostaDaLive(data)
}

/** URL assinada do print da live (#93): vale 1 hora, como no app. O bucket é privado (ADR-0005). */
export async function urlDoPrintDaLive(cliente: ClienteSupabase, caminho: string): Promise<string> {
  const { data, error } = await cliente.storage
    .from('prints')
    .createSignedUrl(caminho, DURACAO_DA_URL_EM_SEGUNDOS)
  if (error) throw error
  return data.signedUrl
}
