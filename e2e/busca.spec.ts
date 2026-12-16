import type { Locator, Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, printExistente } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-03 (US-11): buscar um item → escolher o resultado → o mapa centraliza nele → abrir o
// print em tela cheia. E o atalho "/" e o "Limpar busca". E2E-12 (US-12, US-23): os filtros da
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

/** Distância (px) entre o centro do pino e o centro do mapa. */
async function distanciaDoCentro(page: Page, pino: Locator): Promise<number> {
  const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  const caixa = await pino.boundingBox()
  if (!mapa || !caixa) return Infinity
  return Math.hypot(
    caixa.x + caixa.width / 2 - (mapa.x + mapa.width / 2),
    caixa.y + caixa.height / 2 - (mapa.y + mapa.height / 2),
  )
}

test.describe('busca e filtros (US-11, US-12)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-03: buscar "pistola" → escolher → o mapa centraliza → print em tela cheia', async ({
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
    const distanciaAntes = await distanciaDoCentro(page, pinoDoGalpao)

    // Escolher na lista: o detalhe abre e o mapa centraliza (e aproxima) no Galpão.
    const item = painel
      .getByRole('region', { name: '1 local no mapa' })
      .getByRole('button', { name: /Galpão do porto/ })
    await item.click()
    const detalhe = painel.getByRole('article', { name: 'Galpão do porto' })
    await expect(detalhe).toBeVisible()
    expect(distanciaAntes).toBeGreaterThan(50) // não estava no centro
    await expect.poll(() => distanciaDoCentro(page, pinoDoGalpao)).toBeLessThan(3)

    // O print em tela cheia.
    await detalhe.getByRole('button', { name: 'Abrir print 1 de 1' }).click()
    const telaCheia = page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
    await expect(telaCheia).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(telaCheia).toBeHidden()

    // Voltar: a busca continua e o foco volta ao item da lista (de onde veio).
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    await expect(painel.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('pistola')
    await expect(item).toBeFocused()
  })

  test('atalho "/" leva à busca (fechando o detalhe); "Limpar busca" quando não acha nada', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE, GALPAO] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const busca = painel.getByRole('searchbox', { name: 'Buscar' })

    // Com um detalhe aberto, "/" volta para a lista e foca a busca.
    await page.getByRole('button', { name: 'Mirante (já peguei)' }).click()
    await expect(painel.getByRole('article', { name: 'Mirante' })).toBeVisible()
    await page.keyboard.press('/')
    await expect(busca).toBeFocused()
    await expect(painel.getByRole('article')).toHaveCount(0)

    // Nada encontrado: aviso e "Limpar busca", que volta tudo.
    await page.keyboard.type('helicóptero')
    await expect(painel.getByText('Nada com essa busca.')).toBeVisible()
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
