import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import { criarLocal, listarCategorias, listarLocais, type Local, type NovoLocal } from './api'

// Dados do servidor com TanStack Query (docs/03-arquitetura.md). A chave leva o id do
// usuário: ao sair, os locais somem da tela (US-02) e não vazam para outra conta.

export function chaveDosLocais(usuarioId: string | undefined) {
  return ['locais', usuarioId] as const
}

export function useLocais() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaveDosLocais(usuario?.id),
    queryFn: () => (supabase ? listarLocais(supabase) : Promise.resolve([])),
    enabled: supabase !== null && usuario !== null,
  })
}

export function useCategorias() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: ['categorias'],
    queryFn: () => (supabase ? listarCategorias(supabase) : Promise.resolve([])),
    enabled: supabase !== null && usuario !== null, // a RLS só deixa ler quem entrou
    staleTime: Infinity, // os tipos só mudam com uma migração nova
  })
}

export function useCriarLocal() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (novo: NovoLocal) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return criarLocal(supabase, novo)
    },
    // O local novo entra na lista na hora: o pino aparece sem esperar outra consulta.
    onSuccess: (local) => {
      consultas.setQueryData<Local[]>(chaveDosLocais(usuario?.id), (antes = []) => [
        ...antes,
        local,
      ])
    },
  })
}

/** Regiões já usadas, sem repetir, em ordem alfabética: sugestões do campo Região (RF-19). */
export function regioesUsadas(locais: readonly Local[]): string[] {
  const regioes = new Set(
    locais.map((local) => local.regiao?.trim() ?? '').filter((regiao) => regiao !== ''),
  )
  return [...regioes].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}
