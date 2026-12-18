import type { Database } from '../types/database'

// Etapas (#95, US-27): uma sequência com nome liga vários locais numa ordem; cada local é uma
// etapa. Aqui, só as contas (sem banco): montar as sequências, achar as etapas de um local, o
// que o formulário mostra e a ordem nova de uma sequência. O modelo está em
// docs/04-modelo-de-dados.md.

type Tabelas = Database['public']['Tables']
export type LinhaDaSequencia = Pick<Tabelas['sequencias']['Row'], 'id' | 'nome'>
export type LinhaDaEtapa = Pick<Tabelas['etapas']['Row'], 'sequencia_id' | 'local_id' | 'ordem'>

/** Uma sequência com os ids dos locais, na ordem das etapas. */
export type Sequencia = { id: string; nome: string; locais: readonly string[] }

/** Limites do formulário: o nome (como no banco) e em quantas sequências um local entra. */
export const LIMITES_DAS_ETAPAS = { nome: 120, porLocal: 10 } as const

/** O nome como o banco compara (`lower(btrim(nome))`): sem espaços nas pontas, em minúsculas. */
export function nomeComparavel(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR')
}

/**
 * As sequências com os locais em ordem, por nome (pt-BR). Só entram os locais da lista (um que
 * acabou de ser excluído some antes de a consulta voltar); a sequência sem nenhum fica de fora.
 */
export function montarSequencias(
  sequencias: readonly LinhaDaSequencia[],
  etapas: readonly LinhaDaEtapa[],
  locaisExistentes: ReadonlySet<string>,
): Sequencia[] {
  const emOrdem = [...etapas].sort(
    (a, b) => a.ordem - b.ordem || a.local_id.localeCompare(b.local_id),
  )
  return sequencias
    .map((sequencia) => ({
      id: sequencia.id,
      nome: sequencia.nome,
      locais: emOrdem
        .filter(
          (etapa) => etapa.sequencia_id === sequencia.id && locaisExistentes.has(etapa.local_id),
        )
        .map((etapa) => etapa.local_id),
    }))
    .filter((sequencia) => sequencia.locais.length > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** A sequência com esse nome (sem diferença de maiúsculas nem de espaços nas pontas). */
export function acharSequencia(
  nome: string,
  sequencias: readonly Sequencia[],
): Sequencia | undefined {
  const procurado = nomeComparavel(nome)
  return procurado === ''
    ? undefined
    : sequencias.find((sequencia) => nomeComparavel(sequencia.nome) === procurado)
}

/** Um vizinho do local na sequência: o id (para abrir o cartão) e o nome (para o botão). */
export type Vizinho = { id: string; nome: string }

/** A faixa do cartão: "Letal por Natureza · 1 de 3", com a etapa de antes e a de depois. */
export type EtapaDoLocal = {
  sequenciaId: string
  nome: string
  /** De 1 em diante. */
  posicao: number
  total: number
  anterior: Vizinho | null
  proxima: Vizinho | null
}

/** As etapas de um local, uma por sequência em que ele está (na ordem dos nomes). */
export function etapasDoLocal(
  localId: string,
  sequencias: readonly Sequencia[],
  nomesDosLocais: ReadonlyMap<string, string>,
): EtapaDoLocal[] {
  const vizinho = (id: string | undefined): Vizinho | null =>
    id === undefined ? null : { id, nome: nomesDosLocais.get(id) ?? 'Local sem nome' }
  return sequencias.flatMap((sequencia) => {
    const indice = sequencia.locais.indexOf(localId)
    if (indice < 0) return []
    return [
      {
        sequenciaId: sequencia.id,
        nome: sequencia.nome,
        posicao: indice + 1,
        total: sequencia.locais.length,
        anterior: vizinho(sequencia.locais[indice - 1]),
        proxima: vizinho(sequencia.locais[indice + 1]),
      },
    ]
  })
}

/**
 * Uma linha do campo "Etapas" do formulário: o nome da sequência (uma que existe ou uma nova) e a
 * posição, como o `<select>` guarda: '' é "no fim"; '1', '2'… é a etapa, antes de quem está lá.
 */
export type CampoDaEtapa = { nome: string; posicao: string }

/** As linhas do formulário de um local salvo: as sequências em que ele está e onde. */
export function camposDasEtapas(localId: string, sequencias: readonly Sequencia[]): CampoDaEtapa[] {
  return sequencias.flatMap((sequencia) => {
    const indice = sequencia.locais.indexOf(localId)
    if (indice < 0) return []
    const ultima = indice === sequencia.locais.length - 1
    return [{ nome: sequencia.nome, posicao: ultima ? '' : String(indice + 1) }]
  })
}

/** Uma opção do campo Posição: "Etapa 2, antes de “Biblioteca”" ou "Etapa 3, no fim". */
export type OpcaoDePosicao = { valor: string; texto: string }

/**
 * As posições possíveis do local na sequência com esse nome: antes de cada um dos outros, ou no
 * fim. Numa sequência nova (ou sem nome ainda), só "Etapa 1".
 */
export function opcoesDePosicao(
  nome: string,
  localId: string | null,
  sequencias: readonly Sequencia[],
  nomesDosLocais: ReadonlyMap<string, string>,
): OpcaoDePosicao[] {
  const outros = (acharSequencia(nome, sequencias)?.locais ?? []).filter((id) => id !== localId)
  const antes = outros.map((id, indice) => ({
    valor: String(indice + 1),
    texto: `Etapa ${indice + 1}, antes de “${nomesDosLocais.get(id) ?? 'Local sem nome'}”`,
  }))
  const fim = outros.length === 0 ? '' : ', no fim'
  return [...antes, { valor: '', texto: `Etapa ${outros.length + 1}${fim}` }]
}

/** O que o formulário pede para gravar: a sequência pelo nome e a posição (null = no fim). */
export type PedidoDeEtapa = { nome: string; posicao: number | null }

export function pedidosDasEtapas(campos: readonly CampoDaEtapa[]): PedidoDeEtapa[] {
  return campos.map((campo) => {
    const posicao = Number.parseInt(campo.posicao, 10)
    return { nome: campo.nome.trim(), posicao: Number.isFinite(posicao) ? posicao : null }
  })
}

/**
 * A ordem da sequência com o local na posição pedida (de 1 em diante; null ou além do fim, no
 * fim). Os outros ficam na ordem em que estavam.
 */
export function ordemNova(
  locais: readonly string[],
  localId: string,
  posicao: number | null,
): string[] {
  const outros = locais.filter((id) => id !== localId)
  const indice =
    posicao === null ? outros.length : Math.max(0, Math.min(outros.length, posicao - 1))
  return [...outros.slice(0, indice), localId, ...outros.slice(indice)]
}

/** As duas listas têm os mesmos locais na mesma ordem? */
export function mesmaOrdem(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, indice) => id === b[indice])
}
