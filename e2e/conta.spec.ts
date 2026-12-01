import { expect, test, type Page } from '@playwright/test'
import { SUPABASE_FALSO } from './suporte.ts'

// US-02 no navegador. O Supabase é falso (playwright.config.ts): cada teste responde aos
// pedidos de login no lugar dele. Assim dá para ver o que o app pede e como reage.

// Onde o cliente do Supabase guarda a sessão: sb-<primeira parte do endereço>-auth-token.
const CHAVE_DA_SESSAO = `sb-${new URL(SUPABASE_FALSO).hostname.split('.')[0]}-auth-token`

/** Um JWT só no formato: o cliente lê a validade, ninguém confere a assinatura aqui. */
function tokenFalso(): string {
  const parte = (objeto: object) => Buffer.from(JSON.stringify(objeto)).toString('base64url')
  const validade = Math.floor(Date.now() / 1000) + 3600
  return `${parte({ alg: 'HS256', typ: 'JWT' })}.${parte({ sub: 'u1', exp: validade, role: 'authenticated' })}.assinatura`
}

async function entrarComSessaoSalva(page: Page) {
  const sessao = {
    access_token: tokenFalso(),
    refresh_token: 'renovar',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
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
  await page.addInitScript(([chave, valor]) => window.localStorage.setItem(chave, valor), [
    CHAVE_DA_SESSAO,
    JSON.stringify(sessao),
  ] as const)
}

test.describe('conta (US-02)', () => {
  test('sem login: "Entrar" pede o link mágico para o e-mail digitado, no fluxo PKCE', async ({
    page,
  }) => {
    const pedidos: { url: URL; corpo: Record<string, unknown> }[] = []
    await page.route(`${SUPABASE_FALSO}/auth/v1/otp**`, async (rota) => {
      pedidos.push({
        url: new URL(rota.request().url()),
        corpo: rota.request().postDataJSON() as Record<string, unknown>,
      })
      await rota.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })

    await page.goto('/')
    await page.getByRole('banner').getByRole('button', { name: 'Entrar' }).click()
    const janela = page.getByRole('dialog', { name: 'Entrar' })
    await expect(janela.getByText('Entre para ver e salvar seus locais.')).toBeVisible()

    await janela.getByLabel('E-mail').fill('joao@exemplo.com')
    await janela.getByRole('button', { name: 'Enviar link de acesso' }).click()
    await expect(janela.getByRole('status')).toContainText('Enviamos um link para joao@exemplo.com')

    expect(pedidos).toHaveLength(1)
    const [pedido] = pedidos
    expect(pedido?.corpo['email']).toBe('joao@exemplo.com')
    expect(pedido?.corpo['code_challenge_method']).toBe('s256') // PKCE
    expect(pedido?.url.searchParams.get('redirect_to')).toBe('http://localhost:5180/')

    // Esc fecha a janela (<dialog> nativo).
    await page.keyboard.press('Escape')
    await expect(janela).toBeHidden()
  })

  test('"Entrar com GitHub" leva ao login do GitHub pelo Supabase, voltando para o app', async ({
    page,
  }) => {
    await page.route(`${SUPABASE_FALSO}/auth/v1/authorize**`, (rota) =>
      rota.fulfill({ status: 200, contentType: 'text/html', body: '<p>GitHub (de mentira)</p>' }),
    )

    await page.goto('/')
    await page.getByRole('banner').getByRole('button', { name: 'Entrar' }).click()
    await page.getByRole('button', { name: 'Entrar com GitHub' }).click()

    await page.waitForURL(`${SUPABASE_FALSO}/auth/v1/authorize**`)
    const destino = new URL(page.url())
    expect(destino.searchParams.get('provider')).toBe('github')
    expect(destino.searchParams.get('redirect_to')).toBe('http://localhost:5180/')
    expect(destino.searchParams.get('code_challenge_method')).toBe('s256')
  })

  test('logado: mostra o e-mail e "Sair"; ao sair, a sessão sai do navegador', async ({ page }) => {
    await entrarComSessaoSalva(page)
    await page.route(`${SUPABASE_FALSO}/auth/v1/logout**`, (rota) => rota.fulfill({ status: 204 }))

    await page.goto('/')
    const barra = page.getByRole('banner')
    await expect(barra.getByText('joao@exemplo.com')).toBeVisible()

    await barra.getByRole('button', { name: 'Sair' }).click()

    await expect(barra.getByRole('button', { name: 'Entrar' })).toBeVisible()
    await expect(barra.getByText('joao@exemplo.com')).toBeHidden()
    expect(await page.evaluate((chave) => localStorage.getItem(chave), CHAVE_DA_SESSAO)).toBeNull()
  })

  test('link que falhou (expirado) abre a janela com o aviso e limpa a URL', async ({ page }) => {
    await page.goto(
      '/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    )

    const janela = page.getByRole('dialog', { name: 'Entrar' })
    await expect(janela.getByRole('alert')).toHaveText(
      'O link expirou ou já foi usado. Peça um novo aqui.',
    )
    await expect(page).toHaveURL('http://localhost:5180/')
  })
})
