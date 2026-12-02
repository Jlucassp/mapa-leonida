import { useMutation, useQueryClient } from '@tanstack/react-query'
import { montarExportacao, nomeDoArquivo } from '../../lib/exportacao'
import type { LocalParaImportar } from '../../lib/importacao'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import type { Local } from '../locais/api'
import { chaveDosLocais } from '../locais/consultas'
import { criarLocais, listarCaminhosDosPrints } from './api'
import { baixarArquivo } from './baixar'

/** Exportar (RF-43): busca os caminhos dos prints, monta o JSON e baixa. Devolve o nome. */
export async function exportarLocais(locais: readonly Local[]): Promise<string> {
  if (!supabase) throw new Error('Supabase não configurado')
  const caminhos = await listarCaminhosDosPrints(supabase)
  const nome = nomeDoArquivo()
  baixarArquivo(nome, JSON.stringify(montarExportacao(locais, caminhos), null, 2))
  return nome
}

/** Importar (RF-44): cria os locais e põe todos no mapa sem recarregar a lista. */
export function useImportarLocais() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (novos: readonly LocalParaImportar[]) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return criarLocais(supabase, novos)
    },
    onSuccess: (criados) => {
      consultas.setQueryData<Local[]>(chaveDosLocais(usuario?.id), (antes = []) => [
        ...antes,
        ...criados,
      ])
    },
  })
}
