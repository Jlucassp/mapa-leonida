import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import { lerSobreposicao, mostrarNaLive, novaChaveDaLive, type Sobreposicao } from './api'

// A linha da live no cache do TanStack Query, por usuário (como os locais): ao sair, some.

export function chaveDaLive(usuarioId: string | undefined) {
  return ['live', usuarioId] as const
}

/** O link da live (a chave) e o local que está nela; `null` antes de criar o link. */
export function useSobreposicao() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaveDaLive(usuario?.id),
    queryFn: () => (supabase ? lerSobreposicao(supabase) : Promise.resolve(null)),
    enabled: supabase !== null && usuario !== null,
  })
}

/** "Criar link para o OBS" e "Trocar link": a chave nova entra no cache, o local fica. */
export function useNovaChaveDaLive() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: () => {
      if (!supabase) throw new Error('Supabase não configurado')
      return novaChaveDaLive(supabase)
    },
    onSuccess: (chave) => {
      consultas.setQueryData<Sobreposicao | null>(chaveDaLive(usuario?.id), (antes) => ({
        chave,
        local_id: antes?.local_id ?? null,
      }))
    },
  })
}

/**
 * "Mostrar na live" e "Tirar da live". Otimista: o botão muda na hora e volta se o banco
 * recusar. A página no OBS percebe na próxima pergunta (até 5 s).
 */
export function useMostrarNaLive() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  const chave = chaveDaLive(usuario?.id)
  return useMutation({
    mutationFn: (localId: string | null) => {
      if (!supabase || !usuario) throw new Error('Supabase não configurado')
      return mostrarNaLive(supabase, usuario.id, localId)
    },
    onMutate: async (localId: string | null) => {
      await consultas.cancelQueries({ queryKey: chave })
      const antes = consultas.getQueryData<Sobreposicao | null>(chave)
      if (antes) consultas.setQueryData<Sobreposicao>(chave, { ...antes, local_id: localId })
      return { antes }
    },
    onError: (_erro, _localId, contexto) => {
      if (contexto?.antes) consultas.setQueryData(chave, contexto.antes)
    },
    onSuccess: (sobreposicao) => {
      consultas.setQueryData(chave, sobreposicao)
    },
  })
}
