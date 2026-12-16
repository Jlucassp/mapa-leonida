import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import { atualizarLocal, criarLocal, type LinhaDoLocal } from '../locais/api'
import { CHAVE_DOS_LOCAIS, colocarNaLista, trocarNaLista } from '../locais/consultas'
import type { PrintPronto } from '../prints/comprimir'
import { chaveDosPrints } from '../prints/consultas'
import {
  concluirAprovacao,
  enviarSugestao,
  listarPrintsSugeridos,
  listarSugestoes,
  recusarSugestao,
  resolverProblema,
  type NovaSugestao,
} from './api'
import type { DadosSugeridos, Sugestao } from './dados'

export function chaveDasSugestoes(usuarioId: string | undefined) {
  return ['sugestoes', usuarioId] as const
}

/** As sugestões de quem entrou (usuário padrão) ou todas (admin): quem decide é a RLS. */
export function useSugestoes() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaveDasSugestoes(usuario?.id),
    queryFn: () => (supabase ? listarSugestoes(supabase) : Promise.resolve([])),
    enabled: supabase !== null && usuario !== null,
  })
}

/** Os prints de uma sugestão, para o admin revisar. */
export function usePrintsSugeridos(sugestaoId: string | undefined) {
  return useQuery({
    queryKey: ['prints-sugeridos', sugestaoId],
    queryFn: () =>
      supabase && sugestaoId ? listarPrintsSugeridos(supabase, sugestaoId) : Promise.resolve([]),
    enabled: supabase !== null && sugestaoId !== undefined,
    staleTime: 50 * 60 * 1000, // as URLs assinadas valem 1 hora
  })
}

/** Manda uma sugestão (com os prints) e recarrega a lista "Suas sugestões". */
export function useEnviarSugestao() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: ({
      nova,
      prints = [],
      aoProgresso,
    }: {
      nova: NovaSugestao
      prints?: readonly PrintPronto[]
      aoProgresso?: (feitos: number, total: number) => void
    }) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return enviarSugestao(supabase, nova, prints, aoProgresso)
    },
    onSettled: () => consultas.invalidateQueries({ queryKey: chaveDasSugestoes(usuario?.id) }),
  })
}

/**
 * O que vem depois de salvar o local de uma sugestão aprovada (direto ou pelo "Ajustar"):
 * marca a sugestão como aprovada, passa os prints dela para o local e recarrega as listas.
 */
export function useConcluirAprovacao() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return async (sugestao: Pick<Sugestao, 'id'>, local: Pick<LinhaDoLocal, 'id' | 'owner_id'>) => {
    if (!supabase) throw new Error('Supabase não configurado')
    try {
      return await concluirAprovacao(supabase, sugestao, local)
    } finally {
      await Promise.all([
        consultas.invalidateQueries({ queryKey: chaveDasSugestoes(usuario?.id) }),
        consultas.invalidateQueries({ queryKey: chaveDosPrints(local.id) }),
      ])
    }
  }
}

/**
 * "Aprovar" na lista de sugestões: cria o local como veio (local novo) ou aplica a mudança,
 * e então conclui a aprovação. O local entra na lista da tela na hora.
 */
export function useAprovarSugestao() {
  const consultas = useQueryClient()
  const concluir = useConcluirAprovacao()
  return useMutation({
    mutationFn: async ({ sugestao, dados }: { sugestao: Sugestao; dados: DadosSugeridos }) => {
      if (!supabase) throw new Error('Supabase não configurado')
      const { x, y, ...campos } = dados
      let local: LinhaDoLocal
      if (sugestao.tipo === 'novo') {
        const ponto = x != null && y != null ? { x, y } : null
        local = await criarLocal(supabase, { ...campos, x: ponto?.x ?? null, y: ponto?.y ?? null })
        colocarNaLista(consultas, [local])
      } else {
        if (!sugestao.local_id) throw new Error('Mudança sem local')
        local = await atualizarLocal(supabase, sugestao.local_id, campos)
        consultas.setQueryData<LinhaDoLocal[]>(CHAVE_DOS_LOCAIS, (lista = []) =>
          trocarNaLista(lista, local.id, local),
        )
      }
      const { falhasDosPrints } = await concluir(sugestao, local)
      return { local, falhasDosPrints }
    },
  })
}

/** Recusar: apaga a sugestão e os prints dela. */
export function useRecusarSugestao() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (sugestao: Sugestao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return recusarSugestao(supabase, sugestao)
    },
    onSuccess: (_nada, sugestao) => {
      consultas.setQueryData<Sugestao[]>(chaveDasSugestoes(usuario?.id), (lista = []) =>
        lista.filter((item) => item.id !== sugestao.id),
      )
    },
  })
}

/** Problema: marcar como resolvido. */
export function useResolverProblema() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (sugestao: Sugestao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return resolverProblema(supabase, sugestao)
    },
    onSuccess: (_nada, sugestao) => {
      consultas.setQueryData<Sugestao[]>(chaveDasSugestoes(usuario?.id), (lista = []) =>
        trocarNaLista(lista, sugestao.id, { situacao: 'resolvida' }),
      )
    },
  })
}
