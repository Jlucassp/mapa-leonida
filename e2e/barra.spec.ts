import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-23 e E2E-24 (US-23): a barra lateral no estilo do mapa do jogo. No computador, ela
// empurra o mapa e esconde para o mapa ocupar a tela; no celular, vira gaveta por cima dele, e
// o cartão do local (US-24) abre no mapa e cabe na tela.

test.describe('barra lateral (US-23)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
  })

  test('E2E-23: no computador, a barra fica à esquerda, esconde e volta; o mapa ocupa a tela', async ({
    page,
  }) => {
    await page.goto('/')
    const barra = page.getByRole('complementary', { name: 'Locais' })
    const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
    await expect(page.locator('.pino-local')).toHaveCount(2)

    // Sem o cabeçalho de antes: a barra à esquerda, o mapa do lado, até o fim da tela.
    const caixaDaBarra = await barra.boundingBox()
    const caixaDoMapa = await mapa.boundingBox()
    expect(caixaDaBarra).toMatchObject({ x: 0, y: 0, height: 720 })
    expect(caixaDoMapa?.x).toBe(caixaDaBarra?.width)
    expect(caixaDoMapa).toMatchObject({ y: 0, height: 720 })

    // Título das seções em maiúsculas, com a fonte condensada servida pelo próprio site (CSP).
    const titulo = barra.getByRole('heading', { level: 2 })
    await expect(titulo).toHaveCSS('text-transform', 'uppercase')
    await expect(titulo).toHaveCSS('font-family', /Oswald Variable/)
    await expect
      .poll(() =>
        page.evaluate(async () => {
          await document.fonts.ready
          return [...document.fonts].some(
            (fonte) => fonte.family.includes('Oswald') && fonte.status === 'loaded',
          )
        }),
      )
      .toBe(true)

    // "+ Novo local" flutua sobre o mapa.
    const novoLocal = await page.getByRole('button', { name: '+ Novo local' }).boundingBox()
    expect(novoLocal?.x).toBeGreaterThan(caixaDoMapa?.x ?? 0)
    expect(novoLocal?.height).toBeGreaterThanOrEqual(44)

    // Esconder: o mapa ocupa a largura toda; "Mostrar a barra lateral" a traz de volta.
    await barra.getByRole('button', { name: 'Esconder a barra lateral' }).click()
    await expect(barra).toBeHidden()
    await expect.poll(async () => (await mapa.boundingBox())?.width).toBe(1280)
    const mostrar = page.getByRole('button', { name: 'Mostrar a barra lateral' })
    await expect(mostrar).toHaveAttribute('aria-expanded', 'false')
    await expect(mostrar).toBeFocused()
    await mostrar.click()
    await expect(barra).toBeVisible()
    await expect(barra.getByRole('button', { name: 'Esconder a barra lateral' })).toBeFocused()

    // O atalho "/" abre a barra escondida e leva à busca.
    await barra.getByRole('button', { name: 'Esconder a barra lateral' }).click()
    await page.keyboard.press('/')
    await expect(barra.getByRole('searchbox', { name: 'Buscar' })).toBeFocused()
  })

  /** Os botões do cartão estão à vista, sem nada por cima (o botão flutuante, o zoom)? */
  function botoesLivres(page: Page) {
    return page.locator('article button').evaluateAll((botoes) =>
      botoes.every((botao) => {
        const caixa = botao.getBoundingClientRect()
        const ponto = document.elementFromPoint(
          caixa.left + caixa.width / 2,
          caixa.top + caixa.height / 2,
        )
        return ponto !== null && botao.contains(ponto)
      }),
    )
  }

  test.describe('no celular (390 × 844)', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

    test('E2E-24: a barra vira gaveta por cima do mapa; Esc e o toque fora fecham; o cartão cabe na tela', async ({
      page,
    }) => {
      await page.goto('/')
      const barra = page.getByRole('complementary', { name: 'Locais' })
      const mostrar = page.getByRole('button', { name: 'Mostrar a barra lateral' })
      await expect(page.locator('.pino-local')).toHaveCount(2)

      // Começa fechada: o mapa inteiro, com o botão de abrir.
      await expect(barra).toBeHidden()
      await mostrar.click()
      await expect(barra).toBeVisible()
      await expect(barra.getByRole('button', { name: 'Esconder a barra lateral' })).toBeFocused()
      const caixa = await barra.boundingBox()
      expect(caixa?.x).toBe(0)
      expect(caixa?.width).toBeLessThan(390)
      // Os créditos do mapa vão junto, porque a gaveta cobre os do mapa (RF-04).
      await expect(barra.getByRole('link', { name: 'gtadb.org' })).toBeInViewport({ ratio: 1 })
      await expect(barra.getByRole('link', { name: 'CC BY 4.0' })).toBeInViewport({ ratio: 1 })
      // O mapa, atrás, fica fora do Tab e do toque (inert).
      await expect(page.getByRole('main')).toHaveAttribute('inert', '')

      // Esc fecha e devolve o foco ao botão de abrir.
      await page.keyboard.press('Escape')
      await expect(barra).toBeHidden()
      await expect(mostrar).toBeFocused()

      // Um toque fora (no mapa, à direita da gaveta) também fecha.
      await mostrar.click()
      await expect(barra).toBeVisible()
      await page.mouse.click(380, 420)
      await expect(barra).toBeHidden()

      // Tocar num pino abre o cartão em cima dele, no mapa (US-24): a gaveta fica fechada. O
      // cartão cabe na tela, com todos os botões à vista (nada por cima deles).
      const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
      const cartao = page.getByRole('article', { name: 'Posto da praia' })
      await posto.click()
      await expect(cartao).toBeFocused()
      await expect(barra).toBeHidden()
      await expect(cartao).toBeInViewport({ ratio: 1 })
      await expect.poll(() => botoesLivres(page)).toBe(true)
      await cartao.getByRole('button', { name: 'Fechar' }).click()
      await expect(cartao).toBeHidden()
      await expect(posto).toBeFocused()

      // Escolher na lista fecha a gaveta e abre o cartão, que também cabe.
      await mostrar.click()
      await barra.getByRole('searchbox', { name: 'Buscar' }).fill('posto')
      await barra.getByRole('button', { name: /Posto da praia/ }).click()
      await expect(barra).toBeHidden()
      await expect(cartao).toBeFocused()
      await expect.poll(() => botoesLivres(page)).toBe(true)
      await expect(cartao).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(cartao).toBeHidden()

      // Escolhendo o ponto do local novo, a gaveta sai da frente.
      await page.getByRole('button', { name: '+ Novo local' }).click()
      await expect(page.getByText('Toque no mapa onde fica o novo local.')).toBeVisible()
      await expect(barra).toBeHidden()
      await expect(mostrar).toHaveCount(0)

      // Sem rolagem para o lado (RNF-04).
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390,
      )
    })
  })
})
