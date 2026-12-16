import { z } from 'zod/mini'
import type { Database } from '../types/database'
import type { Classe } from './classes'
import type { PontoNormalizado } from './coordenadas'

/** O que o formulário mostra de um local: a linha, a pauta (do admin) e o "já peguei". */
type LocalSalvo = Pick<
  Database['public']['Tables']['locais']['Row'],
  'nome' | 'categoria_id' | 'classe_id' | 'regiao' | 'itens' | 'detalhes' | 'status'
> & { pauta: string | null; coletado: boolean }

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
  pauta: texto(LIMITES.pauta),
  status: z.enum(['confirmado', 'a_confirmar']),
  coletado: z.boolean(),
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
  pauta: '',
  status: 'confirmado',
  coletado: false,
}

/** A mãe de cada classe, por id: para o formulário separar a classe da subclasse (#79). */
export type MaeDaClasse = ReadonlyMap<string, Pick<Classe, 'pai_id'>>

const SEM_CLASSES: MaeDaClasse = new Map()

/**
 * Os campos de um local salvo, como o formulário mostra (US-06: "abre preenchido"). O local
 * guarda uma classe só: se ela é uma subclasse, o campo Classe mostra a mãe e o Subclasse, ela.
 */
export function camposDoLocal(
  local: LocalSalvo,
  classes: MaeDaClasse = SEM_CLASSES,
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
    pauta: local.pauta ?? '',
    status: local.status === 'a_confirmar' ? 'a_confirmar' : 'confirmado',
    coletado: local.coletado,
  }
}

/**
 * O que vai para a tabela `locais`: textos vazios viram `null`; o dono vem do login. A classe
 * guardada é a subclasse, se tiver; senão, a classe (#79). A pauta e o "já peguei" têm as
 * tabelas deles (`pautas` e `encontrados`, #80): ver `pautaDoFormulario`.
 */
export function paraOBanco(dados: DadosDoLocal) {
  return {
    nome: dados.nome,
    categoria_id: dados.categoria_id,
    classe_id: dados.subclasse_id || dados.classe_id || null,
    regiao: dados.regiao || null,
    itens: dados.itens,
    detalhes: dados.detalhes || null,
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
