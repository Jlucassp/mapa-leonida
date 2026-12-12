import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import {
  atualizarLocal,
  criarLocal,
  excluirLocal,
  listarCategorias,
  listarClasses,
  listarLocais,
  type AlteracaoDoLocal,
  type Local,
  type NovoLocal,
} from './api'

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

/** As classes dentro dos tipos (US-18): como as categorias, uma vez por sessão. */
export function useClasses() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: ['classes'],
    queryFn: () => (supabase ? listarClasses(supabase) : Promise.resolve([])),
    enabled: supabase !== null && usuario !== null,
    staleTime: Infinity,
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

/** A lista com um local trocado pela versão nova (o resto fica igual). */
export function trocarNaLista(
  lista: readonly Local[],
  id: string,
  alteracao: AlteracaoDoLocal,
): Local[] {
  return lista.map((local) => (local.id === id ? { ...local, ...alteracao } : local))
}

type Atualizacao = { id: string; alteracao: AlteracaoDoLocal }

/**
 * Editar ou mudar a posição (US-06). Otimista: o pino e o detalhe mudam na hora; se o
 * banco recusar, voltam como estavam. Quando o banco responde, fica a versão dele.
 */
export function useAtualizarLocal() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  const chave = chaveDosLocais(usuario?.id)
  return useMutation({
    mutationFn: ({ id, alteracao }: Atualizacao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return atualizarLocal(supabase, id, alteracao)
    },
    onMutate: async ({ id, alteracao }: Atualizacao) => {
      await consultas.cancelQueries({ queryKey: chave })
      const antes = consultas.getQueryData<Local[]>(chave)
      consultas.setQueryData<Local[]>(chave, (lista = []) => trocarNaLista(lista, id, alteracao))
      return { antes }
    },
    onError: (_erro, _variaveis, contexto) => {
      if (contexto?.antes) consultas.setQueryData(chave, contexto.antes)
    },
    onSuccess: (local) => {
      consultas.setQueryData<Local[]>(chave, (lista = []) => trocarNaLista(lista, local.id, local))
    },
  })
}

/**
 * Excluir (US-07). Não é otimista: o pino só some quando o banco confirma, e a janela de
 * confirmação mostra "Excluindo…" enquanto isso.
 */
export function useExcluirLocal() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (local: Local) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return excluirLocal(supabase, local)
    },
    onSuccess: (_nada, local) => {
      consultas.setQueryData<Local[]>(chaveDosLocais(usuario?.id), (lista = []) =>
        lista.filter((item) => item.id !== local.id),
      )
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

/** Em ordem alfabética (pt-BR), como a lista do protótipo. */
export function emOrdemDeNome(locais: readonly Local[]): Local[] {
  return [...locais].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** RN-02: sem `x`/`y` o local é válido, mas não vira pino; fica na seção "Sem posição". */
export function temPosicao(local: Pick<Local, 'x' | 'y'>): boolean {
  return local.x !== null && local.y !== null
}
