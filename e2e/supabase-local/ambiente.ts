// Endereços e chave pública do Supabase local (`npm run db:start`), lidos da CLI do Supabase.
// Usado pelo playwright.supabase-local.config.ts, que roda no Node.
import { execSync } from 'node:child_process'

export type SupabaseLocal = {
  /** API (login, banco e Storage), como a Project URL do Supabase de verdade. */
  url: string
  /** A chave pública, a mesma que vai para o navegador (nunca a secreta). */
  chavePublica: string
  /** Caixa de e-mails do Supabase local: os links mágicos chegam aqui. */
  mailpit: string
}

export function supabaseLocal(): SupabaseLocal {
  let saida: string
  try {
    saida = execSync('npx supabase status -o json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    throw new Error(
      'O Supabase local não está no ar. Abra o Docker, rode `npm run db:start` e tente de novo.',
    )
  }
  const status = JSON.parse(saida) as Record<string, string | undefined>
  const url = status['API_URL']
  const chavePublica = status['PUBLISHABLE_KEY'] ?? status['ANON_KEY']
  const mailpit = status['MAILPIT_URL']
  if (!url || !chavePublica || !mailpit) {
    throw new Error(
      'O `supabase status` não trouxe API_URL, a chave pública e MAILPIT_URL. Confira se o ' +
        'Supabase local subiu inteiro (`npm run db:start`).',
    )
  }
  return { url, chavePublica, mailpit }
}
