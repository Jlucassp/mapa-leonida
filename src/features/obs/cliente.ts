import { createClient } from '@supabase/supabase-js'
import type { ClienteSupabase } from '../../lib/supabase'
import type { Database } from '../../types/database'

/**
 * Cliente do Supabase da página no OBS: sempre anônimo. Não lê nem guarda sessão, não renova
 * token e não procura login no endereço (o fragmento ali é a chave do link). Assim, aberta
 * num navegador em que o João entrou, a página continua sem a sessão dele.
 *
 * Fica fora de `lib/supabase.ts` de propósito: importar aquele arquivo já cria o cliente do
 * app, com a sessão salva neste navegador.
 */
export function clienteDaLive(
  url: string | undefined,
  chave: string | undefined,
): ClienteSupabase | null {
  if (!url || !chave) return null
  return createClient<Database>(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
