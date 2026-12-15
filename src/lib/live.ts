import { z } from 'zod/mini'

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
})

/** O que a sobreposição mostra: nome, tipo, região, itens e a posição (para o mapinha). */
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

/** Itens que cabem na sobreposição; o resto vira "e mais N". */
export const ITENS_NA_LIVE = 5

/** Os primeiros itens e quantos ficaram de fora. */
export function itensDaLive(itens: readonly string[]): { mostrar: string[]; deFora: number } {
  return {
    mostrar: itens.slice(0, ITENS_NA_LIVE),
    deFora: Math.max(0, itens.length - ITENS_NA_LIVE),
  }
}
