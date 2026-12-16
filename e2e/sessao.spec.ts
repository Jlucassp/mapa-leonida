import type { Page, Route } from '@playwright/test'
import { expect, test } from './csp.ts'
import { CHAVE_DA_SESSAO, SUPABASE_FALSO, salvarSessao, sessaoFalsa } from './suporte.ts'

// US-03 · Manter a sessão (E2E-07 de docs/06-testes.md). O Supabase é falso: cada teste
// responde aos pedidos de token no lugar dele.

const HOST_DO_SUPABASE = new URL(SUPABASE_FALSO).host

type PedidoDeToken = { tipo: string; corpo: Record<string, unknown> }

/** Responde aos pedidos de token: troca do código do link (pkce) e renovação (refresh_token). */
async function responderToken(
  page: Page,
  resposta: (pedido: PedidoDeToken, rota: Route) => Promise<void>,
): Promise<PedidoDeToken[]> {
  const pedidos: PedidoDeToken[] = []
  await page.route(
    (url) => url.host === HOST_DO_SUPABASE && url.pathname === '/auth/v1/token',
    async (rota) => {
      const pedido = {
        tipo: new URL(rota.request().url()).searchParams.get('grant_type') ?? '',
        corpo: rota.request().postDataJSON() as Record<string, unknown>,
      }
      pedidos.push(pedido)
      await resposta(pedido, rota)
    },
  )
  return pedidos
}

function sessaoGuardada(page: Page) {
  return page.evaluate((chave) => {
    const texto = window.localStorage.getItem(chave)
    return texto ? (JSON.parse(texto) as { refresh_token?: string }) : null
  }, CHAVE_DA_SESSAO)
}

test.describe('sessão (US-03)', () => {
  test('entra pelo link mágico, fecha o navegador, reabre e continua logado', async ({
    browser,
    baseURL,
  }) => {
    // 1. Pede o link (o navegador guarda a chave do PKCE).
    const navegador = await browser.newContext({ baseURL })
    const page = await navegador.newPage()
    await page.route(`${SUPABASE_FALSO}/auth/v1/otp**`, (rota) =>
      rota.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
    )
    const trocas = await responderToken(page, (_pedido, rota) =>
      rota.fulfill({ json: sessaoFalsa() }),
    )
    await page.goto('/')
    await page
      .getByRole('complementary', { name: 'Locais' })
      .getByRole('button', { name: 'Entrar' })
      .click()
    await page.getByLabel('E-mail').fill('joao@exemplo.com')
    await page.getByRole('button', { name: 'Enviar link de acesso' }).click()
    await expect(page.getByRole('dialog', { name: 'Entrar' }).getByRole('status')).toContainText(
      'Enviamos um link',
    )

    // 2. Toca no link do e-mail: o Supabase manda de volta com ?code=.
    await page.goto('/?code=codigo-do-email')
    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
    await expect(page).toHaveURL(`${baseURL}/`) // o código saiu da URL
    expect(trocas).toHaveLength(1)
    expect(trocas[0]?.tipo).toBe('pkce')
    expect(trocas[0]?.corpo['auth_code']).toBe('codigo-do-email')
    expect(typeof trocas[0]?.corpo['code_verifier']).toBe('string')

    // 3. Fecha o navegador; ao reabrir, só sobra o que o site guardou.
    const guardado = await navegador.storageState()
    await navegador.close()

    const reaberto = await browser.newContext({ baseURL, storageState: guardado })
    const denovo = await reaberto.newPage()
    // O banco (locais, tipos) responde vazio; o que importa é o login não ser refeito.
    let pedidosDeLogin = 0
    await denovo.route(
      (url) => url.host === HOST_DO_SUPABASE,
      (rota) => {
        if (new URL(rota.request().url()).pathname.startsWith('/auth/v1/')) {
          pedidosDeLogin++
          return rota.abort()
        }
        return rota.fulfill({ json: [] })
      },
    )
    await denovo.goto('/')

    await expect(
      denovo.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
    expect(pedidosDeLogin).toBe(0) // sessão ainda válida: nem precisou falar com o login
    await reaberto.close()
  })

  test('sessão vencida enquanto o app estava fechado se renova sozinha', async ({ page }) => {
    await salvarSessao(page, sessaoFalsa({ validadeEmSegundos: -60, refreshToken: 'renovar' }))
    const renovacoes = await responderToken(page, (_pedido, rota) =>
      rota.fulfill({ json: sessaoFalsa({ refreshToken: 'renovar-2' }) }),
    )

    await page.goto('/')

    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
    expect(renovacoes.map(({ tipo, corpo }) => ({ tipo, corpo }))).toEqual([
      { tipo: 'refresh_token', corpo: { refresh_token: 'renovar' } },
    ])
    expect((await sessaoGuardada(page))?.refresh_token).toBe('renovar-2')
  })

  test('com o app aberto por muito tempo, a sessão se renova antes de vencer', async ({ page }) => {
    // Relógio simulado: dá para "esperar" minutos sem esperar de verdade.
    await page.clock.install()
    await salvarSessao(page, sessaoFalsa({ validadeEmSegundos: 600, refreshToken: 'renovar' }))
    const renovacoes = await responderToken(page, (_pedido, rota) =>
      rota.fulfill({ json: sessaoFalsa({ refreshToken: 'renovar-2' }) }),
    )

    await page.goto('/')
    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
    expect(renovacoes).toHaveLength(0) // ainda faltam 10 minutos: nada a renovar

    await page.clock.runFor(9 * 60 * 1000) // 9 minutos depois, perto de vencer

    await expect.poll(() => renovacoes.length).toBe(1)
    expect(renovacoes[0]?.corpo).toEqual({ refresh_token: 'renovar' })
    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
  })

  test('se a renovação for recusada (sessão encerrada), volta para "Entrar" sem falar em link', async ({
    page,
  }) => {
    await salvarSessao(page, sessaoFalsa({ validadeEmSegundos: -60 }))
    await responderToken(page, (_pedido, rota) =>
      rota.fulfill({
        status: 400,
        json: {
          code: 400,
          error_code: 'refresh_token_not_found',
          msg: 'Invalid Refresh Token: Refresh Token Not Found',
        },
      }),
    )

    await page.goto('/')

    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Entrar' }),
    ).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(await sessaoGuardada(page)).toBeNull()
  })
})
