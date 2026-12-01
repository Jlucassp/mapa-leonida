import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

export type ClienteSupabase = SupabaseClient<Database>

/**
 * Cria o cliente do Supabase, ou devolve `null` se faltar alguma das variáveis: assim o app
 * roda sem elas (no CI, ou sem `.env.local`), só que sem login.
 *
 * Login no fluxo PKCE: a volta do login traz um código de uso único, trocado pela sessão com
 * uma chave que só este navegador tem. Por isso o link mágico precisa ser aberto no mesmo
 * navegador em que foi pedido.
 */
export function criarCliente(
  url: string | undefined,
  chave: string | undefined,
): ClienteSupabase | null {
  if (!url || !chave) return null
  return createClient<Database>(url, chave, { auth: { flowType: 'pkce' } })
}

/** Cliente único do app (ADR-0005: só a chave pública vai para o navegador). */
export const supabase = criarCliente(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
