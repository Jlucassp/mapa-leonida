import type { ClienteSupabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import { extensaoDoTipo, type PrintPronto } from './comprimir'

export type Print = Database['public']['Tables']['prints']['Row']
/** Um print com a URL assinada para mostrar (nula se o Storage não assinou). */
export type PrintComUrl = Print & { url: string | null }

const BUCKET = 'prints'
/** URL assinada (bucket privado, ADR-0005; qualquer um pede, ADR-0009): vale 1 hora. */
export const DURACAO_DA_URL_EM_SEGUNDOS = 60 * 60

/** Os prints de um local, na ordem, cada um com a URL assinada. */
export async function listarPrints(
  cliente: ClienteSupabase,
  localId: string,
): Promise<PrintComUrl[]> {
  const { data, error } = await cliente
    .from('prints')
    .select('*')
    .eq('local_id', localId)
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

/**
 * Envia um print: primeiro o arquivo, em `{owner_id}/{local_id}/{uuid}.webp` (o banco e o
 * Storage conferem a pasta, que é a do dono do local, mesmo quando quem envia é o admin),
 * depois a linha em `prints`. Se a linha for recusada (o 11º print, por exemplo), apaga o
 * arquivo para não sobrar arquivo sem linha.
 */
export async function enviarPrint(
  cliente: ClienteSupabase,
  local: { id: string; owner_id: string },
  print: PrintPronto,
  ordem: number,
): Promise<Print> {
  const caminho = `${local.owner_id}/${local.id}/${crypto.randomUUID()}.${extensaoDoTipo(print.tipo)}`
  const arquivos = cliente.storage.from(BUCKET)
  // ArrayBuffer (e não Blob): vai como o próprio arquivo, com o tipo certo no cabeçalho.
  const { error: erroNoArquivo } = await arquivos.upload(caminho, await print.blob.arrayBuffer(), {
    contentType: print.tipo,
    upsert: false,
  })
  if (erroNoArquivo) throw erroNoArquivo

  const { data, error } = await cliente
    .from('prints')
    .insert({
      local_id: local.id,
      owner_id: local.owner_id,
      caminho,
      largura: print.largura,
      altura: print.altura,
      ordem,
    })
    .select()
    .single()
  if (error) {
    await arquivos.remove([caminho])
    throw error
  }
  return data
}

/**
 * Remove um print (RF-22): primeiro o arquivo, depois a linha, como ao excluir um local
 * (docs/04-modelo-de-dados.md). Se falhar no meio, o print continua na lista e dá para
 * tentar de novo.
 */
export async function removerPrint(
  cliente: ClienteSupabase,
  print: Pick<Print, 'id' | 'caminho'>,
): Promise<void> {
  const { error: erroNoArquivo } = await cliente.storage.from(BUCKET).remove([print.caminho])
  if (erroNoArquivo) throw erroNoArquivo
  const { error } = await cliente.from('prints').delete().eq('id', print.id)
  if (error) throw error
}

/** O que o formulário pede ao salvar: prints novos e os que saem. */
export type MudancasDosPrints = {
  novos: readonly PrintPronto[]
  removidos: readonly Pick<Print, 'id' | 'caminho'>[]
}

export type ResultadoDosPrints = { falhasAoEnviar: number; falhasAoRemover: number }

/**
 * Aplica as mudanças de prints de um local já salvo, um de cada vez: primeiro remove (abre
 * vaga para os novos, dentro do limite de 10), depois envia. Conta as falhas em vez de
 * parar: o local já foi salvo, e o resto dos prints não precisa esperar.
 */
export async function sincronizarPrints(
  cliente: ClienteSupabase,
  local: { id: string; owner_id: string },
  { novos, removidos }: MudancasDosPrints,
  ordemInicial: number,
  aoProgresso: (feitos: number, total: number) => void = () => {},
): Promise<ResultadoDosPrints> {
  const total = removidos.length + novos.length
  const resultado: ResultadoDosPrints = { falhasAoEnviar: 0, falhasAoRemover: 0 }
  let feitos = 0
  for (const print of removidos) {
    aoProgresso(feitos, total)
    try {
      await removerPrint(cliente, print)
    } catch {
      resultado.falhasAoRemover += 1
    }
    feitos += 1
  }
  for (const [indice, print] of novos.entries()) {
    aoProgresso(feitos, total)
    try {
      await enviarPrint(cliente, local, print, ordemInicial + indice)
    } catch {
      resultado.falhasAoEnviar += 1
    }
    feitos += 1
  }
  return resultado
}

/**
 * Aviso para o detalhe quando algum print não foi (ou não saiu); `null` se deu tudo certo.
 * `outras`: o que mais não foi salvo junto com o local (a pauta, o "já peguei", #80).
 */
export function mensagemDosPrints(
  { falhasAoEnviar, falhasAoRemover }: ResultadoDosPrints,
  outras: readonly string[] = [],
): string | null {
  const partes: string[] = []
  if (falhasAoEnviar > 0) {
    partes.push(
      falhasAoEnviar === 1
        ? '1 print não foi enviado'
        : `${falhasAoEnviar} prints não foram enviados`,
    )
  }
  if (falhasAoRemover > 0) {
    partes.push(
      falhasAoRemover === 1
        ? '1 print não foi removido'
        : `${falhasAoRemover} prints não foram removidos`,
    )
  }
  partes.push(...outras)
  if (partes.length === 0) return null
  return `O local foi salvo, mas ${partes.join(' e ')}. Confira a internet e tente de novo em Editar.`
}
