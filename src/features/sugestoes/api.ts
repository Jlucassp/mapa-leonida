// Sugestões (US-22, ADR-0009): o usuário padrão manda; o admin aprova, recusa ou resolve.
// Nada da sugestão aparece no mapa antes de aprovar: os prints dela ficam no bucket privado
// "sugestoes" (só o autor e o admin veem) e só vão para o bucket "prints" ao aprovar.
import type { ClienteSupabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import type { LinhaDoLocal } from '../locais/api'
import { extensaoDoTipo, type PrintPronto } from '../prints/comprimir'
import type { DadosSugeridos, Sugestao } from './dados'

export type PrintSugerido = Database['public']['Tables']['prints_sugeridos']['Row']
/** Um print da sugestão com a URL assinada para o admin ver (nula se não assinou). */
export type PrintSugeridoComUrl = PrintSugerido & { url: string | null }

/** O que o usuário manda: um local novo, uma mudança num local ou um problema. */
export type NovaSugestao =
  | { tipo: 'novo'; dados: DadosSugeridos }
  | { tipo: 'mudanca'; local_id: string; dados: DadosSugeridos }
  | { tipo: 'problema'; local_id: string; texto: string }

const BUCKET = 'sugestoes'
const BUCKET_DOS_PRINTS = 'prints'
/** Como os prints do mapa: a URL assinada vale 1 hora. */
const DURACAO_DA_URL_EM_SEGUNDOS = 60 * 60

/**
 * As sugestões que quem entrou pode ver, as mais novas primeiro: o usuário padrão recebe
 * só as dele; o admin, todas (quem garante é a RLS).
 */
export async function listarSugestoes(cliente: ClienteSupabase): Promise<Sugestao[]> {
  const { data, error } = await cliente
    .from('sugestoes')
    .select('*')
    .order('criado_em', { ascending: false })
  if (error) throw error
  return data
}

/** Os prints de uma sugestão, na ordem, cada um com a URL assinada (bucket privado). */
export async function listarPrintsSugeridos(
  cliente: ClienteSupabase,
  sugestaoId: string,
): Promise<PrintSugeridoComUrl[]> {
  const { data, error } = await cliente
    .from('prints_sugeridos')
    .select('*')
    .eq('sugestao_id', sugestaoId)
    .order('ordem')
    .order('criado_em')
  if (error) throw error
  if (data.length === 0) return []
  const { data: assinadas, error: erroAoAssinar } = await cliente.storage
    .from(BUCKET)
    .createSignedUrls(
      data.map((print) => print.caminho),
      DURACAO_DA_URL_EM_SEGUNDOS,
    )
  if (erroAoAssinar) throw erroAoAssinar
  const urlPorCaminho = new Map(assinadas.map((assinada) => [assinada.path, assinada.signedUrl]))
  return data.map((print) => ({ ...print, url: urlPorCaminho.get(print.caminho) ?? null }))
}

/** A linha de `sugestoes`: o problema leva só o texto; o local novo, só os dados. */
function paraALinha(nova: NovaSugestao): Database['public']['Tables']['sugestoes']['Insert'] {
  switch (nova.tipo) {
    case 'problema':
      return { tipo: nova.tipo, local_id: nova.local_id, texto: nova.texto }
    case 'mudanca':
      return { tipo: nova.tipo, local_id: nova.local_id, dados: nova.dados }
    case 'novo':
      return { tipo: nova.tipo, dados: nova.dados }
  }
}

export type ResultadoDoEnvio = { sugestao: Sugestao; falhasDosPrints: number }

/**
 * Manda uma sugestão: primeiro a linha, depois cada print (arquivo em
 * `{autor}/{sugestao}/{uuid}.webp` e a linha em `prints_sugeridos`). Um print que falhar não
 * desfaz a sugestão: conta a falha e segue.
 */
export async function enviarSugestao(
  cliente: ClienteSupabase,
  nova: NovaSugestao,
  prints: readonly PrintPronto[] = [],
  aoProgresso: (feitos: number, total: number) => void = () => {},
): Promise<ResultadoDoEnvio> {
  const { data: sugestao, error } = await cliente
    .from('sugestoes')
    .insert(paraALinha(nova))
    .select()
    .single()
  if (error) throw error

  let falhasDosPrints = 0
  for (const [ordem, print] of prints.entries()) {
    aoProgresso(ordem, prints.length)
    try {
      await enviarPrintSugerido(cliente, sugestao, print, ordem)
    } catch {
      falhasDosPrints += 1
    }
  }
  return { sugestao, falhasDosPrints }
}

async function enviarPrintSugerido(
  cliente: ClienteSupabase,
  sugestao: Pick<Sugestao, 'id' | 'autor_id'>,
  print: PrintPronto,
  ordem: number,
): Promise<void> {
  const caminho = `${sugestao.autor_id}/${sugestao.id}/${crypto.randomUUID()}.${extensaoDoTipo(print.tipo)}`
  const arquivos = cliente.storage.from(BUCKET)
  const { error: erroNoArquivo } = await arquivos.upload(caminho, await print.blob.arrayBuffer(), {
    contentType: print.tipo,
    upsert: false,
  })
  if (erroNoArquivo) throw erroNoArquivo
  const { error } = await cliente.from('prints_sugeridos').insert({
    sugestao_id: sugestao.id,
    caminho,
    largura: print.largura,
    altura: print.altura,
    ordem,
  })
  if (error) {
    await arquivos.remove([caminho]) // não sobra arquivo sem linha
    throw error
  }
}

/** A extensão do arquivo (`webp`, `jpg`, `png`), para o caminho no bucket do mapa. */
function extensao(caminho: string): string {
  return /\.([a-z0-9]+)$/i.exec(caminho)?.[1] ?? 'webp'
}

/**
 * Depois que o local foi criado (local novo) ou alterado (mudança): marca a sugestão como
 * aprovada, com o local, e passa os prints dela para o local. Cada print é baixado do bucket
 * "sugestoes", enviado para a pasta do local no bucket "prints" (com a linha em `prints`) e
 * só então apagado da sugestão. Um print que falhar fica na sugestão e conta como falha.
 */
export async function concluirAprovacao(
  cliente: ClienteSupabase,
  sugestao: Pick<Sugestao, 'id'>,
  local: Pick<LinhaDoLocal, 'id' | 'owner_id'>,
): Promise<{ falhasDosPrints: number }> {
  const { error: erroAoAprovar } = await cliente
    .from('sugestoes')
    .update({ situacao: 'aprovada', local_id: local.id })
    .eq('id', sugestao.id)
  if (erroAoAprovar) throw erroAoAprovar

  const { data: prints, error: erroNosPrints } = await cliente
    .from('prints_sugeridos')
    .select('*')
    .eq('sugestao_id', sugestao.id)
    .order('ordem')
  if (erroNosPrints) throw erroNosPrints
  if (prints.length === 0) return { falhasDosPrints: 0 }

  // Os prints da sugestão entram depois dos que o local já tem.
  const { data: ultimos, error: erroNaOrdem } = await cliente
    .from('prints')
    .select('ordem')
    .eq('local_id', local.id)
    .order('ordem', { ascending: false })
    .limit(1)
  if (erroNaOrdem) throw erroNaOrdem
  const ordemInicial = (ultimos[0]?.ordem ?? -1) + 1

  let falhasDosPrints = 0
  for (const [indice, print] of prints.entries()) {
    try {
      await copiarParaOLocal(cliente, print, local, ordemInicial + indice)
    } catch {
      falhasDosPrints += 1
      continue
    }
    // Já está no local: apagar da sugestão é arrumação (se falhar, só sobra o arquivo lá).
    await cliente.storage.from(BUCKET).remove([print.caminho])
    await cliente.from('prints_sugeridos').delete().eq('id', print.id)
  }
  return { falhasDosPrints }
}

async function copiarParaOLocal(
  cliente: ClienteSupabase,
  print: PrintSugerido,
  local: Pick<LinhaDoLocal, 'id' | 'owner_id'>,
  ordem: number,
): Promise<void> {
  const { data: arquivo, error: erroAoBaixar } = await cliente.storage
    .from(BUCKET)
    .download(print.caminho)
  if (erroAoBaixar) throw erroAoBaixar
  const caminho = `${local.owner_id}/${local.id}/${crypto.randomUUID()}.${extensao(print.caminho)}`
  const destino = cliente.storage.from(BUCKET_DOS_PRINTS)
  const { error: erroAoEnviar } = await destino.upload(caminho, await arquivo.arrayBuffer(), {
    contentType: arquivo.type || 'image/webp',
    upsert: false,
  })
  if (erroAoEnviar) throw erroAoEnviar
  const { error } = await cliente.from('prints').insert({
    local_id: local.id,
    owner_id: local.owner_id,
    caminho,
    largura: print.largura,
    altura: print.altura,
    ordem,
  })
  if (error) {
    await destino.remove([caminho])
    throw error
  }
}

/**
 * Recusar: apaga os arquivos da sugestão e depois a sugestão (as linhas dos prints saem em
 * cascata). Se os arquivos não saírem, a sugestão fica, e dá para tentar de novo.
 */
export async function recusarSugestao(
  cliente: ClienteSupabase,
  sugestao: Pick<Sugestao, 'id'>,
): Promise<void> {
  const { data: prints, error: erroNosPrints } = await cliente
    .from('prints_sugeridos')
    .select('caminho')
    .eq('sugestao_id', sugestao.id)
  if (erroNosPrints) throw erroNosPrints
  if (prints.length > 0) {
    const { error: erroAoApagar } = await cliente.storage
      .from(BUCKET)
      .remove(prints.map((print) => print.caminho))
    if (erroAoApagar) throw erroAoApagar
  }
  const { error } = await cliente.from('sugestoes').delete().eq('id', sugestao.id)
  if (error) throw error
}

/** Problema relatado: o admin marca como resolvido. */
export async function resolverProblema(
  cliente: ClienteSupabase,
  sugestao: Pick<Sugestao, 'id'>,
): Promise<void> {
  const { error } = await cliente
    .from('sugestoes')
    .update({ situacao: 'resolvida' })
    .eq('id', sugestao.id)
  if (error) throw error
}
