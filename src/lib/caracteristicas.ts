import type { Classe } from './classes'
import { rotuloDaClasse } from './classes'

// Características dos locais (#97): linhas "título ….. valor", como no cartão do jogo ("ESTILO
// ….. Lembrancinhas", "DESTAQUES ….. [ícone]"). O formato de `locais.caracteristicas` está em
// docs/04-modelo-de-dados.md e a mesma regra é conferida no banco (`caracteristicas_validas`,
// supabase/migrations).

/** Uma etiqueta: o nome e, se quiser, um ícone do app (o nome do desenho). */
export type EtiquetaDaCaracteristica = { nome: string; icone: string | null }

/** Uma linha: o título e um texto, ou o título e etiquetas (como as dos itens). */
export type Caracteristica =
  | { titulo: string; tipo: 'texto'; texto: string }
  | { titulo: string; tipo: 'etiquetas'; etiquetas: EtiquetaDaCaracteristica[] }

export type TipoDeCaracteristica = Caracteristica['tipo']

export const LIMITES_DAS_CARACTERISTICAS = {
  porLocal: 10,
  titulo: 40,
  texto: 120,
  etiquetas: 10,
  etiqueta: 40,
} as const

/** O nome de um desenho: letras minúsculas, números e hífen (como no banco). */
const NOME_DO_ICONE = /^[a-z0-9-]{1,40}$/

function textoAparado(valor: unknown, maximo: number): string | null {
  if (typeof valor !== 'string') return null
  const aparado = valor.trim()
  return aparado !== '' && aparado.length <= maximo ? aparado : null
}

function lerEtiqueta(valor: unknown): EtiquetaDaCaracteristica | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null
  const dado = valor as Record<string, unknown>
  const nome = textoAparado(dado['nome'], LIMITES_DAS_CARACTERISTICAS.etiqueta)
  if (!nome) return null
  const icone = dado['icone']
  return { nome, icone: typeof icone === 'string' && NOME_DO_ICONE.test(icone) ? icone : null }
}

function lerLinha(valor: unknown): Caracteristica | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null
  const dado = valor as Record<string, unknown>
  const titulo = textoAparado(dado['titulo'], LIMITES_DAS_CARACTERISTICAS.titulo)
  if (!titulo) return null
  if (dado['tipo'] === 'texto') {
    const texto = textoAparado(dado['texto'], LIMITES_DAS_CARACTERISTICAS.texto)
    return texto ? { titulo, tipo: 'texto', texto } : null
  }
  if (dado['tipo'] === 'etiquetas' && Array.isArray(dado['etiquetas'])) {
    const etiquetas = (dado['etiquetas'] as unknown[])
      .map(lerEtiqueta)
      .filter((etiqueta) => etiqueta !== null)
    if (etiquetas.length === 0 || etiquetas.length > LIMITES_DAS_CARACTERISTICAS.etiquetas) {
      return null
    }
    return { titulo, tipo: 'etiquetas', etiquetas }
  }
  return null
}

/**
 * As características de um local (do banco, de um arquivo importado ou de uma sugestão), no
 * formato que o banco aceita. A linha fora do formato fica de fora (as outras ficam); o ícone
 * fora do formato vira "sem ícone"; passando de 10, as primeiras.
 */
export function lerCaracteristicas(valor: unknown): Caracteristica[] {
  if (!Array.isArray(valor)) return []
  return (valor as unknown[])
    .map(lerLinha)
    .filter((linha) => linha !== null)
    .slice(0, LIMITES_DAS_CARACTERISTICAS.porLocal)
}

/** O texto de uma linha, numa linha só: "Estilo: Lembrancinhas", "Destaques: Camisas, Bonés". */
export function textoDaCaracteristica(caracteristica: Caracteristica): string {
  const valor =
    caracteristica.tipo === 'texto'
      ? caracteristica.texto
      : caracteristica.etiquetas.map((etiqueta) => etiqueta.nome).join(', ')
  return `${caracteristica.titulo}: ${valor}`
}

/** As palavras das características, para a busca: os títulos, os textos e as etiquetas. */
export function textosDasCaracteristicas(caracteristicas: readonly Caracteristica[]): string[] {
  return caracteristicas.flatMap((caracteristica) =>
    caracteristica.tipo === 'texto'
      ? [caracteristica.titulo, caracteristica.texto]
      : [caracteristica.titulo, ...caracteristica.etiquetas.map((etiqueta) => etiqueta.nome)],
  )
}

/**
 * Os títulos já usados nos locais, para sugerir enquanto digita: cada um uma vez (sem diferenciar
 * maiúsculas; fica a forma da primeira vez), em ordem alfabética.
 */
export function titulosUsados(locais: readonly { caracteristicas?: unknown }[]): string[] {
  const titulos = new Map<string, string>()
  for (const local of locais) {
    for (const { titulo } of lerCaracteristicas(local.caracteristicas)) {
      const chave = titulo.toLocaleLowerCase('pt-BR')
      if (!titulos.has(chave)) titulos.set(chave, titulo)
    }
  }
  return [...titulos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// ---------------------------------------------------------------------------
// Os ícones das etiquetas
// ---------------------------------------------------------------------------

/** Um ícone que a etiqueta pode usar, com o nome de quem o usa e a cor (do pino em miniatura). */
export type OpcaoDeIcone = { icone: string; nome: string; cor: string }

type CategoriaDoIcone = { id: string; nome: string; cor: string; icone: string; ordem: number }
type ClasseDoIcone = Pick<Classe, 'id' | 'categoria_id' | 'pai_id' | 'nome' | 'icone' | 'ordem'>

/**
 * Os ícones que o app já tem (#97): os das categorias e os das classes, cada um uma vez, na ordem
 * da barra lateral (a categoria e, dentro dela, as classes). O nome é o de quem usa o ícone
 * primeiro ("Armas", "Estilo › Calçados", "Lojas de armas › Regular"), e a cor, a da categoria.
 * Depois a gente faz um catálogo só para as etiquetas.
 */
export function opcoesDeIcone(
  categorias: readonly CategoriaDoIcone[],
  classes: readonly ClasseDoIcone[],
): OpcaoDeIcone[] {
  const porId = new Map(classes.map((classe) => [classe.id, classe]))
  const opcoes = new Map<string, OpcaoDeIcone>()
  const ordenadas = [...categorias].sort((a, b) => a.ordem - b.ordem)
  for (const categoria of ordenadas) {
    if (!opcoes.has(categoria.icone)) {
      opcoes.set(categoria.icone, {
        icone: categoria.icone,
        nome: categoria.nome,
        cor: categoria.cor,
      })
    }
    // A mãe antes das filhas, cada nível na ordem: como na barra lateral.
    const posicao = (classe: ClasseDoIcone): [mae: number, filha: number] => {
      const mae = classe.pai_id ? porId.get(classe.pai_id) : undefined
      return mae ? [mae.ordem, classe.ordem] : [classe.ordem, 0]
    }
    const dela = classes
      .filter((classe) => classe.categoria_id === categoria.id)
      .sort((a, b) => {
        const [maeA, filhaA] = posicao(a)
        const [maeB, filhaB] = posicao(b)
        return maeA - maeB || filhaA - filhaB
      })
    for (const classe of dela) {
      if (!classe.icone || opcoes.has(classe.icone)) continue
      const mae = classe.pai_id ? porId.get(classe.pai_id) : undefined
      opcoes.set(classe.icone, {
        icone: classe.icone,
        nome: `${categoria.nome} › ${rotuloDaClasse(classe, mae)}`,
        cor: categoria.cor,
      })
    }
  }
  return [...opcoes.values()]
}

// ---------------------------------------------------------------------------
// O formulário
// ---------------------------------------------------------------------------

/**
 * Uma linha como o formulário guarda: os dois valores ficam (trocar o tipo não apaga o que foi
 * digitado); ao salvar, vai só o do tipo escolhido. Ícone '' = sem ícone.
 */
export type CampoDaCaracteristica = {
  titulo: string
  tipo: TipoDeCaracteristica
  texto: string
  etiquetas: { nome: string; icone: string }[]
}

export const ETIQUETA_VAZIA = { nome: '', icone: '' } as const

export const CARACTERISTICA_VAZIA: CampoDaCaracteristica = {
  titulo: '',
  tipo: 'texto',
  texto: '',
  etiquetas: [],
}

/** As características de um local salvo, como o formulário mostra. */
export function camposDasCaracteristicas(
  caracteristicas: readonly Caracteristica[],
): CampoDaCaracteristica[] {
  return caracteristicas.map((caracteristica) =>
    caracteristica.tipo === 'texto'
      ? { titulo: caracteristica.titulo, tipo: 'texto', texto: caracteristica.texto, etiquetas: [] }
      : {
          titulo: caracteristica.titulo,
          tipo: 'etiquetas',
          texto: '',
          etiquetas: caracteristica.etiquetas.map((etiqueta) => ({
            nome: etiqueta.nome,
            icone: etiqueta.icone ?? '',
          })),
        },
  )
}

/** Do formulário (já conferido e aparado) para o banco: só o valor do tipo escolhido. */
export function caracteristicasDoFormulario(
  campos: readonly CampoDaCaracteristica[],
): Caracteristica[] {
  return campos.map((campo) =>
    campo.tipo === 'texto'
      ? { titulo: campo.titulo, tipo: 'texto', texto: campo.texto }
      : {
          titulo: campo.titulo,
          tipo: 'etiquetas',
          etiquetas: campo.etiquetas.map((etiqueta) => ({
            nome: etiqueta.nome,
            icone: etiqueta.icone || null,
          })),
        },
  )
}
