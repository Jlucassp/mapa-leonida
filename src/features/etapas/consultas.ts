import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PedidoDeEtapa, Sequencia } from '../../lib/etapas'
import { supabase } from '../../lib/supabase'
import { listarDadosDasEtapas, salvarEtapasDoLocal } from './api'

// Etapas (#95, US-27): como os locais, as mesmas para todos, com ou sem login (ADR-0009).

export const CHAVE_DAS_ETAPAS = ['etapas'] as const

/** As sequências e as etapas, numa consulta só (as linhas; quem usa monta com montarSequencias). */
export function useEtapas() {
  return useQuery({
    queryKey: CHAVE_DAS_ETAPAS,
    queryFn: () =>
      supabase ? listarDadosDasEtapas(supabase) : Promise.resolve({ sequencias: [], etapas: [] }),
    enabled: supabase !== null,
  })
}

type Gravacao = {
  localId: string
  pedidos: readonly PedidoDeEtapa[]
  /** As sequências como a tela tem agora: de onde sai a ordem nova. */
  sequencias: readonly Sequencia[]
}

/** Grava as etapas de um local (só o admin). Depois, a consulta vem de novo do banco. */
export function useSalvarEtapas() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: ({ localId, pedidos, sequencias }: Gravacao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return salvarEtapasDoLocal(supabase, localId, pedidos, sequencias)
    },
    onSettled: () => consultas.invalidateQueries({ queryKey: CHAVE_DAS_ETAPAS }),
  })
}
