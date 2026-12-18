import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import { CHAVE_DAS_ETAPAS } from '../etapas/consultas'
import {
  atualizarLocal,
  criarLocal,
  excluirLocal,
  listarCategorias,
  listarClasses,
  listarEncontrados,
  listarLocais,
  listarPautas,
  marcarEncontrado,
  salvarPauta,
  type AlteracaoDoLocal,
  type LinhaDoLocal,
  type Local,
  type NovoLocal,
  type Pauta,
} from './api'

// Dados do servidor com TanStack Query (docs/03-arquitetura.md). O mapa é aberto (ADR-0009):
// os locais, as categorias e as classes são os mesmos para todos, com ou sem login. O "já
// peguei" e as pautas são de cada conta: a chave leva o id do usuário, e ao sair somem.

export const CHAVE_DOS_LOCAIS = ['locais'] as const

export function chaveDosEncontrados(usuarioId: string | undefined) {
  return ['encontrados', usuarioId] as const
}

export function chaveDasPautas(usuarioId: string | undefined) {
  return ['pautas', usuarioId] as const
}

export function useLocais() {
  return useQuery({
    queryKey: CHAVE_DOS_LOCAIS,
    queryFn: () => (supabase ? listarLocais(supabase) : Promise.resolve([])),
    enabled: supabase !== null,
  })
}

export function useCategorias() {
  return useQuery({
    queryKey: ['categorias'],
    queryFn: () => (supabase ? listarCategorias(supabase) : Promise.resolve([])),
    enabled: supabase !== null,
    staleTime: Infinity, // os tipos só mudam com uma migração nova
  })
}

/** As classes dentro dos tipos (US-18): como as categorias, uma vez por sessão. */
export function useClasses() {
  return useQuery({
    queryKey: ['classes'],
    queryFn: () => (supabase ? listarClasses(supabase) : Promise.resolve([])),
    enabled: supabase !== null,
    staleTime: Infinity,
  })
}

/** Os locais que quem entrou já pegou (US-10), como um conjunto de ids. */
export function useEncontrados() {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaveDosEncontrados(usuario?.id),
    queryFn: async () => new Set(supabase ? await listarEncontrados(supabase) : []),
    enabled: supabase !== null && usuario !== null,
  })
}

/** As pautas, por local: só para o admin (para os outros, a RLS devolve nada). */
export function usePautas(ehAdmin: boolean) {
  const { usuario } = useSessao()
  return useQuery({
    queryKey: chaveDasPautas(usuario?.id),
    queryFn: async () =>
      new Map((supabase ? await listarPautas(supabase) : []).map((p) => [p.local_id, p.texto])),
    enabled: supabase !== null && usuario !== null && ehAdmin,
  })
}

const NADA_ENCONTRADO: ReadonlySet<string> = new Set()
const SEM_PAUTAS: ReadonlyMap<string, string> = new Map()

/** As linhas do banco com o "já peguei" de quem entrou e a pauta (do admin), para a tela. */
export function juntarLocais(
  linhas: readonly LinhaDoLocal[],
  encontrados: ReadonlySet<string> = NADA_ENCONTRADO,
  pautas: ReadonlyMap<string, string> = SEM_PAUTAS,
): Local[] {
  return linhas.map((linha) => ({
    ...linha,
    coletado: encontrados.has(linha.id),
    pauta: pautas.get(linha.id) ?? null,
  }))
}

export function useCriarLocal() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (novo: NovoLocal) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return criarLocal(supabase, novo)
    },
    // O local novo entra na lista na hora: o pino aparece sem esperar outra consulta.
    onSuccess: (local) => colocarNaLista(consultas, [local]),
  })
}

/** Põe locais recém-criados (cadastro, importação, sugestão aprovada) na lista da tela. */
export function colocarNaLista(
  consultas: ReturnType<typeof useQueryClient>,
  novos: readonly LinhaDoLocal[],
) {
  consultas.setQueryData<LinhaDoLocal[]>(CHAVE_DOS_LOCAIS, (antes = []) => [...antes, ...novos])
}

/** A lista com um local trocado pela versão nova (o resto fica igual). */
export function trocarNaLista<T extends { id: string }>(
  lista: readonly T[],
  id: string,
  alteracao: Partial<T>,
): T[] {
  return lista.map((local) => (local.id === id ? { ...local, ...alteracao } : local))
}

type Atualizacao = { id: string; alteracao: AlteracaoDoLocal }

/**
 * Editar ou mudar a posição (US-06). Otimista: o pino e o cartão mudam na hora; se o
 * banco recusar, voltam como estavam. Quando o banco responde, fica a versão dele.
 */
export function useAtualizarLocal() {
  const consultas = useQueryClient()
  const chave = CHAVE_DOS_LOCAIS
  return useMutation({
    mutationFn: ({ id, alteracao }: Atualizacao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return atualizarLocal(supabase, id, alteracao)
    },
    onMutate: async ({ id, alteracao }: Atualizacao) => {
      await consultas.cancelQueries({ queryKey: chave })
      const antes = consultas.getQueryData<LinhaDoLocal[]>(chave)
      consultas.setQueryData<LinhaDoLocal[]>(chave, (lista = []) =>
        trocarNaLista(lista, id, alteracao),
      )
      return { antes }
    },
    onError: (_erro, _variaveis, contexto) => {
      if (contexto?.antes) consultas.setQueryData(chave, contexto.antes)
    },
    onSuccess: (local) => {
      consultas.setQueryData<LinhaDoLocal[]>(chave, (lista = []) =>
        trocarNaLista(lista, local.id, local),
      )
    },
  })
}

/**
 * Excluir (US-07). Não é otimista: o pino só some quando o banco confirma, e a janela de
 * confirmação mostra "Excluindo…" enquanto isso. As etapas do local saem em cascata no banco
 * (#95): elas vêm de novo.
 */
export function useExcluirLocal() {
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (local: Local) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return excluirLocal(supabase, local)
    },
    onSuccess: (_nada, local) => {
      consultas.setQueryData<LinhaDoLocal[]>(CHAVE_DOS_LOCAIS, (lista = []) =>
        lista.filter((item) => item.id !== local.id),
      )
      void consultas.invalidateQueries({ queryKey: CHAVE_DAS_ETAPAS })
    },
  })
}

/**
 * "Já peguei" (US-10) de quem entrou. Quando o banco responde, o conjunto do cache fica
 * como pedido; se recusar, fica como estava (quem chamou avisa).
 */
export function useMarcarEncontrado() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  const chave = chaveDosEncontrados(usuario?.id)
  return useMutation({
    mutationFn: ({ localId, encontrado }: { localId: string; encontrado: boolean }) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return marcarEncontrado(supabase, localId, encontrado)
    },
    onSuccess: (_nada, { localId, encontrado }) => {
      consultas.setQueryData<ReadonlySet<string>>(chave, (antes = new Set()) => {
        const depois = new Set(antes)
        if (encontrado) depois.add(localId)
        else depois.delete(localId)
        return depois
      })
    },
  })
}

/** Grava a pauta de um local (só o admin) e atualiza o cache. */
export function useSalvarPauta() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  const chave = chaveDasPautas(usuario?.id)
  return useMutation({
    mutationFn: ({ localId, texto }: { localId: string; texto: Pauta['texto'] | null }) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return salvarPauta(supabase, localId, texto)
    },
    onSuccess: (_nada, { localId, texto }) => {
      consultas.setQueryData<ReadonlyMap<string, string>>(chave, (antes = new Map()) => {
        const depois = new Map(antes)
        if (texto) depois.set(localId, texto)
        else depois.delete(localId)
        return depois
      })
    },
  })
}

/** Regiões já usadas, sem repetir, em ordem alfabética: sugestões do campo Região (RF-19). */
export function regioesUsadas(locais: readonly Pick<Local, 'regiao'>[]): string[] {
  const regioes = new Set(
    locais.map((local) => local.regiao?.trim() ?? '').filter((regiao) => regiao !== ''),
  )
  return [...regioes].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Em ordem alfabética (pt-BR), como a lista do protótipo. */
export function emOrdemDeNome<T extends Pick<Local, 'nome'>>(locais: readonly T[]): T[] {
  return [...locais].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** RN-02: sem `x`/`y` o local é válido, mas não vira pino; fica na seção "Sem posição". */
export function temPosicao<T extends Pick<Local, 'x' | 'y'>>(
  local: T,
): local is T & { x: number; y: number } {
  return local.x !== null && local.y !== null
}
