// Apoio aos testes ponta a ponta.
import { expect, type Page } from '@playwright/test'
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

/** Um PNG de verdade, desenhado num canvas do navegador (o print "do PS5"). */
export async function imagemPng(page: Page, largura: number, altura: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    ([l, a]) => {
      const canvas = document.createElement('canvas')
      canvas.width = l
      canvas.height = a
      const contexto = canvas.getContext('2d')
      if (!contexto) throw new Error('sem canvas')
      contexto.fillStyle = '#2f90b0'
      contexto.fillRect(0, 0, l, a)
      contexto.fillStyle = '#ff5a4e'
      contexto.fillRect(l / 4, a / 4, l / 2, a / 2)
      return canvas.toDataURL('image/png').split(',')[1] ?? ''
    },
    [largura, altura] as const,
  )
  return Buffer.from(base64, 'base64')
}

/**
 * Espera a animação de zoom que um clique começou acabar. O Leaflet a começa no quadro
 * seguinte ao clique (e põe esta classe no mapa): conferir antes disso passa direto, e o
 * próximo clique, no meio da animação, é ignorado.
 */
export async function esperarZoom(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((pronto) =>
        requestAnimationFrame(() => requestAnimationFrame(() => pronto())),
      ),
  )
  await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0)
}

/**
 * Abre um item do "Menu" do rodapé da barra lateral (#81) e devolve a janela que ele abre
 * ("Na live (OBS)" e "Exportar e importar" são do admin).
 */
export async function abrirDoMenu(page: Page, item: 'Na live (OBS)' | 'Exportar e importar') {
  const barra = page.getByRole('complementary', { name: 'Locais' })
  await barra.getByRole('button', { name: 'Menu' }).click()
  await barra.getByRole('button', { name: item }).click()
  const janela = page.getByRole('dialog', { name: item })
  await expect(janela).toBeVisible()
  return janela
}

/** Abre, pela barra lateral, a lista dos locais sem posição no mapa e devolve a seção dela. */
export async function abrirSemPosicao(page: Page, quantos: number) {
  const barra = page.getByRole('complementary', { name: 'Locais' })
  await barra.getByRole('button', { name: `Sem posição no mapa (${quantos})` }).click()
  return barra.getByRole('region', { name: `Sem posição no mapa (${quantos})` })
}
