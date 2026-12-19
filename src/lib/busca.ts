import { lerCaracteristicas, textosDasCaracteristicas } from './caracteristicas'
import { maeDaClasse, type Classe } from './classes'

// Busca (US-11, RF-31): sem diferenciar acentos e maiúsculas, em nome, região, itens, como
// chegar e pauta, no nome da classe e no da classe-mãe (US-18, RF-61, #79) e nas
// características (títulos, textos e etiquetas, #97). Tudo em memória: poucos milhares de
// locais cabem (docs/03-arquitetura.md).

/** Campos em que a busca procura. */
export type LocalBuscavel = {
  nome: string
  regiao: string | null
  itens: readonly string[]
  detalhes: string | null
  pauta: string | null
  classe_id?: string | null
  /** As características (#97), como vêm do banco (JSON). */
  caracteristicas?: unknown
}

/** As classes por id, para a busca achar "coupé" ou "distintos" (a mãe dos Retrôs). */
export type ClassesPorId = ReadonlyMap<string, Pick<Classe, 'pai_id' | 'nome'>>

const SEM_CLASSES: ClassesPorId = new Map()

/** "Pístola  VICE" → "pistola vice": sem acentos, minúsculas, espaços simples. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\s+/g, ' ')
    .trim()
}

function textoDoLocal(local: LocalBuscavel, classes: ClassesPorId): string {
  const classe = local.classe_id ? classes.get(local.classe_id) : undefined
  const mae = maeDaClasse(classe, classes)
  return normalizar(
    [
      local.nome,
      local.regiao ?? '',
      ...local.itens,
      local.detalhes ?? '',
      local.pauta ?? '',
      mae?.nome ?? '',
      classe?.nome ?? '',
      ...textosDasCaracteristicas(lerCaracteristicas(local.caracteristicas)),
    ].join('\n'),
  )
}

/**
 * Os locais que têm todas as palavras da busca ("pistola vice" acha o local que tem as duas,
 * em qualquer campo). Busca vazia devolve todos, na mesma ordem.
 */
export function buscarLocais<T extends LocalBuscavel>(
  locais: readonly T[],
  busca: string,
  classes: ClassesPorId = SEM_CLASSES,
): T[] {
  const palavras = normalizar(busca).split(' ').filter(Boolean)
  if (palavras.length === 0) return [...locais]
  return locais.filter((local) => {
    const texto = textoDoLocal(local, classes)
    return palavras.every((palavra) => texto.includes(palavra))
  })
}

// Filtros (US-12, RF-32 e RF-33; filtro por classe da barra lateral, US-23, #81): combinam com
// a busca. O que some do mapa é guardado por "chave": a classe do local (de qualquer nível) ou,
// sem classe, a categoria. Esconder uma classe-mãe é esconder ela e as subclasses; esconder a
// categoria inteira é esconder as chaves de todas as classes dela e a dos locais sem classe.

/**
 * O que a lista e o mapa mostram: a busca, as chaves escondidas (`ocultos`, de
 * `chaveDaClasse` e `chaveDaCategoria`) e "só o que ainda não encontrei".
 */
export type Filtros = {
  busca: string
  ocultos: ReadonlySet<string>
  soNaoPegos: boolean
}

export const SEM_FILTROS: Filtros = { busca: '', ocultos: new Set(), soNaoPegos: false }

/** A chave de uma classe (de qualquer nível) nos `ocultos`. */
export function chaveDaClasse(id: string): string {
  return `classe:${id}`
}

/** A chave dos locais sem classe de uma categoria (ou de todos, se ela não tem classes). */
export function chaveDaCategoria(id: string): string {
  return `categoria:${id}`
}

/** A chave do local: a da classe dele ou, sem classe (ou com uma que não está na lista), a da categoria. */
export function chaveDoLocal(
  local: { categoria_id: string; classe_id?: string | null },
  classes: ClassesPorId = SEM_CLASSES,
): string {
  return local.classe_id && classes.has(local.classe_id)
    ? chaveDaClasse(local.classe_id)
    : chaveDaCategoria(local.categoria_id)
}

/** As chaves de uma classe: a dela e as das subclasses. */
export function chavesDaClasse(
  classe: Pick<Classe, 'id'>,
  classes: Iterable<Pick<Classe, 'id' | 'pai_id'>>,
): string[] {
  const filhas = [...classes].filter((outra) => outra.pai_id === classe.id)
  return [chaveDaClasse(classe.id), ...filhas.map((filha) => chaveDaClasse(filha.id))]
}

/** As chaves de uma categoria: as de todas as classes dela e a dos locais sem classe. */
export function chavesDaCategoria(
  categoriaId: string,
  classes: Iterable<Pick<Classe, 'id' | 'categoria_id'>>,
): string[] {
  const dela = [...classes].filter((classe) => classe.categoria_id === categoriaId)
  return [chaveDaCategoria(categoriaId), ...dela.map((classe) => chaveDaClasse(classe.id))]
}

/** À mostra: todas as chaves, só algumas ou nenhuma. */
export type Visibilidade = 'todas' | 'algumas' | 'nenhuma'

export function visibilidade(
  ocultos: ReadonlySet<string>,
  chaves: readonly string[],
): Visibilidade {
  const escondidas = chaves.filter((chave) => ocultos.has(chave)).length
  if (escondidas === 0) return 'todas'
  return escondidas === chaves.length ? 'nenhuma' : 'algumas'
}

/**
 * Tocar numa linha (ou em "Esconder todos"/"Mostrar todos"): tudo à mostra esconde tudo; se
 * algo estava escondido, mostra tudo.
 */
export function alternarChaves(
  ocultos: ReadonlySet<string>,
  chaves: readonly string[],
): Set<string> {
  const novos = new Set(ocultos)
  if (visibilidade(ocultos, chaves) === 'todas') for (const chave of chaves) novos.add(chave)
  else for (const chave of chaves) novos.delete(chave)
  return novos
}

/** Algum filtro (fora a busca) ligado? */
export function temFiltroDeClasseOuColetado(filtros: Filtros): boolean {
  return filtros.ocultos.size > 0 || filtros.soNaoPegos
}

/** Busca ou filtro ligado: a lista não está mostrando tudo. */
export function estaFiltrando(filtros: Filtros): boolean {
  return normalizar(filtros.busca) !== '' || temFiltroDeClasseOuColetado(filtros)
}

/** A busca e os filtros juntos: o local precisa passar em todos. */
export function filtrarLocais<
  T extends LocalBuscavel & { categoria_id: string; coletado: boolean },
>(locais: readonly T[], filtros: Filtros, classes: ClassesPorId = SEM_CLASSES): T[] {
  return buscarLocais(locais, filtros.busca, classes).filter(
    (local) =>
      !filtros.ocultos.has(chaveDoLocal(local, classes)) && !(filtros.soNaoPegos && local.coletado),
  )
}
