// Apoio aos testes ponta a ponta.
import type { Page } from '@playwright/test'
import { SUPABASE_FALSO } from './supabase-falso.ts'

export { SUPABASE_FALSO }

/** Onde o cliente do Supabase guarda a sessão: sb-<primeira parte do endereço>-auth-token. */
export const CHAVE_DA_SESSAO = `sb-${new URL(SUPABASE_FALSO).hostname.split('.')[0]}-auth-token`

const agora = () => Math.floor(Date.now() / 1000)

/** Um JWT só no formato: o cliente lê a validade; ninguém confere a assinatura aqui. */
export function tokenFalso(validadeEmSegundos = 3600): string {
  const parte = (objeto: object) => Buffer.from(JSON.stringify(objeto)).toString('base64url')
  const cabecalho = parte({ alg: 'HS256', typ: 'JWT' })
  const corpo = parte({ sub: 'u1', exp: agora() + validadeEmSegundos, role: 'authenticated' })
  return `${cabecalho}.${corpo}.assinatura`
}

/**
 * Sessão no formato que o Supabase devolve e o cliente guarda. Validade negativa = sessão
 * vencida (o token de acesso dura 1 hora; o refresh token renova).
 */
export function sessaoFalsa({ validadeEmSegundos = 3600, refreshToken = 'renovar' } = {}) {
  return {
    access_token: tokenFalso(validadeEmSegundos),
    refresh_token: refreshToken,
    token_type: 'bearer',
    expires_in: validadeEmSegundos,
    expires_at: agora() + validadeEmSegundos,
    user: {
      id: '11111111-1111-1111-1111-111111111111',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'joao@exemplo.com',
      app_metadata: { provider: 'email' },
      user_metadata: {},
      created_at: '2026-12-01T00:00:00Z',
    },
  }
}

/** Deixa uma sessão salva neste navegador antes de o app abrir (como quem já entrou antes). */
export async function salvarSessao(page: Page, sessao = sessaoFalsa()) {
  await page.addInitScript(([chave, valor]) => window.localStorage.setItem(chave, valor), [
    CHAVE_DA_SESSAO,
    JSON.stringify(sessao),
  ] as const)
}
