import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, DONO, POSTO, printExistente, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-11 (US-09): escolher vários prints no cadastro → reduzidos no navegador (lado maior até
// 1920 px) → enviados depois do local → miniaturas no detalhe → tela cheia com anterior,
// próximo e Esc. Também: remover e pôr na edição, o limite de 10 e a falha no envio.

/** Um PNG de verdade, desenhado num canvas do navegador (o print "do PS5"). */
async function imagemPng(page: Page, largura: number, altura: number): Promise<Buffer> {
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

const CAMPO = 'Escolher prints (pode escolher vários)'

/** O nome do arquivo é um UUID novo a cada envio: troca por "UUID" para comparar. */
const semUuidDoArquivo = (pedido: string) =>
  pedido.replace(/\/[0-9a-f-]{36}\.(webp|jpg)$/, '/UUID.$1')

test.describe('prints (US-09)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-11: dois prints no cadastro → reduzidos → enviados → miniaturas → tela cheia', async ({
    page,
  }) => {
    const banco = await bancoFalso(page)
    await page.goto('/')
    const print4k = await imagemPng(page, 3840, 2160)
    const printPequeno = await imagemPng(page, 1280, 720)

    await page.getByRole('button', { name: '+ Novo local' }).click()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Galpão do porto')
    await formulario.getByLabel(CAMPO).setInputFiles([
      { name: 'print-4k.png', mimeType: 'image/png', buffer: print4k },
      { name: 'print-pequeno.png', mimeType: 'image/png', buffer: printPequeno },
    ])

    // As miniaturas dos escolhidos aparecem no formulário, antes de enviar.
    const escolhidos = formulario.getByRole('list', { name: 'Prints do local' })
    await expect(escolhidos.getByRole('img')).toHaveCount(2)
    await expect(formulario.getByText('2 de 10')).toBeVisible()
    expect(banco.pedidos).toEqual([]) // nada sai antes do "Salvar"

    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario).toBeHidden()

    // Primeiro o local; depois cada print: arquivo e linha (docs/03).
    expect(banco.pedidos.map(semUuidDoArquivo)).toEqual([
      'criar local novo-1',
      `enviar arquivo ${DONO}/novo-1/UUID.webp`,
      'gravar print ordem 0',
      `enviar arquivo ${DONO}/novo-1/UUID.webp`,
      'gravar print ordem 1',
    ])
    // Reduzidos no navegador: o 4K vira 1920 × 1080; o pequeno fica como está. Em WebP.
    expect(banco.linhasDosPrints.map((linha) => [linha['largura'], linha['altura']])).toEqual([
      [1920, 1080],
      [1280, 720],
    ])
    for (const arquivo of banco.arquivos.values()) {
      expect(arquivo.tipo).toBe('image/webp')
      expect(arquivo.corpo.length).toBeLessThan(print4k.length)
    }

    // Miniaturas no detalhe; tocar abre a tela cheia com a imagem reduzida.
    const detalhe = page.getByRole('article', { name: 'Galpão do porto' })
    await expect(detalhe.getByRole('heading', { name: 'Prints (2)' })).toBeVisible()
    const primeira = detalhe.getByRole('button', { name: 'Abrir print 1 de 2' })
    await primeira.click()
    const telaCheia = page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
    const imagem = telaCheia.getByRole('img', { name: 'Print 1 de 2 de “Galpão do porto”' })
    await expect(imagem).toBeVisible()
    await expect
      .poll(() => imagem.evaluate((elemento: HTMLImageElement) => elemento.naturalWidth))
      .toBe(1920)

    // Próximo, seta para a esquerda e Esc; o foco volta à miniatura.
    await telaCheia.getByRole('button', { name: 'Próximo →' }).click()
    await expect(telaCheia.getByText('2 de 2')).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await expect(telaCheia.getByText('1 de 2')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(telaCheia).toBeHidden()
    await expect(primeira).toBeFocused()
  })

  test('Editar: remover um print e pôr outro (remove antes de enviar)', async ({ page }) => {
    const banco = await bancoFalso(page, {
      prints: [printExistente(POSTO.id, 1), printExistente(POSTO.id, 2)],
    })
    await page.goto('/')
    const novo = await imagemPng(page, 1920, 1080)

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const detalhe = page.getByRole('article', { name: 'Posto da praia' })
    await expect(detalhe.getByRole('heading', { name: 'Prints (2)' })).toBeVisible()
    await detalhe.getByRole('button', { name: 'Editar' }).click()

    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByText('2 de 10')).toBeVisible()
    await formulario.getByRole('button', { name: 'Remover' }).first().click()
    await expect(formulario.getByRole('button', { name: 'Manter' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await formulario
      .getByLabel(CAMPO)
      .setInputFiles({ name: 'novo.png', mimeType: 'image/png', buffer: novo })
    await expect(formulario.getByText('2 de 10')).toBeVisible()
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario).toBeHidden()

    // O que sai: o arquivo e depois a linha; o novo continua a ordem (2).
    expect(banco.pedidos.map(semUuidDoArquivo)).toEqual([
      'alterar local existente-1',
      `apagar arquivo ${DONO}/existente-1/p1.webp`,
      'apagar linha print-existente-1-1',
      `enviar arquivo ${DONO}/existente-1/UUID.webp`,
      'gravar print ordem 2',
    ])
    await expect(detalhe.getByRole('heading', { name: 'Prints (2)' })).toBeVisible()
  })

  test('limite de 10: avisa no campo e só aceita o que cabe', async ({ page }) => {
    const nove = Array.from({ length: 9 }, (_, indice) => printExistente(POSTO.id, indice + 1))
    await bancoFalso(page, { prints: nove })
    await page.goto('/')
    const imagem = await imagemPng(page, 800, 450)

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await page.getByRole('button', { name: 'Editar' }).click()
    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByText('9 de 10')).toBeVisible()
    await formulario.getByLabel(CAMPO).setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: imagem },
      { name: 'b.png', mimeType: 'image/png', buffer: imagem },
    ])

    await expect(formulario.getByRole('alert')).toHaveText(
      'Cabe só mais 1 print neste local (o máximo é 10). Os outros ficaram de fora.',
    )
    await expect(formulario.getByText('10 de 10')).toBeVisible()
    await expect(formulario.getByLabel(CAMPO)).toBeDisabled()
  })

  test('print que não foi gravado: o local fica salvo, o arquivo é apagado e o detalhe avisa', async ({
    page,
  }) => {
    const banco = await bancoFalso(page, { falharAoGravarPrint: true })
    await page.goto('/')
    const imagem = await imagemPng(page, 1280, 720)

    await page.getByRole('button', { name: '+ Novo local' }).click()
    await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Rádio pirata')
    await formulario
      .getByLabel(CAMPO)
      .setInputFiles({ name: 'radio.png', mimeType: 'image/png', buffer: imagem })
    await expect(formulario.getByText('1 de 10')).toBeVisible()
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario).toBeHidden()
    const detalhe = page.getByRole('article', { name: 'Rádio pirata' })
    await expect(detalhe.getByRole('alert')).toHaveText(
      'O local foi salvo, mas 1 print não foi enviado. Confira a internet e tente de novo em Editar.',
    )
    // O arquivo já tinha subido: sem a linha, ele é apagado (nada de arquivo órfão).
    await expect.poll(() => banco.arquivos.size).toBe(0)
    expect(banco.pedidos.at(-1)).toMatch(/^apagar arquivo /)
  })
})
