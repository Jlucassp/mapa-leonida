// Sugestões (US-22, ADR-0009): o que vai em `sugestoes.dados`, como o admin lê de volta e o
// "antes e depois" de uma mudança. Funções puras, testadas em sugestoes.test.tsx.
import { z } from 'zod/mini'
import {
  lerCaracteristicas,
  textoDaCaracteristica,
  type Caracteristica,
} from '../../lib/caracteristicas'
import { maeDaClasse, rotuloDaClasse, type Classe } from '../../lib/classes'
import type { PontoNormalizado } from '../../lib/coordenadas'
import {
  camposDoLocal,
  paraOBanco,
  type CamposDoFormulario,
  type DadosDoLocal,
} from '../../lib/validacao'
import type { Database } from '../../types/database'
import type { Categoria, LinhaDoLocal } from '../locais/api'

export type Sugestao = Database['public']['Tables']['sugestoes']['Row']
export type TipoDeSugestao = 'novo' | 'mudanca' | 'problema'

/**
 * Os campos do local numa sugestão de local novo ou de mudança, no formato da tabela
 * `locais`. O ponto (`x`, `y`) só vem no local novo: a mudança não mexe na posição. As
 * características (#97) não vêm nas sugestões de antes delas: sem elas, ficam as do local.
 */
export const esquemaDosDados = z.object({
  nome: z.string(),
  categoria_id: z.string(),
  classe_id: z.nullable(z.string()),
  regiao: z.nullable(z.string()),
  itens: z.array(z.string()),
  detalhes: z.nullable(z.string()),
  caracteristicas: z.optional(
    z.pipe(
      z.array(z.unknown()),
      z.transform((lista) => lerCaracteristicas(lista)),
    ),
  ),
  status: z.enum(['confirmado', 'a_confirmar']),
  x: z.optional(z.nullable(z.number())),
  y: z.optional(z.nullable(z.number())),
})

export type DadosSugeridos = z.infer<typeof esquemaDosDados>

/** Do formulário para `sugestoes.dados`. Com `ponto` (local novo), leva a posição. */
export function dadosDaSugestao(
  dados: DadosDoLocal,
  ponto?: PontoNormalizado | null,
): DadosSugeridos {
  const campos = paraOBanco(dados)
  return ponto === undefined ? campos : { ...campos, x: ponto?.x ?? null, y: ponto?.y ?? null }
}

/**
 * Lê `sugestoes.dados` de volta. O banco só confere que é um objeto: o que veio de outro
 * jeito que não pelo app vira `null` (o admin só pode recusar).
 */
export function lerDados(sugestao: Pick<Sugestao, 'dados'>): DadosSugeridos | null {
  const leitura = esquemaDosDados.safeParse(sugestao.dados)
  return leitura.success ? leitura.data : null
}

/**
 * O formulário do admin ("Ajustar") preenchido com a sugestão. Sugestão de antes das
 * características (#97): ficam as do local (`doLocal`), se é uma mudança.
 */
export function camposDaSugestao(
  dados: DadosSugeridos,
  classes: ReadonlyMap<string, Pick<Classe, 'pai_id'>>,
  doLocal: unknown = [],
): CamposDoFormulario {
  return camposDoLocal(
    {
      ...dados,
      caracteristicas: dados.caracteristicas ?? doLocal,
      pauta: null,
      coletado: false,
    },
    classes,
  )
}

export const ROTULO_DO_TIPO: Record<TipoDeSugestao, string> = {
  novo: 'Local novo',
  mudanca: 'Mudança',
  problema: 'Problema',
}

export function tipoDa(sugestao: Pick<Sugestao, 'tipo'>): TipoDeSugestao {
  return sugestao.tipo === 'novo' || sugestao.tipo === 'mudanca' ? sugestao.tipo : 'problema'
}

/** A situação como o usuário lê: aguardando, aprovada (local novo e mudança) ou resolvido. */
export function rotuloDaSituacao(sugestao: Pick<Sugestao, 'situacao'>): string {
  if (sugestao.situacao === 'aprovada') return 'Aprovada'
  if (sugestao.situacao === 'resolvida') return 'Resolvido'
  return 'Aguardando'
}

/** O nome que a sugestão mostra na lista: o do local novo, ou o do local de agora. */
export function nomeDaSugestao(
  sugestao: Pick<Sugestao, 'tipo' | 'dados' | 'local_id'>,
  locais: ReadonlyMap<string, Pick<LinhaDoLocal, 'nome'>>,
): string {
  if (sugestao.tipo === 'novo') return lerDados(sugestao)?.nome ?? 'Local novo'
  const local = sugestao.local_id ? locais.get(sugestao.local_id) : undefined
  return local?.nome ?? 'Local que não existe mais'
}

/** "16/12/2026": a data da sugestão, no fuso de quem vê. */
export function dataDaSugestao(sugestao: Pick<Sugestao, 'criado_em'>): string {
  return new Date(sugestao.criado_em).toLocaleDateString('pt-BR')
}

/** Um campo no "antes e depois" de uma mudança. */
export type Diferenca = { campo: string; antes: string; depois: string; mudou: boolean }

type Nomes = {
  categorias: ReadonlyMap<string, Pick<Categoria, 'nome'>>
  classes: ReadonlyMap<string, Classe>
}

/** As características em texto, uma por linha ("Estilo: Lembrancinhas"); sem nenhuma, "—". */
function caracteristicasEmTexto(caracteristicas: readonly Caracteristica[]): string {
  return caracteristicas.length > 0 ? caracteristicas.map(textoDaCaracteristica).join('\n') : '—'
}

/** Os campos de um local, em texto, como o admin compara. */
export function camposEmTexto(
  local: Omit<DadosSugeridos, 'x' | 'y'>,
  { categorias, classes }: Nomes,
): { campo: string; valor: string }[] {
  const classe = local.classe_id ? classes.get(local.classe_id) : undefined
  const vazio = (texto: string | null) => (texto && texto.trim() !== '' ? texto : '—')
  return [
    { campo: 'Nome', valor: local.nome },
    {
      campo: 'Categoria',
      valor: categorias.get(local.categoria_id)?.nome ?? local.categoria_id,
    },
    {
      campo: 'Classe',
      valor: classe ? rotuloDaClasse(classe, maeDaClasse(classe, classes)) : vazio(local.classe_id),
    },
    { campo: 'Região', valor: vazio(local.regiao) },
    { campo: 'Itens', valor: local.itens.length > 0 ? local.itens.join('\n') : '—' },
    { campo: 'Descrição', valor: vazio(local.detalhes) },
    { campo: 'Características', valor: caracteristicasEmTexto(local.caracteristicas ?? []) },
    { campo: 'Situação', valor: local.status === 'a_confirmar' ? 'A confirmar' : 'Confirmado' },
  ]
}

/**
 * O antes (o local de agora) e o depois (a sugestão) de cada campo. As características do local
 * vêm do banco como JSON; a sugestão sem elas (de antes da #97) não mexe nelas.
 */
export function diferencas(
  local: Omit<DadosSugeridos, 'x' | 'y' | 'status' | 'caracteristicas'> & {
    status: string
    caracteristicas?: unknown
  },
  dados: DadosSugeridos,
  nomes: Nomes,
): Diferenca[] {
  const caracteristicas = lerCaracteristicas(local.caracteristicas)
  const antes = camposEmTexto(
    {
      ...local,
      caracteristicas,
      status: local.status === 'a_confirmar' ? 'a_confirmar' : 'confirmado',
    },
    nomes,
  )
  const depois = camposEmTexto(
    { ...dados, caracteristicas: dados.caracteristicas ?? caracteristicas },
    nomes,
  )
  return antes.map(({ campo, valor }, indice) => {
    const novo = depois[indice]?.valor ?? valor
    return { campo, antes: valor, depois: novo, mudou: novo !== valor }
  })
}
