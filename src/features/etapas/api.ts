import {
  acharSequencia,
  mesmaOrdem,
  montarSequencias,
  nomeComparavel,
  ordemNova,
  type LinhaDaEtapa,
  type LinhaDaSequencia,
  type PedidoDeEtapa,
  type Sequencia,
} from '../../lib/etapas'
import type { ClienteSupabase } from '../../lib/supabase'

// Etapas (#95, US-27). Todos leem as sequências e as etapas; só o admin grava: quem garante é a
// RLS do banco (ADR-0009), não um filtro aqui.

export type DadosDasEtapas = { sequencias: LinhaDaSequencia[]; etapas: LinhaDaEtapa[] }

/** O Supabase devolve no máximo 1000 linhas por pedido: as etapas vêm em páginas. */
const PAGINA = 1000

export async function listarSequencias(cliente: ClienteSupabase): Promise<LinhaDaSequencia[]> {
  const { data, error } = await cliente.from('sequencias').select('id, nome').order('nome')
  if (error) throw error
  return data
}

export async function listarEtapas(cliente: ClienteSupabase): Promise<LinhaDaEtapa[]> {
  const todas: LinhaDaEtapa[] = []
  for (let inicio = 0; ; inicio += PAGINA) {
    const { data, error } = await cliente
      .from('etapas')
      .select('sequencia_id, local_id, ordem')
      .order('sequencia_id')
      .order('ordem')
      .order('local_id')
      .range(inicio, inicio + PAGINA - 1)
    if (error) throw error
    todas.push(...data)
    if (data.length < PAGINA) return todas
  }
}

export async function listarDadosDasEtapas(cliente: ClienteSupabase): Promise<DadosDasEtapas> {
  const [sequencias, etapas] = await Promise.all([listarSequencias(cliente), listarEtapas(cliente)])
  return { sequencias, etapas }
}

/** Código do Postgres para "já existe" (o nome repetido da sequência). */
const JA_EXISTE = '23505'

/**
 * A sequência com esse nome: a que já existe ou uma nova. Se outra aba criou uma com o mesmo
 * nome (o banco recusa o repetido), usa a de lá.
 */
async function sequenciaDoNome(
  cliente: ClienteSupabase,
  nome: string,
  sequencias: readonly Sequencia[],
): Promise<{ id: string; locais: readonly string[] }> {
  const existente = acharSequencia(nome, sequencias)
  if (existente) return existente
  const { data, error } = await cliente.from('sequencias').insert({ nome }).select('id').single()
  if (!error) return { id: data.id, locais: [] }
  if (error.code !== JA_EXISTE) throw error
  const procurado = nomeComparavel(nome)
  const outra = (await listarSequencias(cliente)).find(
    (sequencia) => nomeComparavel(sequencia.nome) === procurado,
  )
  if (!outra) throw error
  const { data: etapas, error: erroNasEtapas } = await cliente
    .from('etapas')
    .select('local_id')
    .eq('sequencia_id', outra.id)
    .order('ordem')
  if (erroNasEtapas) throw erroNasEtapas
  return { id: outra.id, locais: etapas.map((etapa) => etapa.local_id) }
}

/**
 * Grava as etapas de um local (só o admin): põe nas sequências pedidas, na posição pedida (a
 * sequência nova é criada), e tira das que não estão mais no pedido (a que fica vazia o banco
 * apaga). Cada sequência que muda é regravada inteira num pedido só (upsert), na ordem nova.
 * Sem mudança, não manda nada.
 */
export async function salvarEtapasDoLocal(
  cliente: ClienteSupabase,
  localId: string,
  pedidos: readonly PedidoDeEtapa[],
  sequencias: readonly Sequencia[],
): Promise<void> {
  const ficam = new Set<string>()
  for (const pedido of pedidos) {
    if (pedido.nome === '') continue
    const sequencia = await sequenciaDoNome(cliente, pedido.nome, sequencias)
    if (ficam.has(sequencia.id)) continue // o mesmo nome duas vezes: vale o primeiro
    ficam.add(sequencia.id)
    const ordem = ordemNova(sequencia.locais, localId, pedido.posicao)
    if (mesmaOrdem(ordem, sequencia.locais)) continue
    const { error } = await cliente.from('etapas').upsert(
      ordem.map((id, indice) => ({ sequencia_id: sequencia.id, local_id: id, ordem: indice })),
      { onConflict: 'sequencia_id,local_id' },
    )
    if (error) throw error
  }
  for (const sequencia of sequencias) {
    if (ficam.has(sequencia.id) || !sequencia.locais.includes(localId)) continue
    const { error } = await cliente
      .from('etapas')
      .delete()
      .eq('sequencia_id', sequencia.id)
      .eq('local_id', localId)
    if (error) throw error
  }
}

/**
 * Importar (#95): grava as sequências do arquivo, cada uma com os ids dos locais na ordem. A que
 * já existe (pelo nome) ganha no fim os locais que ainda não tem; a que não existe é criada.
 */
export async function importarSequencias(
  cliente: ClienteSupabase,
  pedidas: readonly { nome: string; locais: readonly string[] }[],
): Promise<void> {
  if (pedidas.length === 0) return
  const { sequencias, etapas } = await listarDadosDasEtapas(cliente)
  const existentes = montarSequencias(
    sequencias,
    etapas,
    new Set(etapas.map((etapa) => etapa.local_id)),
  )
  for (const pedida of pedidas) {
    const sequencia = await sequenciaDoNome(cliente, pedida.nome, existentes)
    const ordem = [
      ...sequencia.locais,
      ...pedida.locais.filter((id) => !sequencia.locais.includes(id)),
    ]
    if (mesmaOrdem(ordem, sequencia.locais)) continue
    const { error } = await cliente.from('etapas').upsert(
      ordem.map((id, indice) => ({ sequencia_id: sequencia.id, local_id: id, ordem: indice })),
      { onConflict: 'sequencia_id,local_id' },
    )
    if (error) throw error
  }
}
