import { useMutation, useQueryClient } from '@tanstack/react-query'
import { montarSequencias } from '../../lib/etapas'
import { montarExportacao, nomeDoArquivo } from '../../lib/exportacao'
import { supabase } from '../../lib/supabase'
import { useSessao } from '../conta/sessao'
import { listarDadosDasEtapas } from '../etapas/api'
import { CHAVE_DAS_ETAPAS } from '../etapas/consultas'
import type { Local } from '../locais/api'
import { chaveDasPautas, chaveDosEncontrados, colocarNaLista } from '../locais/consultas'
import { criarLocais, listarCaminhosDosPrints, type PlanoDaImportacao } from './api'
import { baixarArquivo } from './baixar'

/**
 * Exportar (RF-43): busca os caminhos dos prints e as etapas (#95), monta o JSON e baixa.
 * Devolve o nome.
 */
export async function exportarLocais(locais: readonly Local[]): Promise<string> {
  if (!supabase) throw new Error('Supabase não configurado')
  const [caminhos, etapas] = await Promise.all([
    listarCaminhosDosPrints(supabase),
    listarDadosDasEtapas(supabase),
  ])
  const sequencias = montarSequencias(
    etapas.sequencias,
    etapas.etapas,
    new Set(locais.map((local) => local.id)),
  )
  const nome = nomeDoArquivo()
  baixarArquivo(
    nome,
    JSON.stringify(montarExportacao(locais, caminhos, new Date(), sequencias), null, 2),
  )
  return nome
}

/**
 * Importar (RF-44, só o admin): cria os locais e põe todos no mapa sem recarregar a lista;
 * as pautas, os "já peguei" e as etapas vêm da próxima consulta.
 */
export function useImportarLocais() {
  const { usuario } = useSessao()
  const consultas = useQueryClient()
  return useMutation({
    mutationFn: (plano: PlanoDaImportacao) => {
      if (!supabase) throw new Error('Supabase não configurado')
      return criarLocais(supabase, plano)
    },
    onSuccess: ({ criados }) => {
      colocarNaLista(consultas, criados)
      void consultas.invalidateQueries({ queryKey: chaveDasPautas(usuario?.id) })
      void consultas.invalidateQueries({ queryKey: chaveDosEncontrados(usuario?.id) })
      void consultas.invalidateQueries({ queryKey: CHAVE_DAS_ETAPAS })
    },
  })
}
