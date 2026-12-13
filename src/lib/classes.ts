import type { Database } from '../types/database'

// Classes (US-18, RF-60 e RF-61): uma divisão dentro do tipo, como as do jogo para os veículos
// ("Carros › Coupés", "Distintos › Retrôs"). A lista vem da tabela `classes`
// (docs/04-modelo-de-dados.md); um local tem uma ou nenhuma.

export type Classe = Database['public']['Tables']['classes']['Row']

/** "Carros › Coupés"; a classe sem grupo é só o nome ("Aeronaves"). */
export function rotuloDaClasse(classe: Pick<Classe, 'grupo' | 'nome'>): string {
  return classe.grupo ? `${classe.grupo} › ${classe.nome}` : classe.nome
}

/** Classes vizinhas do mesmo grupo; `grupo: null` são as soltas. */
export type GrupoDeClasses = { grupo: string | null; classes: Classe[] }

/**
 * As classes de um tipo, na ordem, juntando as vizinhas do mesmo grupo: cada grupo vira um
 * `<optgroup>` no formulário e as soltas ficam fora dele. Tipo sem classes: lista vazia.
 */
export function agruparClasses(classes: Iterable<Classe>, categoriaId: string): GrupoDeClasses[] {
  const doTipo = [...classes]
    .filter((classe) => classe.categoria_id === categoriaId)
    .sort((a, b) => a.ordem - b.ordem)
  const grupos: GrupoDeClasses[] = []
  for (const classe of doTipo) {
    const ultimo = grupos.at(-1)
    if (ultimo && ultimo.grupo === classe.grupo) ultimo.classes.push(classe)
    else grupos.push({ grupo: classe.grupo, classes: [classe] })
  }
  return grupos
}
