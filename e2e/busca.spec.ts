import type { Locator, Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, printExistente } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-03 (US-11, US-24): buscar um item → escolher o resultado → o mapa voa até ele, com o
// cartão em cima do pino → abrir o print em tela cheia. E o atalho "/" e o "Limpar busca". E2E-12 (US-12, US-23): os filtros da
// barra lateral (categoria e classe) e "Só o que ainda não encontrei", combinados com a busca.

const GALPAO = {
  ...POSTO,
  id: 'existente-3',
  nome: 'Galpão do porto',
  categoria_id: 'arma',
  regiao: 'Vice City',
  itens: ['Pístola', 'Colete'],
  x: 0.35,
  y: 0.7,
}

/** Distância (px) entre o centro do pino e o meio do mapa, na horizontal. */
async function distanciaDoMeio(page: Page, pino: Locator): Promise<number> {
  const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  const caixa = await pino.boundingBox()
  if (!mapa || !caixa) return Infinity
  return Math.abs(caixa.x + caixa.width / 2 - (mapa.x + mapa.width / 2))
}

/** O cartão e o pino inteiros dentro do mapa? */
async function cartaoEPinoNoMapa(page: Page, pino: Locator): Promise<boolean> {
  const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  const cartao = await page.locator('.leaflet-popup').boundingBox()
  const caixa = await pino.boundingBox()
  if (!mapa || !cartao || !caixa) return false
  return (
    cartao.y >= mapa.y &&
    cartao.x >= mapa.x &&
    cartao.x + cartao.width <= mapa.x + mapa.width &&
    caixa.y + caixa.height <= mapa.y + mapa.height
  )
}

test.describe('busca e filtros (US-11, US-12)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-03: buscar "pistola" → escolher → o mapa voa até o cartão → print em tela cheia', async ({
    page,
  }) => {
    await bancoFalso(page, {
      locais: [POSTO, MIRANTE, GALPAO],
      prints: [printExistente(GALPAO.id, 1)],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const pinoDoGalpao = page.locator('.pino-local[title="Galpão do porto"]')
    await expect(page.locator('.pino-local')).toHaveCount(3)
    await expect(painel.getByRole('navigation', { name: 'Categorias' })).toBeVisible()

    // Com a busca, a lista dos resultados toma o lugar das categorias. Sem acento e em minúsculas: acha o "Pístola" do Galpão. Lista e mapa só com ele.
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('pistola')
    await expect(painel.getByText('1 local encontrado.')).toBeVisible()
    await expect(page.locator('.pino-local')).toHaveCount(1)
    await expect(pinoDoGalpao).toBeVisible()
    const distanciaAntes = await distanciaDoMeio(page, pinoDoGalpao)
    const zoomAntes = await page.evaluate(
      () =>
        getComputedStyle(document.querySelector('.leaflet-tile-container') ?? document.body)
          .transform,
    )

    // Escolher na lista: o cartão abre em cima do pino e o mapa voa até ele (e aproxima), com
    // o cartão e o pino inteiros no mapa, o pino no meio (RF-34, US-24).
    const item = painel
      .getByRole('region', { name: '1 local no mapa' })
      .getByRole('button', { name: /Galpão do porto/ })
    await item.click()
    const cartao = page.locator('.leaflet-popup').getByRole('article', { name: 'Galpão do porto' })
    await expect(cartao).toBeVisible()
    await expect(cartao).toBeFocused()
    expect(distanciaAntes).toBeGreaterThan(50) // não estava no meio
    await expect.poll(() => distanciaDoMeio(page, pinoDoGalpao)).toBeLessThan(3)
    await expect.poll(() => cartaoEPinoNoMapa(page, pinoDoGalpao)).toBe(true)
    expect(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.leaflet-tile-container') ?? document.body)
            .transform,
      ),
    ).not.toBe(zoomAntes)

    // O print, no alto do cartão, abre em tela cheia; Esc fecha só a tela cheia.
    await cartao.getByRole('button', { name: 'Abrir print 1 de 1' }).click()
    const telaCheia = page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
    await expect(telaCheia).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(telaCheia).toBeHidden()
    await expect(cartao).toBeVisible()

    // Fechar: a busca continua e o foco volta ao item da lista (de onde veio).
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await expect(cartao).toBeHidden()
    await expect(painel.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('pistola')
    await expect(item).toBeFocused()
  })

  test('atalho "/" leva à busca (o cartão fica aberto); "Limpar busca" quando não acha nada', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE, GALPAO] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const busca = painel.getByRole('searchbox', { name: 'Buscar' })

    // Com um cartão aberto, "/" foca a busca; o cartão fica (a barra está ao lado).
    await page.getByRole('button', { name: 'Mirante (já peguei)' }).click()
    const cartao = page.getByRole('article', { name: 'Mirante' })
    await expect(cartao).toBeFocused()
    await page.keyboard.press('/')
    await expect(busca).toBeFocused()
    await expect(cartao).toBeVisible()

    // Esc na busca apaga o que foi digitado, sem fechar o cartão.
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    await expect(busca).toHaveValue('')
    await expect(cartao).toBeVisible()

    // Nada encontrado: aviso e "Limpar busca", que volta tudo. No mapa, só fica o pino do
    // cartão aberto (o local aberto não some).
    await page.keyboard.type('helicóptero')
    await expect(painel.getByText('Nada com essa busca.')).toBeVisible()
    await expect(page.locator('.pino-local')).toHaveCount(1)
    await expect(page.locator('.pino-local[title="Mirante"]')).toBeVisible()
    await page.keyboard.press('Escape') // na busca: apaga; o cartão fica
    await expect(cartao).toBeVisible()
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await busca.fill('helicóptero')
    await expect(page.locator('.pino-local')).toHaveCount(0)
    await painel.getByRole('button', { name: 'Limpar busca' }).click()
    await expect(busca).toHaveValue('')
    await expect(busca).toBeFocused()
    await expect(page.locator('.pino-local')).toHaveCount(3)
  })

  test('E2E-12: esconder uma classe ou uma categoria e "Só o que ainda não encontrei" tiram os pinos; combinam com a busca', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE, GALPAO] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const pinos = page.locator('.pino-local')
    const titulos = () =>
      pinos.evaluateAll((lista) => lista.map((pino) => pino.getAttribute('title') ?? '').sort())
    await expect(pinos).toHaveCount(3)

    // A coluna de ícones das categorias (#81), com a barrinha das que têm algo à mostra.
    const coluna = painel.getByRole('navigation', { name: 'Categorias' })
    await expect(coluna.getByRole('button')).toHaveText(['', '', ''])
    const veiculos = coluna.getByRole('button', { name: 'Veículos de destaque' })
    const barrinha = coluna
      .locator('li', { has: page.getByRole('button', { name: 'Veículos de destaque' }) })
      .locator('rect')
    await expect(barrinha).toHaveCount(1)
    await veiculos.click()
    await expect(veiculos).toHaveAttribute('aria-current', 'true')
    await expect(
      painel.getByRole('heading', { level: 2, name: 'Veículos de destaque' }),
    ).toBeVisible()

    // Cada linha mostra o pino da classe em miniatura (#75): imagens `data:`, que a CSP aceita e
    // que o navegador consegue desenhar (largura natural > 0).
    const semClasse = painel.getByRole('button', { name: 'Sem classe', exact: true })
    const icones = painel.locator('li button[aria-pressed] img')
    await expect(icones.first()).toBeVisible()
    for (const icone of await icones.all()) {
      await expect(icone).toHaveAttribute('src', /^data:image\/svg\+xml,/)
      await expect
        .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
        .toBeGreaterThan(0)
    }

    // Esconde a linha "Sem classe" (onde está o Posto): o pino some; a linha fica riscada e apagada.
    await semClasse.click()
    await expect(semClasse).toHaveAttribute('aria-pressed', 'false')
    await expect(semClasse.locator('img')).toHaveCSS('opacity', '0.3')
    await expect(pinos).toHaveCount(2)
    expect(await titulos()).toEqual(['Galpão do porto', 'Mirante'])
    await expect(barrinha).toHaveCount(0) // Veículos ficou sem nada no mapa
    await painel.getByRole('button', { name: 'Mostrar todos' }).click()
    await expect(pinos).toHaveCount(3)

    // "Esconder todos" esconde a categoria inteira.
    await painel.getByRole('button', { name: 'Esconder todos' }).click()
    await expect(pinos).toHaveCount(2)

    // "Só o que ainda não encontrei": o Mirante (coletado) some também.
    await painel.getByRole('checkbox', { name: 'Só o que ainda não encontrei' }).check()
    await expect(pinos).toHaveCount(1)
    expect(await titulos()).toEqual(['Galpão do porto'])

    // Com a busca: "norte" + os filtros não deixam nada; limpar volta tudo.
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('norte')
    await expect(painel.getByText('Nada com esses filtros.')).toBeVisible()
    await expect(pinos).toHaveCount(0)
    await painel.getByRole('button', { name: 'Limpar busca e filtros' }).click()
    await expect(pinos).toHaveCount(3)
    await expect(
      painel.getByRole('checkbox', { name: 'Só o que ainda não encontrei' }),
    ).not.toBeChecked()
    await expect(painel.getByRole('button', { name: 'Esconder todos' })).toBeVisible()
  })
})
