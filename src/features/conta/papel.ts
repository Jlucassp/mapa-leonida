import { useQuery } from '@tanstack/react-query'
import { supabase, type ClienteSupabase } from '../../lib/supabase'
import { useSessao } from './sessao'

/**
 * Quem está usando o mapa (US-22, ADR-0009): sem login, o visitante só vê; quem entrou
 * (usuário padrão) marca o "já peguei" e manda sugestões; o admin cuida dos locais.
 */
export type Papel = 'visitante' | 'usuario' | 'admin'

/** Pergunta ao banco se quem entrou é admin (a lista de admins não sai do banco). */
export async function perguntarSeEhAdmin(cliente: ClienteSupabase): Promise<boolean> {
  const { data, error } = await cliente.rpc('eh_admin')
  if (error) throw error
  return data
}

/**
 * O papel de quem está usando. Enquanto o banco não responde, ou se a pergunta falhar, quem
 * entrou é usuário padrão: nenhum botão do admin aparece antes da hora (e o banco recusaria).
 */
export function usePapel(): Papel {
  const { usuario } = useSessao()
  const ehAdmin = useQuery({
    queryKey: ['eh_admin', usuario?.id],
    queryFn: () => (supabase ? perguntarSeEhAdmin(supabase) : Promise.resolve(false)),
    enabled: supabase !== null && usuario !== null,
    staleTime: Infinity,
  })
  if (!usuario) return 'visitante'
  return ehAdmin.data === true ? 'admin' : 'usuario'
}
