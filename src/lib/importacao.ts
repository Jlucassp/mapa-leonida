import { lerArea, type Area } from './areas'
import { lerCaracteristicas, type Caracteristica } from './caracteristicas'
import { LIMITES_DAS_ETAPAS, nomeComparavel } from './etapas'
import { VERSAO_DO_FORMATO } from './exportacao'
import { LIMITES } from './validacao'

// Importar (US-15, RF-44): o JSON do "Exportar" e o do "Copiar dados" do protótipo
// (docs/04-modelo-de-dados.md). Cada local passa pelas mesmas regras do formulário (RN-03).

/** Um local pronto para o insert em `locais` (o dono vem do login). */
export type LocalParaImportar = {
  nome: string
  categoria_id: string
  classe_id: string | null
  regiao: string | null
  itens: string[]
  detalhes: string | null
  pauta: string | null
  status: 'confirmado' | 'a_confirmar'
  coletado: boolean
  x: number | null
  y: number | null
  /** A área (US-25): só com posição; num formato que o banco não aceita, fica de fora. */
  area: Area | null
  /** As características (#97): a linha que o banco não aceita fica de fora (as outras, não). */
  caracteristicas: Caracteristica[]
}

/**
 * Uma sequência de etapas do arquivo (#95): o nome e os locais na ordem, cada um pela posição
 * dele em `locais` da leitura (de 0 em diante; os que ficaram de fora já saíram).
 */
export type SequenciaParaImportar = { nome: string; etapas: number[] }

export type LeituraDaImportacao =
  | {
      ok: true
      formato: 'app' | 'prototipo'
      locais: LocalParaImportar[]
      /** As sequências das etapas (arquivos da versão 3 em diante; os outros, nenhuma). */
      sequencias: SequenciaParaImportar[]
      /** Sem nome ou com algo fora dos limites: ficam de fora. */
      invalidos: number
      /** Quantos traziam prints (os arquivos não vêm no JSON). */
      comPrints: number
    }
  | { ok: false; erro: string }

const ONDE_PEGAR = 'Use o arquivo do "Exportar" ou o texto do "Copiar dados" do protótipo.'

export const ERROS_DA_IMPORTACAO = {
  json: `Não deu para ler: o texto não é um JSON válido. ${ONDE_PEGAR}`,
  formato: `Não reconheci o formato. ${ONDE_PEGAR}`,
  versao: 'Este arquivo é de uma versão mais nova do app. Atualize a página e tente de novo.',
} as const

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null
}

function dentroDoMapa(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1
}

/**
 * A categoria de cada classe, por id (US-18). A classe manda: um local com uma classe que existe
 * entra na categoria dela, como a migração da #79 fez com as classes que mudaram de categoria.
 */
export type TipoDaClasse = ReadonlyMap<string, string>

const SEM_CLASSES: TipoDaClasse = new Map()

/**
 * Nos arquivos de antes da versão 2 (e no protótipo), `missao` era "Missões e atividades", que
 * virou Atividades (#70), como os locais do banco. Sem Atividades no banco, fica como veio.
 */
function tipoNoFormatoNovo(
  categoria: string | null,
  categorias: ReadonlySet<string>,
  antigo: boolean,
): string | null {
  return antigo && categoria === 'missao' && categorias.has('atividade') ? 'atividade' : categoria
}

/**
 * Até a #75, "Carros do Wyman" era uma classe de Coleções, sem o carro; desde a #79, é a mãe dos
 * 5 carros, em Exploração. Um backup de antes da #75 entra com o carro citado no nome como
 * classe (a #75 fez o mesmo no banco); sem carro no nome, fica na mãe.
 */
const CARROS_DO_WYMAN: readonly (readonly [RegExp, string])[] = [
  [/transgressor/i, 'transgressor'],
  [/riata/i, 'riata'],
  [/mamba/i, 'mamba-gt'],
  [/reynolds|kit car/i, 'reynolds-kit-car'],
  [/deviant/i, 'deviant'],
]

function carroDoWyman(nome: string, classe: string | null, classes: TipoDaClasse): string | null {
  if (classe !== 'carros-do-wyman') return classe
  const carro = CARROS_DO_WYMAN.find(([padrao]) => padrao.test(nome))?.[1]
  return carro && classes.has(carro) ? carro : classe
}

/** Classes que saíram na #79 (as de Animais) e a que ficou no lugar de cada uma, em Atividades. */
const CLASSES_ANTIGAS: Readonly<Record<string, string>> = {
  caca: 'esporte-caca',
  pesca: 'esporte-pesca',
}

/**
 * Categorias que saíram na #79 e para onde a migração levou os locais delas sem classe: a
 * categoria e a classe novas. Os de Animais vão para Outros. Com a categoria ainda no banco
 * (a migração não foi aplicada), fica como veio.
 */
const CATEGORIAS_ANTIGAS: Readonly<Record<string, readonly [string, string | null]>> = {
  evento: ['missao', 'evento-aleatorio'],
  segredo: ['missao', 'easter-egg'],
  dinheiro: ['roubo', 'cofre'],
  wyman: ['exploracao', 'carros-do-wyman'],
  animal: ['outro', null],
}

/**
 * A categoria e a classe de um local do arquivo, no formato de agora: a classe que existe
 * leva o local para a categoria dela; sem ela, a categoria que saiu vira a que ficou no lugar.
 */
function categoriaEClasse(
  nome: string,
  categoriaDoArquivo: string | null,
  classeDoArquivo: string | null,
  categorias: ReadonlySet<string>,
  classes: TipoDaClasse,
): { categoria_id: string; classe_id: string | null } {
  // A classe que saiu vira a que ficou no lugar (se a que saiu ainda existe, fica como veio).
  const antiga =
    classeDoArquivo && !classes.has(classeDoArquivo) ? CLASSES_ANTIGAS[classeDoArquivo] : undefined
  const classe = carroDoWyman(
    nome,
    antiga && classes.has(antiga) ? antiga : classeDoArquivo,
    classes,
  )
  const categoriaDaClasse = classe ? classes.get(classe) : undefined
  if (classe && categoriaDaClasse && categorias.has(categoriaDaClasse)) {
    return { categoria_id: categoriaDaClasse, classe_id: classe }
  }
  const destino = categoriaDoArquivo ? CATEGORIAS_ANTIGAS[categoriaDoArquivo] : undefined
  if (categoriaDoArquivo && destino && !categorias.has(categoriaDoArquivo)) {
    const [categoria, classeNova] = destino
    if (categorias.has(categoria)) {
      const vale = classeNova !== null && classes.get(classeNova) === categoria
      return { categoria_id: categoria, classe_id: vale ? classeNova : null }
    }
  }
  // Categoria que não existe vira "Outros" (RN-06); a classe, sem ela, fica de fora.
  return {
    categoria_id:
      categoriaDoArquivo && categorias.has(categoriaDoArquivo) ? categoriaDoArquivo : 'outro',
    classe_id: null,
  }
}

/** Um item do arquivo vira local, ou `null` se não der (sem nome, fora dos limites). */
function converter(
  item: unknown,
  categorias: ReadonlySet<string>,
  classes: TipoDaClasse,
  antigo: boolean,
): LocalParaImportar | null {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return null
  const dado = item as Record<string, unknown>

  const nome = texto(dado['nome'])
  const regiao = texto(dado['regiao'])
  const detalhes = texto(dado['detalhes'])
  const pauta = texto(dado['pauta'])
  const itensBrutos = dado['itens'] ?? []
  if (!nome || !Array.isArray(itensBrutos)) return null
  const itens = itensBrutos
    .filter((valor): valor is string => typeof valor === 'string')
    .map((valor) => valor.trim())
    .filter((valor) => valor !== '')
  if (
    nome.length > LIMITES.nome ||
    (regiao?.length ?? 0) > LIMITES.regiao ||
    (detalhes?.length ?? 0) > LIMITES.detalhes ||
    (pauta?.length ?? 0) > LIMITES.pauta ||
    itens.length > LIMITES.itens ||
    itens.some((valor) => valor.length > LIMITES.item)
  ) {
    return null
  }

  // "categoria" e "classe" no arquivo.
  const { categoria_id, classe_id } = categoriaEClasse(
    nome,
    tipoNoFormatoNovo(texto(dado['categoria']) ?? texto(dado['categoria_id']), categorias, antigo),
    texto(dado['classe']) ?? texto(dado['classe_id']),
    categorias,
    classes,
  )
  const x = dado['x']
  const y = dado['y']
  const temPosicao = dentroDoMapa(x) && dentroDoMapa(y) // RN-01; senão, fica sem posição (RN-02)
  return {
    nome,
    categoria_id,
    classe_id,
    regiao,
    itens,
    detalhes,
    pauta,
    // O protótipo escrevia "a-confirmar"; o banco usa "a_confirmar".
    status:
      dado['status'] === 'a_confirmar' || dado['status'] === 'a-confirmar'
        ? 'a_confirmar'
        : 'confirmado',
    coletado: dado['coletado'] === true,
    x: temPosicao ? x : null,
    y: temPosicao ? y : null,
    area: temPosicao ? lerArea(dado['area']) : null,
    caracteristicas: lerCaracteristicas(dado['caracteristicas']),
  }
}

/** Lê o texto colado ou o arquivo escolhido. Não grava nada: quem chama confirma antes. */
export function lerImportacao(
  texto: string,
  categorias: ReadonlySet<string>,
  classes: TipoDaClasse = SEM_CLASSES,
): LeituraDaImportacao {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    return { ok: false, erro: ERROS_DA_IMPORTACAO.json }
  }

  let formato: 'app' | 'prototipo'
  let itens: unknown[]
  let antigo = true // protótipo, ou o app antes da versão 2
  if (Array.isArray(dados)) {
    formato = 'prototipo'
    itens = dados
  } else if (
    typeof dados === 'object' &&
    dados !== null &&
    (dados as Record<string, unknown>)['app'] === 'mapa-leonida' &&
    Array.isArray((dados as Record<string, unknown>)['locais'])
  ) {
    const versao = (dados as Record<string, unknown>)['versao']
    if (typeof versao === 'number' && versao > VERSAO_DO_FORMATO) {
      return { ok: false, erro: ERROS_DA_IMPORTACAO.versao }
    }
    formato = 'app'
    antigo = typeof versao !== 'number' || versao < 2
    itens = (dados as { locais: unknown[] }).locais
  } else {
    return { ok: false, erro: ERROS_DA_IMPORTACAO.formato }
  }

  const locais: LocalParaImportar[] = []
  // A posição de cada item do arquivo em `locais` (os que ficam de fora não têm).
  const posicaoNaLeitura = new Map<number, number>()
  let invalidos = 0
  let comPrints = 0
  itens.forEach((item, indice) => {
    const local = converter(item, categorias, classes, antigo)
    if (!local) {
      invalidos += 1
      return
    }
    posicaoNaLeitura.set(indice, locais.length)
    locais.push(local)
    const prints = (item as Record<string, unknown>)['prints']
    if (Array.isArray(prints) && prints.length > 0) comPrints += 1
  })
  const sequencias =
    formato === 'app'
      ? lerSequencias((dados as Record<string, unknown>)['sequencias'], posicaoNaLeitura)
      : []
  return { ok: true, formato, locais, sequencias, invalidos, comPrints }
}

/**
 * As sequências do arquivo (#95). Ficam de fora: sem nome (ou com mais de 120 caracteres), o
 * nome repetido (vale a primeira), a etapa que não é um local que entrou e o local repetido na
 * mesma sequência; a sequência que fica sem etapas também.
 */
function lerSequencias(
  valor: unknown,
  posicaoNaLeitura: ReadonlyMap<number, number>,
): SequenciaParaImportar[] {
  if (!Array.isArray(valor)) return []
  const nomes = new Set<string>()
  return valor.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return []
    const dado = item as Record<string, unknown>
    const nome = texto(dado['nome'])
    const etapas = dado['etapas']
    if (!nome || nome.length > LIMITES_DAS_ETAPAS.nome || !Array.isArray(etapas)) return []
    if (nomes.has(nomeComparavel(nome))) return []
    const posicoes = [
      ...new Set(
        etapas.flatMap((etapa: unknown) => {
          const posicao = Number.isInteger(etapa)
            ? posicaoNaLeitura.get(etapa as number)
            : undefined
          return posicao === undefined ? [] : [posicao]
        }),
      ),
    ]
    if (posicoes.length === 0) return []
    nomes.add(nomeComparavel(nome))
    return [{ nome, etapas: posicoes }]
  })
}

/** Mesmo nome (sem diferença de maiúsculas) e mesma posição: é o mesmo local. */
function chave(local: { nome: string; x: number | null; y: number | null }): string {
  const posicao = (valor: number | null) => (valor === null ? '' : valor.toFixed(6))
  return `${local.nome.trim().toLocaleLowerCase('pt-BR')}|${posicao(local.x)}|${posicao(local.y)}`
}

/**
 * Onde um local da leitura vai parar: um dos que serão criados (a posição dele em `novos`) ou um
 * que já existe (o id). Sem o id do que já existe, `null`.
 */
export type Destino = { novo: number } | { existente: string }

/**
 * Tira o que já existe (e o que se repete no próprio arquivo): importar o mesmo backup duas
 * vezes, ou depois de excluir só alguns locais, não duplica os outros. `destinos` diz onde cada
 * local da leitura foi parar (para as etapas, #95).
 */
export function separarRepetidos(
  novos: readonly LocalParaImportar[],
  existentes: readonly { id?: string; nome: string; x: number | null; y: number | null }[],
): { novos: LocalParaImportar[]; repetidos: number; destinos: (Destino | null)[] } {
  const vistos = new Map<string, Destino | null>(
    existentes.map((local) => [chave(local), local.id ? { existente: local.id } : null]),
  )
  const resultado: LocalParaImportar[] = []
  const destinos = novos.map((local) => {
    const chaveDoLocal = chave(local)
    const visto = vistos.get(chaveDoLocal)
    if (visto !== undefined) return visto
    const destino = { novo: resultado.length }
    vistos.set(chaveDoLocal, destino)
    resultado.push(local)
    return destino
  })
  return { novos: resultado, repetidos: novos.length - resultado.length, destinos }
}

/** Uma sequência pronta para gravar: os locais dela, novos ou que já existem, na ordem. */
export type SequenciaDoPlano = { nome: string; etapas: Destino[] }

/**
 * As sequências da leitura com os locais no destino de cada um (o repetido vira o que já
 * existe). O mesmo local duas vezes fica uma; a sequência que fica sem etapas sai.
 */
export function sequenciasDoPlano(
  sequencias: readonly SequenciaParaImportar[],
  destinos: readonly (Destino | null)[],
): SequenciaDoPlano[] {
  return sequencias.flatMap((sequencia) => {
    const vistos = new Set<string>()
    const etapas = sequencia.etapas.flatMap((posicao) => {
      const destino = destinos[posicao]
      if (!destino) return []
      const chaveDoDestino = 'novo' in destino ? `n${destino.novo}` : `e${destino.existente}`
      if (vistos.has(chaveDoDestino)) return []
      vistos.add(chaveDoDestino)
      return [destino]
    })
    return etapas.length > 0 ? [{ nome: sequencia.nome, etapas }] : []
  })
}
