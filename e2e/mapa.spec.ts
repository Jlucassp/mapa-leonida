import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'

// E2E-01 de docs/06-testes.md (US-01).

/** Caminhos dos blocos que o navegador baixou com sucesso, na ordem. */
function registrarBlocos(page: Page): string[] {
  const blocos: string[] = []
  page.on('response', (resposta) => {
    const { pathname } = new URL(resposta.url())
    if (pathname.startsWith('/tiles/') && resposta.ok()) blocos.push(pathname)
  })
  return blocos
}

function doNivel(blocos: string[], nivel: number): Set<string> {
  return new Set(blocos.filter((caminho) => caminho.startsWith(`/tiles/${nivel}/`)))
}

/** Espera a animação de zoom em andamento acabar (o Leaflet põe esta classe no mapa). */
async function esperarZoom(page: Page) {
  await expect(page.locator('.leaflet-zoom-anim')).toHaveCount(0)
}

test('E2E-01: abre com a ilha e os créditos, aproxima e carrega só os blocos visíveis', async ({
  page,
}) => {
  const blocos = registrarBlocos(page)
  await page.goto('/')

  await expect(page).toHaveTitle('Mapa de Leonida')
  await expect(
    page.getByRole('banner').getByRole('heading', { level: 1, name: 'Mapa de Leonida' }),
  ).toBeVisible()

  const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
  await expect(mapa.getByRole('link', { name: 'gtadb.org' })).toBeVisible()
  await expect(mapa.getByRole('link', { name: 'CC BY 4.0' })).toBeVisible()

  // Visão inicial: a ilha inteira, com o único bloco do nível 1.
  await expect(mapa.locator('img[src*="/tiles/1/0_0.webp"]')).toBeVisible()
  expect(doNivel(blocos, 5).size).toBe(0)

  // Aproxima até o máximo: os blocos do nível 6, os mais detalhados, aparecem.
  const aproximar = mapa.getByRole('button', { name: 'Aproximar' })
  while (await aproximar.isEnabled()) {
    await aproximar.click()
    await esperarZoom(page)
  }
  await expect(mapa.locator('img[src*="/tiles/6/"]').first()).toBeVisible()

  // Só os da área visível: 1280 × 670 px cobrem no máximo 2 × 2 blocos de 2048 px em cada
  // nível (o nível 5 tem 99 blocos; o 6, centenas).
  for (const nivel of [5, 6]) {
    expect(doNivel(blocos, nivel).size).toBeGreaterThan(0)
    expect(doNivel(blocos, nivel).size).toBeLessThanOrEqual(4)
  }

  // "Ver a ilha inteira" volta ao enquadramento inicial.
  await mapa.getByRole('button', { name: 'Ver a ilha inteira' }).click()
  await esperarZoom(page)
  await expect(mapa.locator('img[src*="/tiles/1/0_0.webp"]')).toBeVisible()
  await expect(mapa.locator('img[src*="/tiles/6/"]')).toHaveCount(0)
})

test('pelo teclado: Tab chega no mapa e + aproxima (RNF-05)', async ({ page }) => {
  await page.goto('/')
  const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
  const ilha = mapa.locator('img[src*="/tiles/1/0_0.webp"]')
  await expect(ilha).toBeVisible()
  const larguraAntes = (await ilha.boundingBox())?.width ?? 0

  // Ordem do Tab: primeiro o "Entrar" da barra superior, depois o mapa.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('banner').getByRole('button', { name: 'Entrar' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(mapa.locator('.leaflet-container')).toBeFocused()

  // Um nível de zoom a mais: o mapa fica com o dobro do tamanho na tela.
  await page.keyboard.press('+')
  await expect
    .poll(async () => (await ilha.boundingBox())?.width ?? 0)
    .toBeCloseTo(larguraAntes * 2, 0)
})

test.describe('no celular (360 px, tela de alta densidade)', () => {
  test.use({
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })

  test('créditos e botões cabem sem se sobrepor e os blocos vêm em alta densidade', async ({
    page,
  }) => {
    await page.goto('/')
    const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
    const creditos = mapa.getByText(/GTA VI Map Tiles/)
    const botoes = mapa.getByRole('group', { name: 'Zoom do mapa' })
    await expect(creditos).toBeVisible()
    await expect(botoes).toBeVisible()

    const caixaCreditos = await creditos.boundingBox()
    const caixaBotoes = await botoes.boundingBox()
    expect(caixaCreditos).not.toBeNull()
    expect(caixaBotoes).not.toBeNull()
    if (caixaCreditos && caixaBotoes) {
      expect(caixaCreditos.x + caixaCreditos.width).toBeLessThanOrEqual(caixaBotoes.x)
    }

    // Sem rolagem para o lado (RNF-04).
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

    // Alta densidade: cada imagem ocupa metade do tamanho na tela.
    const imagem = mapa.locator('img[src*="/tiles/"]').first()
    await expect(imagem).toBeVisible()
    const { natural, naTela } = await imagem.evaluate((img: HTMLImageElement) => ({
      natural: img.naturalWidth,
      naTela: parseFloat(img.style.width),
    }))
    expect(naTela).toBe(natural / 2)
  })
})

// O index.html pré-carrega o bloco do nível 1 em telas de até 480 px (#24): é o que o mapa
// mostra ao abrir no celular, com qualquer densidade de tela.
for (const { largura, altura, densidade } of [
  { largura: 360, altura: 740, densidade: 2 },
  { largura: 480, altura: 900, densidade: 3 },
  { largura: 480, altura: 640, densidade: 1 },
]) {
  test.describe(`no celular (${largura} × ${altura} px, densidade ${densidade})`, () => {
    test.use({
      viewport: { width: largura, height: altura },
      deviceScaleFactor: densidade,
      isMobile: true,
      hasTouch: true,
    })

    test('o mapa abre no bloco pré-carregado, baixado uma vez só', async ({ page }) => {
      const pedidos: string[] = []
      page.on('request', (pedido) => {
        const { pathname } = new URL(pedido.url())
        if (pathname.startsWith('/tiles/')) pedidos.push(pathname)
      })
      await page.goto('/')

      const preload = page.locator('link[rel="preload"][as="image"]')
      await expect(preload).toHaveAttribute('href', /\/tiles\/1\/0_0\.webp\?v=\d+$/)
      const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
      await expect(mapa.locator('img[src*="/tiles/1/0_0.webp"]')).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(pedidos).toEqual(['/tiles/1/0_0.webp'])
    })
  })
}
