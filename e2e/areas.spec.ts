import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { esperarZoom, salvarSessao } from './suporte.ts'

// E2E-27 (US-25): a área de um local no mapa. "Desenhar a área" no cartão abre a faixa no alto
// do mapa: um círculo em volta do pino (o raio numa barra) ou uma região marcada ponto a ponto.
// A área fica embaixo dos pinos, segue a busca e os filtros e não tira o toque do pino.

/** A largura do mundo em pixels do nível 5 (1 px ≈ 1 m, ADR-0004). */
const LARGURA_DO_MUNDO = 18432

const POSTO_COM_AREA = { ...POSTO, area: { tipo: 'circulo', raio: 300 / LARGURA_DO_MUNDO } }

async function abrirCartao(page: Page, nome: string) {
  await page.locator(`.pino-local[title="${nome}"]`).click()
  const cartao = page.getByRole('article', { name: nome })
  await expect(cartao).toBeVisible()
  return cartao
}

/** Toca no mapa a uma distância (px) do meio. */
async function tocarPerto(page: Page, dx: number, dy: number) {
  const caixa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2 + dx, caixa.y + caixa.height / 2 + dy)
}

async function larguraDe(page: Page, seletor: string): Promise<number> {
  const caixa = await page.locator(seletor).first().boundingBox()
  return caixa?.width ?? 0
}

/**
 * Ao abrir o modo "Área" com a ilha inteira à mostra, 200 m cabem embaixo do pino: o mapa
 * aproxima até o círculo dar para ajustar. Espera o zoom acabar (um toque no meio dele se perde).
 */
async function esperarEnquadrar(page: Page) {
  await expect.poll(() => larguraDe(page, 'path.rascunho-da-area')).toBeGreaterThan(120)
  await esperarZoom(page)
}

test.describe('áreas no mapa (US-25)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-27: círculo em volta do pino → o raio na barra → salvar → a área fica embaixo do pino', async ({
    page,
  }) => {
    const { alterados } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    await expect(page.locator('path.area-do-local')).toHaveCount(0)

    const cartao = await abrirCartao(page, 'Posto da praia')
    await expect(cartao.getByText(/^Área:/)).toHaveCount(0)
    await cartao.getByRole('button', { name: 'Desenhar a área' }).click()

    // O cartão sai da frente; a faixa toma o alto do mapa, com o foco no "Círculo".
    const faixa = page.getByRole('group', { name: 'Área de “Posto da praia”' })
    await expect(faixa).toBeVisible()
    await expect(cartao).toBeHidden()
    await expect(faixa.getByRole('radio', { name: 'Círculo' })).toBeFocused()
    const rascunho = page.locator('path.rascunho-da-area')
    await expect(rascunho).toHaveCount(1)
    // O mapa aproxima até o círculo dar para ajustar, abaixo da faixa.
    await esperarEnquadrar(page)
    const caixaDaFaixa = await faixa.boundingBox()
    const fimDaFaixa = caixaDaFaixa ? caixaDaFaixa.y + caixaDaFaixa.height : Infinity
    expect((await rascunho.boundingBox())?.y).toBeGreaterThan(fimDaFaixa)
    // Na cor do tipo (Veículos de destaque), tracejado, em atributos do SVG (CSP).
    await expect(rascunho).toHaveAttribute('stroke', '#2a7de1')
    await expect(rascunho).toHaveAttribute('stroke-dasharray', '8 6')

    // A barra do raio: começa em 200 m; pelo teclado anda de 10 em 10; maior, o círculo cresce.
    const raio = faixa.getByRole('slider', { name: 'Raio' })
    await expect(raio).toHaveAttribute('aria-valuetext', '200 m')
    const antes = await larguraDe(page, 'path.rascunho-da-area')
    await raio.focus()
    await page.keyboard.press('ArrowRight')
    await expect(raio).toHaveAttribute('aria-valuetext', '210 m')
    await raio.fill('500')
    await expect(raio).toHaveAttribute('aria-valuetext', '500 m')
    await expect(faixa).toContainText('500 m')
    await expect.poll(() => larguraDe(page, 'path.rascunho-da-area')).toBeGreaterThan(antes * 2)

    // Salvar: o cartão volta, com o foco nele, e diz que salvou.
    await faixa.getByRole('button', { name: 'Salvar área' }).click()
    await expect(faixa).toBeHidden()
    await expect(cartao.getByRole('status')).toHaveText('Área salva.')
    await expect(cartao).toBeFocused()
    await expect(cartao.getByText('Área: círculo de 500 m em volta do pino.')).toBeVisible()
    await expect(cartao.getByRole('button', { name: 'Mudar a área' })).toBeVisible()

    // Só a área vai para o banco, com o raio como fração da largura do mundo.
    expect(alterados).toHaveLength(1)
    expect(alterados[0]?.id).toBe('existente-1')
    expect(alterados[0]?.corpo).toEqual({
      area: { tipo: 'circulo', raio: 500 / LARGURA_DO_MUNDO },
    })

    // A área fica no mapa, embaixo do pino, e não pega o toque: o pino continua tocável.
    const area = page.locator('path.area-circulo')
    await expect(area).toHaveCount(1)
    await expect(area).toHaveAttribute('stroke-dasharray', '8 6')
    await expect(rascunho).toHaveCount(0)
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await expect(cartao).toBeHidden()
    const pino = page.locator('.pino-local[title="Posto da praia"]')
    // No meio do pino, o que está por cima é o pino (a área fica embaixo e não pega o toque).
    // `poll`: o clique do Playwright pode rolar o contêiner do mapa, e o Leaflet só desfaz isso
    // no quadro seguinte.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const elemento = document.querySelector('.pino-local[title="Posto da praia"]')
          if (!elemento) return false
          const caixa = elemento.getBoundingClientRect()
          const meio = { x: caixa.left + caixa.width / 2, y: caixa.top + caixa.height / 2 }
          return document.elementFromPoint(meio.x, meio.y)?.closest('.pino-local') === elemento
        }),
      )
      .toBe(true)
    await pino.click()
    await expect(cartao).toBeVisible()
  })

  test('E2E-27: região → tocar os cantos → desfazer, apagar, "Marcar o centro" → salvar', async ({
    page,
  }) => {
    const { alterados } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')

    const cartao = await abrirCartao(page, 'Mirante')
    await cartao.getByRole('button', { name: 'Desenhar a área' }).click()
    const faixa = page.getByRole('group', { name: 'Área de “Mirante”' })
    await esperarEnquadrar(page)
    await faixa.getByRole('radio', { name: 'Região' }).check()
    const situacao = faixa.getByRole('status')
    await expect(situacao).toHaveText('Toque no mapa para marcar os cantos da área (pelo menos 3).')
    // A mira no meio do mapa (onde "Marcar o centro" marca).
    await expect(page.locator('[class*="mira"]')).toBeVisible()
    const salvar = faixa.getByRole('button', { name: 'Salvar área' })
    await expect(salvar).toHaveAttribute('aria-disabled', 'true')

    // Toques no mapa marcam os pontos (até em cima de um pino: o toque é para o mapa).
    await tocarPerto(page, -120, -60)
    await tocarPerto(page, 120, -60)
    await expect(situacao).toHaveText('2 pontos marcados. Falta 1 ponto para fechar a área.')
    await expect(page.locator('path.ponto-da-area')).toHaveCount(2)
    await expect(salvar).toHaveAttribute('aria-disabled', 'true')
    await salvar.click({ force: true }) // não vale ainda (o Playwright não clica no aria-disabled)
    expect(alterados).toHaveLength(0)

    await faixa.getByRole('button', { name: 'Desfazer ponto' }).click()
    await expect(situacao).toHaveText('1 ponto marcado. Faltam 2 pontos para fechar a área.')
    await faixa.getByRole('button', { name: 'Apagar' }).click()
    await expect(situacao).toHaveText('Toque no mapa para marcar os cantos da área (pelo menos 3).')
    await expect(page.locator('path.ponto-da-area')).toHaveCount(0)

    // Dois toques e o terceiro pelo teclado, na mira.
    await tocarPerto(page, -120, -60)
    await tocarPerto(page, 120, -60)
    const centro = faixa.getByRole('button', { name: 'Marcar o centro' })
    await centro.focus()
    await page.keyboard.press('Enter')
    await expect(situacao).toHaveText('3 pontos marcados. Toque para marcar mais ou salve a área.')
    await expect(page.locator('path.ponto-da-area')).toHaveCount(3)
    await expect(salvar).toHaveAttribute('aria-disabled', 'false')

    await salvar.click()
    await expect(cartao.getByRole('status')).toHaveText('Área salva.')
    await expect(cartao.getByText('Área: região de 3 pontos desenhada no mapa.')).toBeVisible()
    await expect(page.locator('path.area-regiao')).toHaveCount(1)

    // Os pontos vão normalizados (0 a 1), o último no meio do mapa.
    expect(alterados).toHaveLength(1)
    const area = alterados[0]?.corpo['area'] as { tipo: string; pontos: number[][] }
    expect(area.tipo).toBe('regiao')
    expect(area.pontos).toHaveLength(3)
    for (const ponto of area.pontos) {
      expect(ponto).toHaveLength(2)
      for (const valor of ponto) {
        expect(valor).toBeGreaterThan(0)
        expect(valor).toBeLessThan(1)
      }
    }
    const [primeiro, segundo] = area.pontos
    expect(primeiro?.[1]).toBeCloseTo(segundo?.[1] ?? 0, 3) // mesma altura
    expect(primeiro?.[0] ?? 1).toBeLessThan(segundo?.[0] ?? 0)
  })

  test('E2E-27: a área segue a busca; Esc cancela; "Tirar a área" tira', async ({ page }) => {
    const { alterados } = await bancoFalso(page, { locais: [POSTO_COM_AREA, MIRANTE] })
    await page.goto('/')
    const area = page.locator('path.area-circulo')
    await expect(area).toHaveCount(1)

    // Some com o pino quando a busca o tira, e volta com ele.
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('mirante')
    await expect(page.locator('.pino-local[title="Posto da praia"]')).toHaveCount(0)
    await expect(area).toHaveCount(0)
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('')
    await expect(area).toHaveCount(1)

    // "Mudar a área" começa com a área salva; Esc cancela sem gravar e o cartão volta.
    const cartao = await abrirCartao(page, 'Posto da praia')
    await expect(cartao.getByText('Área: círculo de 300 m em volta do pino.')).toBeVisible()
    await cartao.getByRole('button', { name: 'Mudar a área' }).click()
    const faixa = page.getByRole('group', { name: 'Área de “Posto da praia”' })
    await expect(faixa.getByRole('slider', { name: 'Raio' })).toHaveValue('300')
    await expect(area).toHaveCount(0) // no lugar dela, o rascunho
    await expect(page.locator('path.rascunho-da-area')).toHaveCount(1)
    // Com a faixa aberta, o "N" (novo local) não liga: perderia o desenho.
    await faixa.getByRole('button', { name: 'Cancelar' }).focus()
    await page.keyboard.press('n')
    await expect(page.getByRole('button', { name: '+ Novo local' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expect(faixa).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(faixa).toBeHidden()
    await expect(cartao).toBeFocused()
    await expect(area).toHaveCount(1)
    expect(alterados).toHaveLength(0)

    // "Tirar a área": a área sai do mapa e do banco.
    await cartao.getByRole('button', { name: 'Mudar a área' }).click()
    await faixa.getByRole('button', { name: 'Tirar a área' }).click()
    await expect(cartao.getByRole('status')).toHaveText('Área tirada.')
    await expect(area).toHaveCount(0)
    await expect(cartao.getByRole('button', { name: 'Desenhar a área' })).toBeVisible()
    expect(alterados.map((alterado) => alterado.corpo)).toEqual([{ area: null }])
  })

  test('o círculo anda com o pino em "Mudar posição"', async ({ page }) => {
    await bancoFalso(page, { locais: [POSTO_COM_AREA, MIRANTE] })
    await page.goto('/')
    const centroDaArea = () =>
      page.evaluate(() => {
        const pino = document.querySelector('.pino-local[title="Posto da praia"]')
        const area = document.querySelector('path.area-circulo')
        if (!pino || !area) return null
        const a = pino.getBoundingClientRect()
        const b = area.getBoundingClientRect()
        // O meio do pino é o ponto do local (o pino é um círculo).
        return Math.hypot(
          a.left + a.width / 2 - (b.left + b.width / 2),
          a.top + a.height / 2 - (b.top + b.height / 2),
        )
      })

    const cartao = await abrirCartao(page, 'Posto da praia')
    await expect.poll(centroDaArea).toBeLessThan(3)
    await cartao.getByRole('button', { name: 'Mudar posição' }).click()
    await tocarNoMeioDoMapa(page)
    await expect(cartao.getByRole('status')).toHaveText('Posição atualizada.')
    await expect.poll(centroDaArea).toBeLessThan(3)
  })

  test('salvar a área sem internet: a área volta ao que era e o cartão avisa', async ({ page }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE], falharAoAlterar: true })
    await page.goto('/')

    const cartao = await abrirCartao(page, 'Posto da praia')
    await cartao.getByRole('button', { name: 'Desenhar a área' }).click()
    await page
      .getByRole('group', { name: 'Área de “Posto da praia”' })
      .getByRole('button', { name: 'Salvar área' })
      .click()

    // Otimista: a área aparece na hora; quando o banco falha, sai.
    await expect(page.locator('path.area-circulo')).toHaveCount(1)
    await expect(cartao.getByRole('alert')).toHaveText(
      'Não deu para salvar a área. Confira a internet e tente de novo.',
    )
    await expect(page.locator('path.area-circulo')).toHaveCount(0)
    await expect(cartao.getByRole('button', { name: 'Desenhar a área' })).toBeVisible()
  })
})
