import { expect, test } from './csp.ts'
import { bancoFalso, DONO, POSTO, printExistente, tocarNoMeioDoMapa } from './banco-falso.ts'
import { imagemPng, salvarSessao } from './suporte.ts'

// E2E-11 (US-09): escolher vários prints no cadastro → reduzidos no navegador (lado maior até
// 1920 px) → enviados depois do local → o primeiro no alto do cartão (US-24) → tela cheia
// com anterior, próximo e Esc. Também: remover e pôr na edição, o limite de 10 e a falha no envio.

const CAMPO = 'Escolher prints (pode escolher vários)'

/** O nome do arquivo é um UUID novo a cada envio: troca por "UUID" para comparar. */
const semUuidDoArquivo = (pedido: string) =>
  pedido.replace(/\/[0-9a-f-]{36}\.(webp|jpg)$/, '/UUID.$1')

test.describe('prints (US-09)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-11: dois prints no cadastro → reduzidos → enviados → capa do cartão → tela cheia', async ({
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

    // O primeiro print no alto do cartão, com "1 de 2" no canto. As setas e o arrastar passam
    // os prints na própria capa (#95); tocar abre a tela cheia no que está à vista, com a
    // imagem reduzida.
    const cartao = page.getByRole('article', { name: 'Galpão do porto' })
    const primeira = cartao.getByRole('button', { name: 'Abrir print 1 de 2' })
    const segunda = cartao.getByRole('button', { name: 'Abrir print 2 de 2' })
    const larguraDe = (capa: typeof primeira) =>
      capa.locator('img').evaluate((imagem: HTMLImageElement) => imagem.naturalWidth)
    await expect(cartao.getByText('1 de 2', { exact: true })).toBeVisible()
    await expect.poll(() => larguraDe(primeira)).toBe(1920)

    await cartao.getByRole('button', { name: 'Próximo print' }).click()
    await expect(cartao.getByText('2 de 2', { exact: true })).toBeVisible()
    await expect.poll(() => larguraDe(segunda)).toBe(1280)
    await expect(cartao.getByRole('button', { name: 'Próximo print' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    // Arrastar para a direita volta um print (no celular, o dedo); não abre a tela cheia.
    const caixa = await segunda.boundingBox()
    if (!caixa) throw new Error('capa sem tamanho')
    await page.mouse.move(caixa.x + 60, caixa.y + caixa.height / 2)
    await page.mouse.down()
    await page.mouse.move(caixa.x + 200, caixa.y + caixa.height / 2, { steps: 5 })
    await page.mouse.up()
    await expect(primeira).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })).toBeHidden()

    await primeira.click()
    const telaCheia = page.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
    const imagem = telaCheia.getByRole('img', { name: 'Print 1 de 2 de “Galpão do porto”' })
    await expect(imagem).toBeVisible()
    await expect
      .poll(() => imagem.evaluate((elemento: HTMLImageElement) => elemento.naturalWidth))
      .toBe(1920)

    // Próximo, seta para a esquerda e Esc (fecha só a tela cheia); o foco volta à capa.
    await telaCheia.getByRole('button', { name: 'Próximo →' }).click()
    await expect(telaCheia.getByText('2 de 2')).toBeVisible()
    await page.keyboard.press('ArrowLeft')
    await expect(telaCheia.getByText('1 de 2')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(telaCheia).toBeHidden()
    await expect(primeira).toBeFocused()
    await expect(cartao).toBeVisible()
  })

  test('Editar: remover um print e pôr outro (remove antes de enviar)', async ({ page }) => {
    const banco = await bancoFalso(page, {
      prints: [printExistente(POSTO.id, 1), printExistente(POSTO.id, 2)],
    })
    await page.goto('/')
    const novo = await imagemPng(page, 1920, 1080)

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    const capa = cartao.getByRole('button', { name: 'Abrir print 1 de 2' })
    await expect(capa.locator('img')).toHaveAttribute('src', /p1\.webp/)
    await cartao.getByRole('button', { name: 'Editar' }).click()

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
    // A capa passa a ser o que era o segundo print.
    await expect(capa.locator('img')).toHaveAttribute('src', /p2\.webp/)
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

  test('#93: Ctrl+V cola uma imagem copiada como print; a capa do cartão mostra ela inteira', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
    const banco = await bancoFalso(page)
    await page.goto('/')

    // Uma capa de livro (em pé) copiada para a área de transferência, como um recorte da tela.
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 900
      const contexto = canvas.getContext('2d')
      if (!contexto) throw new Error('sem canvas')
      contexto.fillStyle = '#ff5a4e'
      contexto.fillRect(0, 0, 600, 900)
      const imagem = await new Promise<Blob | null>((pronto) => canvas.toBlob(pronto, 'image/png'))
      if (!imagem) throw new Error('sem imagem')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagem })])
    })

    await page.getByRole('button', { name: '+ Novo local' }).click()
    await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Livro do porto')
    // Com o cursor no nome: a área de transferência só tem a imagem, então ela vira print.
    await page.keyboard.press('ControlOrMeta+V')

    const escolhidos = formulario.getByRole('list', { name: 'Prints do local' })
    await expect(escolhidos.getByRole('button', { name: 'Tirar Imagem colada 1' })).toBeVisible()
    await expect(formulario.getByText('1 de 10')).toBeVisible()
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Livro do porto')
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario).toBeHidden()
    expect(banco.linhasDosPrints.map((linha) => [linha['largura'], linha['altura']])).toEqual([
      [600, 900],
    ])

    // A capa inteira, sem cortar: a imagem guarda a proporção (2:3) e a altura tem limite; dos
    // lados, o fundo escuro.
    const cartao = page.getByRole('article', { name: 'Livro do porto' })
    const capa = cartao.getByRole('button', { name: 'Abrir print 1 de 1' })
    const imagem = capa.locator('img')
    await expect
      .poll(() => imagem.evaluate((elemento: HTMLImageElement) => elemento.naturalWidth))
      .toBe(600)
    const [caixaDaCapa, caixaDaImagem] = await Promise.all([
      capa.boundingBox(),
      imagem.boundingBox(),
    ])
    if (!caixaDaCapa || !caixaDaImagem) throw new Error('capa sem tamanho')
    expect(caixaDaImagem.width / caixaDaImagem.height).toBeCloseTo(600 / 900, 1)
    expect(caixaDaImagem.height).toBeLessThanOrEqual(260)
    expect(caixaDaImagem.width).toBeLessThan(caixaDaCapa.width)
  })

  test('print que não foi gravado: o local fica salvo, o arquivo é apagado e o cartão avisa', async ({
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
    const cartao = page.getByRole('article', { name: 'Rádio pirata' })
    await expect(cartao.getByRole('alert')).toHaveText(
      'O local foi salvo, mas 1 print não foi enviado. Confira a internet e tente de novo em Editar.',
    )
    // O arquivo já tinha subido: sem a linha, ele é apagado (nada de arquivo órfão).
    await expect.poll(() => banco.arquivos.size).toBe(0)
    expect(banco.pedidos.at(-1)).toMatch(/^apagar arquivo /)
  })
})
