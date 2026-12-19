import { z } from 'zod/mini'
import type { Database } from '../types/database'
import {
  camposDasCaracteristicas,
  caracteristicasDoFormulario,
  lerCaracteristicas,
  LIMITES_DAS_CARACTERISTICAS,
  type Caracteristica,
} from './caracteristicas'
import type { Classe } from './classes'
import type { PontoNormalizado } from './coordenadas'
import { LIMITES_DAS_ETAPAS, nomeComparavel, type CampoDaEtapa } from './etapas'

/**
 * O que o formulário mostra de um local: a linha, a pauta (do admin) e o "já peguei". As
 * características (#97) chegam do banco como JSON (`lerCaracteristicas` confere).
 */
type LocalSalvo = Pick<
  Database['public']['Tables']['locais']['Row'],
  'nome' | 'categoria_id' | 'classe_id' | 'regiao' | 'itens' | 'detalhes' | 'status'
> & { pauta: string | null; coletado: boolean; caracteristicas?: unknown }

/** RN-03 e os limites da migração (supabase/migrations, docs/04-modelo-de-dados.md). */
export const LIMITES = {
  nome: 120,
  regiao: 80,
  itens: 50,
  item: 120,
  detalhes: 4000,
  pauta: 2000,
} as const

/** "Um item por linha": tira espaços e linhas vazias. */
export function itensDoTexto(texto: string): string[] {
  return texto
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha !== '')
}

/** Texto com espaços tirados das pontas e um limite de tamanho. */
function texto(maximo: number) {
  return z.string().check(z.trim(), z.maxLength(maximo, `Use até ${maximo} caracteres.`))
}

/**
 * As etapas do local (#95): em que sequências ele está e em que posição. Nome obrigatório, sem
 * repetir a mesma sequência. `undefined`: o formulário não mostra o campo (sugestão, ou as
 * sequências ainda não chegaram do banco) e as etapas do local ficam como estão.
 */
const esquemaDasEtapas = z.optional(
  z
    .array(
      z.object({
        nome: z
          .string()
          .check(
            z.trim(),
            z.minLength(1, 'Dê o nome da sequência.'),
            z.maxLength(LIMITES_DAS_ETAPAS.nome, `Use até ${LIMITES_DAS_ETAPAS.nome} caracteres.`),
          ),
        posicao: z.string(),
      }),
    )
    .check(
      z.maxLength(
        LIMITES_DAS_ETAPAS.porLocal,
        `Um local entra em até ${LIMITES_DAS_ETAPAS.porLocal} sequências.`,
      ),
      z.superRefine((etapas, contexto) => {
        const vistos = new Set<string>()
        etapas.forEach((etapa, indice) => {
          const nome = nomeComparavel(etapa.nome)
          if (nome === '') return
          if (vistos.has(nome)) {
            contexto.addIssue({
              code: 'custom',
              message: 'O local já está nesta sequência.',
              path: [indice, 'nome'],
              input: etapa.nome,
            })
          }
          vistos.add(nome)
        })
      }),
    ),
)

const LC = LIMITES_DAS_CARACTERISTICAS

/**
 * As características do local (#97): cada linha com o título e o texto ou as etiquetas. Confere
 * só o valor do tipo escolhido (o outro fica guardado no formulário, mas não vai ao banco).
 */
const esquemaDasCaracteristicas = z.pipe(
  z
    .array(
      z
        .object({
          titulo: z
            .string()
            .check(
              z.trim(),
              z.minLength(1, 'Dê um título.'),
              z.maxLength(LC.titulo, `Use até ${LC.titulo} caracteres.`),
            ),
          tipo: z.enum(['texto', 'etiquetas']),
          texto: z.string().check(z.trim()),
          etiquetas: z.array(z.object({ nome: z.string().check(z.trim()), icone: z.string() })),
        })
        .check(
          z.superRefine((linha, contexto) => {
            const erro = (path: (string | number)[], message: string) =>
              contexto.addIssue({ code: 'custom', message, path, input: linha })
            if (linha.tipo === 'texto') {
              if (linha.texto === '') erro(['texto'], 'Escreva o texto.')
              else if (linha.texto.length > LC.texto) {
                erro(['texto'], `Use até ${LC.texto} caracteres.`)
              }
              return
            }
            if (linha.etiquetas.length === 0) {
              erro(['etiquetas'], 'Ponha pelo menos uma etiqueta.')
            } else if (linha.etiquetas.length > LC.etiquetas) {
              erro(['etiquetas'], `Use até ${LC.etiquetas} etiquetas.`)
            }
            linha.etiquetas.forEach((etiqueta, indice) => {
              if (etiqueta.nome === '')
                erro(['etiquetas', indice, 'nome'], 'Dê o nome da etiqueta.')
              else if (etiqueta.nome.length > LC.etiqueta) {
                erro(['etiquetas', indice, 'nome'], `Use até ${LC.etiqueta} caracteres.`)
              }
            })
          }),
        ),
    )
    .check(z.maxLength(LC.porLocal, `Use até ${LC.porLocal} características.`)),
  z.transform((campos) => caracteristicasDoFormulario(campos)),
)

/**
 * Formulário do local: o que a pessoa digita, já conferido e arrumado.
 * `zod/mini`: a mesma validação do zod, em funções soltas, e bem mais leve no app.
 */
export const esquemaFormularioLocal = z.object({
  nome: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, 'Dê um nome ao local.'),
      z.maxLength(LIMITES.nome, `Use até ${LIMITES.nome} caracteres.`),
    ),
  categoria_id: z.string().check(z.minLength(1, 'Escolha uma categoria.')),
  /** '' = sem classe (US-18). Se a classe é da categoria, quem confere é o banco. */
  classe_id: z.string(),
  /** '' = sem subclasse (#79): o local fica na classe. Com ela, o local fica na subclasse. */
  subclasse_id: z.string(),
  regiao: texto(LIMITES.regiao),
  itens: z.pipe(
    z.string().check(
      z.superRefine((valor, contexto) => {
        const itens = itensDoTexto(valor)
        if (itens.length > LIMITES.itens) {
          contexto.addIssue({ code: 'custom', message: `Use até ${LIMITES.itens} itens.` })
        }
        if (itens.some((item) => item.length > LIMITES.item)) {
          contexto.addIssue({
            code: 'custom',
            message: `Cada item pode ter até ${LIMITES.item} caracteres.`,
          })
        }
      }),
    ),
    z.transform(itensDoTexto),
  ),
  detalhes: texto(LIMITES.detalhes),
  caracteristicas: esquemaDasCaracteristicas,
  pauta: texto(LIMITES.pauta),
  status: z.enum(['confirmado', 'a_confirmar']),
  coletado: z.boolean(),
  etapas: esquemaDasEtapas,
})

export type CamposDoFormulario = z.input<typeof esquemaFormularioLocal>
export type DadosDoLocal = z.output<typeof esquemaFormularioLocal>

export const CAMPOS_VAZIOS: CamposDoFormulario = {
  nome: '',
  categoria_id: 'outro',
  classe_id: '',
  subclasse_id: '',
  regiao: '',
  itens: '',
  detalhes: '',
  caracteristicas: [],
  pauta: '',
  status: 'confirmado',
  coletado: false,
  etapas: [],
}

/** A mãe de cada classe, por id: para o formulário separar a classe da subclasse (#79). */
export type MaeDaClasse = ReadonlyMap<string, Pick<Classe, 'pai_id'>>

const SEM_CLASSES: MaeDaClasse = new Map()

/**
 * Os campos de um local salvo, como o formulário mostra (US-06: "abre preenchido"). O local
 * guarda uma classe só: se ela é uma subclasse, o campo Classe mostra a mãe e o Subclasse, ela.
 * As etapas (#95) vêm de fora (das sequências): sem elas, nenhuma.
 */
export function camposDoLocal(
  local: LocalSalvo,
  classes: MaeDaClasse = SEM_CLASSES,
  etapas: CampoDaEtapa[] = [],
): CamposDoFormulario {
  const mae = local.classe_id ? classes.get(local.classe_id)?.pai_id : null
  return {
    nome: local.nome,
    categoria_id: local.categoria_id,
    classe_id: mae ?? local.classe_id ?? '',
    subclasse_id: mae ? (local.classe_id ?? '') : '',
    regiao: local.regiao ?? '',
    itens: local.itens.join('\n'),
    detalhes: local.detalhes ?? '',
    caracteristicas: camposDasCaracteristicas(lerCaracteristicas(local.caracteristicas)),
    pauta: local.pauta ?? '',
    status: local.status === 'a_confirmar' ? 'a_confirmar' : 'confirmado',
    coletado: local.coletado,
    etapas,
  }
}

/**
 * O que vai para a tabela `locais`: textos vazios viram `null`; o dono vem do login. A classe
 * guardada é a subclasse, se tiver; senão, a classe (#79). A pauta e o "já peguei" têm as
 * tabelas deles (`pautas` e `encontrados`, #80): ver `pautaDoFormulario`.
 */
export function paraOBanco(dados: DadosDoLocal): {
  nome: string
  categoria_id: string
  classe_id: string | null
  regiao: string | null
  itens: string[]
  detalhes: string | null
  caracteristicas: Caracteristica[]
  status: 'confirmado' | 'a_confirmar'
} {
  return {
    nome: dados.nome,
    categoria_id: dados.categoria_id,
    classe_id: dados.subclasse_id || dados.classe_id || null,
    regiao: dados.regiao || null,
    itens: dados.itens,
    detalhes: dados.detalhes || null,
    caracteristicas: dados.caracteristicas,
    status: dados.status,
  }
}

/** A pauta do formulário, como vai para `pautas`: vazia vira `null` (sem pauta). */
export function pautaDoFormulario(dados: Pick<DadosDoLocal, 'pauta'>): string | null {
  return dados.pauta || null
}

/** Local novo: os campos e o ponto tocado no mapa, ou nenhum (sem posição, RN-02). */
export function paraNovoLocal(dados: DadosDoLocal, ponto: PontoNormalizado | null) {
  return { ...paraOBanco(dados), x: ponto?.x ?? null, y: ponto?.y ?? null }
}
