import { maeDaClasse, type Classe } from './classes'

// Busca (US-11, RF-31): sem diferenciar acentos e maiúsculas, em nome, região, itens, como
// chegar e pauta, e no nome da classe e no da classe-mãe (US-18, RF-61, #79). Tudo em memória:
// poucos milhares de locais cabem (docs/03-arquitetura.md).

/** Campos em que a busca procura. */
export type LocalBuscavel = {
  nome: string
  regiao: string | null
  itens: readonly string[]
  detalhes: string | null
  pauta: string | null
  classe_id?: string | null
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

// Filtros (US-12, RF-32 e RF-33): combinam com a busca.

/**
 * O que a lista e o mapa mostram: a busca, as categorias desligadas (`tiposDesligados`, pelo id
 * da categoria) e "só o que não peguei".
 */
export type Filtros = {
  busca: string
  tiposDesligados: ReadonlySet<string>
  soNaoPegos: boolean
}

export const SEM_FILTROS: Filtros = { busca: '', tiposDesligados: new Set(), soNaoPegos: false }

/** Algum filtro (fora a busca) ligado? */
export function temFiltroDeTipoOuColetado(filtros: Filtros): boolean {
  return filtros.tiposDesligados.size > 0 || filtros.soNaoPegos
}

/** Busca ou filtro ligado: a lista não está mostrando tudo. */
export function estaFiltrando(filtros: Filtros): boolean {
  return normalizar(filtros.busca) !== '' || temFiltroDeTipoOuColetado(filtros)
}

/** A busca e os filtros juntos: o local precisa passar em todos. */
export function filtrarLocais<
  T extends LocalBuscavel & { categoria_id: string; coletado: boolean },
>(locais: readonly T[], filtros: Filtros, classes: ClassesPorId = SEM_CLASSES): T[] {
  return buscarLocais(locais, filtros.busca, classes).filter(
    (local) =>
      !filtros.tiposDesligados.has(local.categoria_id) && !(filtros.soNaoPegos && local.coletado),
  )
}
