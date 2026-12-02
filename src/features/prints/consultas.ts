import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import {
  DURACAO_DA_URL_EM_SEGUNDOS,
  listarPrints,
  sincronizarPrints,
  type MudancasDosPrints,
  type PrintComUrl,
  type ResultadoDosPrints,
} from './api'

export function chaveDosPrints(localId: string | undefined) {
  return ['prints', localId] as const
}

// As URLs assinadas valem 1 hora: a consulta fica "nova" por 50 minutos e renova antes de
// vencer. Reabrir o mesmo local nesse tempo usa as mesmas URLs (e o cache do navegador).
const FRESCA_POR = (DURACAO_DA_URL_EM_SEGUNDOS - 10 * 60) * 1000

/** Os prints do local aberto, com as URLs para mostrar (RF-21). */
export function usePrints(localId: string | undefined) {
  return useQuery({
    queryKey: chaveDosPrints(localId),
    queryFn: () => (supabase && localId ? listarPrints(supabase, localId) : Promise.resolve([])),
    enabled: supabase !== null && localId !== undefined,
    staleTime: FRESCA_POR,
    gcTime: DURACAO_DA_URL_EM_SEGUNDOS * 1000,
  })
}

/**
 * Depois de salvar o local: remove e envia os prints do formulário e recarrega a lista
 * dele. A ordem dos novos continua depois da do último print que já existia.
 */
export function useSincronizarPrints() {
  const consultas = useQueryClient()
  return async (
    local: { id: string; owner_id: string },
    mudancas: MudancasDosPrints,
    aoProgresso?: (feitos: number, total: number) => void,
  ): Promise<ResultadoDosPrints> => {
    if (mudancas.novos.length === 0 && mudancas.removidos.length === 0) {
      return { falhasAoEnviar: 0, falhasAoRemover: 0 }
    }
    if (!supabase) throw new Error('Supabase não configurado')
    const existentes = consultas.getQueryData<PrintComUrl[]>(chaveDosPrints(local.id)) ?? []
    const ordemInicial = existentes.reduce((maior, print) => Math.max(maior, print.ordem + 1), 0)
    const resultado = await sincronizarPrints(supabase, local, mudancas, ordemInicial, aoProgresso)
    await consultas.invalidateQueries({ queryKey: chaveDosPrints(local.id) })
    return resultado
  }
}
