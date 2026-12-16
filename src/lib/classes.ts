import type { Database } from '../types/database'

// Classes (US-18, US-21; RF-60 e RF-61): a divisão dentro da categoria, em até dois níveis, como
// o mapa do jogo: Categoria › Classe › Subclasse ("Veículos de destaque › Carros › Coupés"). A
// lista vem da tabela `classes` (docs/04-modelo-de-dados.md); `pai_id` aponta a classe-mãe.
// Um local tem uma classe (de qualquer nível) ou nenhuma.

export type Classe = Database['public']['Tables']['classes']['Row']

/** A classe-mãe, se a classe for uma subclasse (e a mãe estiver na lista). */
export function maeDaClasse<T extends Pick<Classe, 'pai_id'>>(
  classe: Pick<Classe, 'pai_id'> | undefined,
  classes: ReadonlyMap<string, T>,
): T | undefined {
  return classe?.pai_id ? classes.get(classe.pai_id) : undefined
}

/** "Carros › Coupés"; a classe de primeiro nível é só o nome ("Aeronaves"). */
export function rotuloDaClasse(
  classe: Pick<Classe, 'nome'>,
  mae: Pick<Classe, 'nome'> | undefined,
): string {
  return mae ? `${mae.nome} › ${classe.nome}` : classe.nome
}

function naOrdem(a: Pick<Classe, 'ordem'>, b: Pick<Classe, 'ordem'>): number {
  return a.ordem - b.ordem
}

/** As classes de primeiro nível da categoria, na ordem. Categoria sem classes: lista vazia. */
export function classesDaCategoria(classes: Iterable<Classe>, categoriaId: string): Classe[] {
  return [...classes]
    .filter((classe) => classe.categoria_id === categoriaId && classe.pai_id === null)
    .sort(naOrdem)
}

/** As subclasses de uma classe, na ordem. Sem subclasses: lista vazia. */
export function subclassesDe(classes: Iterable<Classe>, paiId: string): Classe[] {
  return [...classes].filter((classe) => classe.pai_id === paiId).sort(naOrdem)
}
