// O que a barra lateral mostra ao lado da coluna de ícones (US-23): a categoria com as classes,
// as subclasses de uma classe, os locais de uma classe, ou os locais sem posição no mapa.
// Fica na tela principal: abrir o detalhe de um local e voltar não perde onde se estava.

/** Uma das vistas ao lado da coluna (não a dos sem posição). */
export type VistaDaCategoria =
  /** As classes da categoria (`null`: a primeira categoria). */
  | { tipo: 'categoria'; categoriaId: string | null }
  /** As subclasses de uma classe-mãe. */
  | { tipo: 'subclasses'; categoriaId: string; classeId: string }
  /** Os locais com esta classe exata (`null`: os sem classe da categoria). */
  | { tipo: 'locais'; categoriaId: string; classeId: string | null }

export type Vista =
  | VistaDaCategoria
  /** Os locais sem posição no mapa, de todas as categorias; "voltar" leva à vista anterior. */
  | { tipo: 'semPosicao'; anterior: VistaDaCategoria }

export const VISTA_INICIAL: Vista = { tipo: 'categoria', categoriaId: null }
