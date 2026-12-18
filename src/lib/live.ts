import { z } from 'zod/mini'
import { etiquetasDosItens, type Etiqueta } from './itens'

// Sobreposição para o OBS (US-17, ADR-0008): o link leva a chave secreta no fragmento (#),
// que o navegador não manda para o servidor nem em `Referer`; a página lê o local da live
// com a função `local_na_live` do banco (docs/04-modelo-de-dados.md).

/** Endereço da página da sobreposição, no mesmo site do app. */
export const PAGINA_DA_LIVE = '/obs.html'

/** De quanto em quanto tempo a sobreposição pergunta ao banco qual é o local da live. */
export const INTERVALO_DA_LIVE_MS = 5000

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** O link que vai no OBS: `https://…/obs.html#chave=<uuid>`. */
export function linkDaLive(origem: string, chave: string): string {
  return `${origem}${PAGINA_DA_LIVE}#chave=${chave}`
}

/** A chave do fragmento (`#chave=<uuid>`), ou `null` se faltar ou não for um uuid. */
export function chaveDoEndereco(fragmento: string): string | null {
  const chave = new URLSearchParams(fragmento.replace(/^#/, '')).get('chave')?.trim() ?? ''
  return UUID.test(chave) ? chave.toLowerCase() : null
}

const esquemaDoLocal = z.object({
  nome: z.string(),
  regiao: z.nullable(z.string()),
  itens: z.array(z.string()),
  x: z.nullable(z.number()),
  y: z.nullable(z.number()),
  // `icone` é o do pino, como no app: o da classe do local, se ela tiver um (#72), ou o do tipo.
  tipo: z.object({ nome: z.string(), cor: z.string(), icone: z.string() }),
  // O primeiro print (#93), para aparecer ao lado do texto: o caminho no Storage e as medidas.
  // Opcional: um banco ainda sem a migração da #93 não manda, e a live segue sem print.
  print: z.optional(
    z.nullable(
      z.object({
        caminho: z.string(),
        largura: z.nullable(z.number()),
        altura: z.nullable(z.number()),
      }),
    ),
  ),
})

/** O que a sobreposição mostra: nome, tipo, região, itens, a posição (para o mapinha) e o print. */
export type LocalNaLive = z.infer<typeof esquemaDoLocal>

/**
 * Resposta de `local_na_live`: o local; nenhum local na live (a sobreposição some); ou o
 * link não vale mais (trocado no app).
 */
export type RespostaDaLive =
  { tipo: 'local'; local: LocalNaLive } | { tipo: 'vazio' } | { tipo: 'link-invalido' }

const esquemaDaResposta = z.nullable(z.object({ local: z.nullable(esquemaDoLocal) }))

/** Confere o JSON que o banco devolveu. Formato inesperado: erro (como uma falha de rede). */
export function lerRespostaDaLive(json: unknown): RespostaDaLive {
  const resposta = esquemaDaResposta.parse(json)
  if (resposta === null) return { tipo: 'link-invalido' }
  return resposta.local === null ? { tipo: 'vazio' } : { tipo: 'local', local: resposta.local }
}

/** Etiquetas que cabem na sobreposição (#93); o resto vira "e mais N". */
export const ITENS_NA_LIVE = 5
/** Com o print ao lado, o texto fica mais estreito: cabem menos. */
export const ITENS_NA_LIVE_COM_PRINT = 3

/** O print fica à direita do texto (#93): no máximo da altura do mapinha e desta largura. */
export const ALTURA_DO_PRINT_NA_LIVE = 164
export const LARGURA_MAXIMA_DO_PRINT_NA_LIVE = 180

/**
 * O tamanho do print na live, em pixels: inteiro, sem cortar, da altura do mapinha (ou mais
 * baixo, se for largo) e até a largura máxima. Sem as medidas, conta como 16:9.
 */
export function tamanhoDoPrintNaLive(
  largura: number | null,
  altura: number | null,
): { width: number; height: number } {
  const proporcao = largura && altura ? largura / altura : 16 / 9
  const comLargura = Math.min(LARGURA_MAXIMA_DO_PRINT_NA_LIVE, ALTURA_DO_PRINT_NA_LIVE * proporcao)
  return { width: Math.round(comLargura), height: Math.round(comLargura / proporcao) }
}

/** As primeiras etiquetas dos itens (os repetidos juntos, "×2") e quantas ficaram de fora. */
export function etiquetasDaLive(
  itens: readonly string[],
  comPrint: boolean,
): { mostrar: Etiqueta[]; deFora: number } {
  const todas = etiquetasDosItens(itens)
  const cabem = comPrint ? ITENS_NA_LIVE_COM_PRINT : ITENS_NA_LIVE
  return { mostrar: todas.slice(0, cabem), deFora: Math.max(0, todas.length - cabem) }
}
