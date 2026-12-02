// Busca (US-11, RF-31): sem diferenciar acentos e maiúsculas, em nome, região, itens, como
// chegar e pauta. Tudo em memória: poucos milhares de locais cabem (docs/03-arquitetura.md).

/** Campos em que a busca procura. */
export type LocalBuscavel = {
  nome: string
  regiao: string | null
  itens: readonly string[]
  detalhes: string | null
  pauta: string | null
}

/** "Pístola  VICE" → "pistola vice": sem acentos, minúsculas, espaços simples. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\s+/g, ' ')
    .trim()
}

function textoDoLocal(local: LocalBuscavel): string {
  return normalizar(
    [local.nome, local.regiao ?? '', ...local.itens, local.detalhes ?? '', local.pauta ?? ''].join(
      '\n',
    ),
  )
}

/**
 * Os locais que têm todas as palavras da busca ("pistola vice" acha o local que tem as duas,
 * em qualquer campo). Busca vazia devolve todos, na mesma ordem.
 */
export function buscarLocais<T extends LocalBuscavel>(locais: readonly T[], busca: string): T[] {
  const palavras = normalizar(busca).split(' ').filter(Boolean)
  if (palavras.length === 0) return [...locais]
  return locais.filter((local) => {
    const texto = textoDoLocal(local)
    return palavras.every((palavra) => texto.includes(palavra))
  })
}
