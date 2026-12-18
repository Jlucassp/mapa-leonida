// Os itens do local (o que tem lá) viram etiquetas no cartão e na live (#93), como no mapa do
// jogo: um item repetido aparece uma vez só, com "×2".

/** Uma etiqueta: o item como foi escrito da primeira vez e quantas vezes ele aparece. */
export type Etiqueta = { texto: string; quantidade: number }

/**
 * Junta os itens repetidos, na ordem em que aparecem pela primeira vez. Repetido é o mesmo
 * texto, sem diferenciar maiúsculas nem espaços sobrando. Item vazio não vira etiqueta.
 */
export function etiquetasDosItens(itens: readonly string[]): Etiqueta[] {
  const porChave = new Map<string, Etiqueta>()
  for (const item of itens) {
    const texto = item.trim().replace(/\s+/g, ' ')
    if (!texto) continue
    const chave = texto.toLocaleLowerCase('pt-BR')
    const etiqueta = porChave.get(chave)
    if (etiqueta) etiqueta.quantidade += 1
    else porChave.set(chave, { texto, quantidade: 1 })
  }
  return [...porChave.values()]
}

/** O texto da etiqueta: "Cofre", ou "Cofre ×2" quando o item se repete. */
export function textoDaEtiqueta({ texto, quantidade }: Etiqueta): string {
  return quantidade > 1 ? `${texto} ×${quantidade}` : texto
}
