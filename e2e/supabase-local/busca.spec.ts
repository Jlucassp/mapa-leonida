import type { Locator, Page } from '@playwright/test'
import { imagemPng } from '../suporte.ts'
import { expect, test } from './apoio.ts'

// E2E-03 contra o Supabase local: buscar um item → escolher o resultado → o mapa centraliza
// nele → abrir o print, que vem do Storage pela URL assinada.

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

test('E2E-03: buscar "pistola" → escolher → o mapa centraliza → print em tela cheia', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  const locais = await conta.inserir('locais', [
    {
      nome: 'Posto da praia',
      categoria_id: 'veiculo',
      itens: [],
      x: 0.55,
      y: 0.6,
    },
    { nome: 'Mirante', categoria_id: 'outro', itens: ['Pacote'], x: 0.45, y: 0.4 },
    {
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      itens: ['Pístola', 'Colete'],
      x: 0.35,
      y: 0.7,
    },
  ])
  // O Mirante já foi pego (o "já peguei" é da conta, #80).
  const mirante = locais.find((local) => local['nome'] === 'Mirante')
  await conta.inserir('encontrados', { local_id: mirante?.['id'] })
  const galpao = locais.find((local) => local['nome'] === 'Galpão do porto')
  const caminho = `${conta.id}/${String(galpao?.['id'])}/p1.png`
  await conta.enviarArquivo(caminho, await imagemPng(page, 1280, 720), 'image/png')
  await conta.inserir('prints', {
    local_id: galpao?.['id'],
    caminho,
    largura: 1280,
    altura: 720,
    ordem: 0,
  })
  await entrarComo(conta)
  await page.goto('/')

  const painel = page.getByRole('complementary', { name: 'Locais' })
  const pinoDoGalpao = page.getByRole('button', { name: 'Galpão do porto', exact: true })
  await expect(page.locator('.pino-local')).toHaveCount(3)

  // Sem acento e em minúsculas: acha o "Pístola" do Galpão. Lista e mapa só com ele.
  await painel.getByRole('searchbox', { name: 'Buscar' }).fill('pistola')
  await expect(painel.getByText('1 local encontrado.')).toBeVisible()
  await expect(page.locator('.pino-local')).toHaveCount(1)
  expect(await distanciaDoCentro(page, pinoDoGalpao)).toBeGreaterThan(50)

  // Escolher na lista: o detalhe abre e o mapa centraliza no Galpão.
  const item = painel
    .getByRole('region', { name: '1 local no mapa' })
    .getByRole('button', { name: /Galpão do porto/ })
  await item.click()
  const detalhe = painel.getByRole('article', { name: 'Galpão do porto' })
  await expect(detalhe).toBeVisible()
  await expect.poll(() => distanciaDoCentro(page, pinoDoGalpao)).toBeLessThan(3)

  // O print em tela cheia, baixado do Storage com o tamanho original.
  await detalhe.getByRole('button', { name: 'Abrir print 1 de 1' }).click()
  const telaCheia = page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
  const imagem = telaCheia.getByRole('img')
  await expect
    .poll(() => imagem.evaluate((elemento: HTMLImageElement) => elemento.naturalWidth))
    .toBe(1280)
  await page.keyboard.press('Escape')
  await expect(telaCheia).toBeHidden()

  // Voltar: a busca continua e o foco volta ao item da lista.
  await detalhe.getByRole('button', { name: '← Voltar' }).click()
  await expect(painel.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('pistola')
  await expect(item).toBeFocused()
})
