import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO } from './banco-falso.ts'
import { esperarZoom, salvarSessao } from './suporte.ts'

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

test('E2E-01: abre com a ilha e os créditos, aproxima e carrega só os blocos visíveis', async ({
  page,
}) => {
  const blocos = registrarBlocos(page)
  await page.goto('/')

  await expect(page).toHaveTitle('Mapa de Leonida')
  // Sem o cabeçalho de antes (#81): o título fica no alto da barra lateral, e o mapa ocupa o resto.
  await expect(
    page
      .getByRole('complementary', { name: 'Locais' })
      .getByRole('heading', { level: 1, name: 'Mapa de Leonida' }),
  ).toBeVisible()
  await expect(page.getByRole('banner')).toHaveCount(0)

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

  // Ordem do Tab: primeiro a barra lateral (o "Esconder" no alto, o "Entrar" no rodapé), depois o
  // mapa.
  const barra = page.getByRole('complementary', { name: 'Locais' })
  await page.keyboard.press('Tab')
  await expect(barra.getByRole('button', { name: 'Esconder a barra lateral' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(barra.getByRole('button', { name: 'Entrar' })).toBeFocused()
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

  test('arrastar com um dedo move o mapa e a pinça aproxima', async ({ page }) => {
    await page.goto('/')
    const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
    const ilha = mapa.locator('img[src*="/tiles/1/0_0.webp"]')
    await expect(ilha).toBeVisible()
    const caixa = await mapa.boundingBox()
    if (!caixa) throw new Error('mapa sem tamanho')
    const [cx, cy] = [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]

    // Toques de verdade (como os do celular), um ou dois dedos indo de um ponto a outro.
    const cdp = await page.context().newCDPSession(page)
    async function deslizar(de: [number, number][], para: [number, number][]) {
      const pontos = (passo: number) =>
        de.map(([x, y], dedo) => {
          const [xFinal, yFinal] = para[dedo] ?? [x, y]
          return {
            id: dedo,
            x: x + ((xFinal - x) * passo) / 10,
            y: y + ((yFinal - y) * passo) / 10,
          }
        })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pontos(0) })
      for (let passo = 1; passo <= 10; passo += 1) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: pontos(passo),
        })
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }

    // Arrastar 60 px para a direita: a ilha vai junto.
    const antes = (await ilha.boundingBox())?.x ?? 0
    await deslizar([[cx, cy]], [[cx + 60, cy]])
    await expect.poll(async () => ((await ilha.boundingBox())?.x ?? 0) - antes).toBeGreaterThan(40)

    // Pinça abrindo: o mapa aproxima e troca a ilha inteira por blocos mais detalhados.
    await deslizar(
      [
        [cx - 30, cy],
        [cx + 30, cy],
      ],
      [
        [cx - 110, cy],
        [cx + 110, cy],
      ],
    )
    await expect(ilha).toHaveCount(0)
    await expect(mapa.locator('img[src*="/tiles/"]').first()).toBeVisible()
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

// E2E-14 (RF-04; checklist antes de uma versão): os créditos dos blocos (CC BY 4.0) ficam
// inteiros na tela, sem nada por cima e sem encostar nos botões, do celular pequeno ao
// monitor grande e com o celular deitado: sem login, logado e escolhendo o ponto de um local.
const TELAS = [
  [320, 568],
  [360, 740],
  [390, 844],
  [414, 896],
  [740, 360], // celular deitado
  [600, 960],
  [768, 1024],
  [899, 1000],
  [900, 700],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const

async function conferirCreditos(page: Page, quando: string) {
  const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
  for (const nome of ['gtadb.org', 'CC BY 4.0']) {
    const link = mapa.getByRole('link', { name: nome })
    await expect(link, `${nome}, ${quando}`).toBeInViewport({ ratio: 1 })
    // Nada por cima: no meio de cada linha do link, quem recebe o toque é o próprio link.
    const porCima = await link.evaluate((elemento) => {
      for (const caixa of elemento.getClientRects()) {
        const topo = document.elementFromPoint(
          caixa.x + caixa.width / 2,
          caixa.y + caixa.height / 2,
        )
        if (!topo || !elemento.contains(topo)) return topo?.outerHTML.slice(0, 80) ?? 'nada'
      }
      return null
    })
    expect(porCima, `algo por cima de ${nome}, ${quando}`).toBeNull()
  }
  const creditos = await mapa.getByText(/GTA VI Map Tiles/).boundingBox()
  const botoes = await mapa.getByRole('group', { name: 'Zoom do mapa' }).boundingBox()
  if (!creditos || !botoes) throw new Error(`créditos ou botões fora da tela, ${quando}`)
  const separados =
    creditos.x + creditos.width <= botoes.x || creditos.y + creditos.height <= botoes.y
  expect(separados, `créditos encostam nos botões de zoom, ${quando}`).toBe(true)
}

for (const [largura, altura] of TELAS) {
  test(`E2E-14: créditos inteiros e à vista em ${largura} × ${altura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: altura })
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    await conferirCreditos(page, 'sem login')

    await salvarSessao(page)
    await page.reload()
    await expect(page.locator('.pino-local')).toHaveCount(2)
    await conferirCreditos(page, 'logado')

    await page.getByRole('button', { name: '+ Novo local' }).click()
    await expect(page.getByText('Toque no mapa onde fica o novo local.')).toBeVisible()
    await conferirCreditos(page, 'escolhendo o ponto')
  })
}
