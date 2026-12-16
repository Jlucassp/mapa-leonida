import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-02 (US-04): logado → + Novo local → tocar no mapa → preencher → salvar → o pino
// aparece e o detalhe abre. E2E-08 (US-05): tocar no pino abre o detalhe. E2E-04 (US-06 e
// US-07): editar, mudar a posição e excluir. E2E-09 (US-08): local sem posição. E2E-10
// (US-10): "Já peguei" no detalhe, contado no progresso (US-13).
// O banco e o Storage são o Supabase falso (e2e/banco-falso.ts).

test.describe('locais (US-04 a US-08, US-10)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-02: novo local → toca no mapa → preenche → salva → pino e detalhe', async ({
    page,
  }) => {
    const { criados } = await bancoFalso(page)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    // O local que já existia aparece como pino.
    await expect(page.locator('.leaflet-marker-icon[title="Posto da praia"]')).toBeVisible()
    await expect(page.locator('.pino-local')).toHaveCount(1)

    // "+ Novo local" liga o modo de tocar no mapa; Esc cancela.
    const novoLocal = page.getByRole('button', { name: '+ Novo local' })
    await novoLocal.click()
    await expect(novoLocal).toHaveAttribute('aria-pressed', 'true')
    const dica = page
      .getByRole('status')
      .filter({ hasText: 'Toque no mapa onde fica o novo local' })
    await expect(dica).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dica).toBeHidden()
    await expect(novoLocal).toHaveAttribute('aria-pressed', 'false')

    // Atalho N liga de novo; o toque no mapa abre o formulário com o foco no nome.
    await page.keyboard.press('n')
    await expect(dica).toBeVisible()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await expect(formulario.getByLabel('Nome do local')).toBeFocused()

    // TC-01 no navegador: sem nome não salva.
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario.getByText('Dê um nome ao local.')).toBeVisible()
    expect(criados).toHaveLength(0)

    // TC-02: a região sugere as já usadas.
    const idDaLista = await formulario.getByLabel('Região').getAttribute('list')
    await expect(page.locator(`datalist[id="${idDaLista}"] option`)).toHaveAttribute(
      'value',
      'Vice City',
    )

    await formulario.getByLabel('Nome do local').fill('Galpão do porto')
    await formulario.getByLabel('Categoria').selectOption('arma')
    await formulario.getByLabel('Região').fill('Vice City')
    await formulario.getByLabel('O que tem aqui (um item por linha)').fill('Colete\nPistola')
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    // O pino aparece na hora e o detalhe abre no painel.
    await expect(formulario).toBeHidden()
    await expect(page.locator('.leaflet-marker-icon[title="Galpão do porto"]')).toBeVisible()
    const detalhe = painel.getByRole('article', { name: 'Galpão do porto' })
    await expect(detalhe).toBeVisible()
    await expect(detalhe).toContainText('Armas')
    await expect(detalhe).toContainText('Colete')

    expect(criados).toHaveLength(1)
    const [criado] = criados
    expect(criado).toMatchObject({
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      regiao: 'Vice City',
      itens: ['Colete', 'Pistola'],
      status: 'confirmado',
    })
    expect(criado).not.toHaveProperty('coletado') // o "Já peguei" é da conta (#80)
    expect(criado).not.toHaveProperty('pauta') // a pauta tem a tabela dela, só do admin
    // A posição é normalizada (0 a 1) e fica perto do centro da ilha, onde o mapa abre.
    expect(criado?.['x']).toBeGreaterThan(0.3)
    expect(criado?.['x']).toBeLessThan(0.7)
    expect(criado?.['y']).toBeGreaterThan(0.3)
    expect(criado?.['y']).toBeLessThan(0.7)
    expect(criado).not.toHaveProperty('owner_id') // quem define o dono é o banco (RLS)

    // Voltar fecha o detalhe.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    await expect(page.locator('.pino-local')).toHaveCount(2)
  })

  test('sem internet ao salvar: avisa e o formulário fica com o que foi digitado', async ({
    page,
  }) => {
    await bancoFalso(page, { falharAoCriar: true })
    await page.goto('/')

    await page.getByRole('button', { name: '+ Novo local' }).click()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Galpão do porto')
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario.getByRole('alert')).toHaveText(
      'Não deu para salvar agora. Confira a internet e tente de novo.',
    )
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Galpão do porto')
    await expect(page.locator('.leaflet-marker-icon[title="Galpão do porto"]')).toHaveCount(0)

    // Esc fecha o formulário sem salvar.
    await page.keyboard.press('Escape')
    await expect(formulario).toBeHidden()
  })

  test('E2E-08: tocar no pino abre o detalhe; aberto por cima, sem anel; coletado esmaecido', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
    const mirante = page.getByRole('button', { name: 'Mirante (já peguei)' })
    const circulo = (pino: typeof posto) => pino.locator('.pino-local__circulo')
    const solto = (pino: typeof posto) => pino.locator('.pino-local__solto')

    // Veículos de destaque é o carro solto, sem o círculo (#75); Outros fica no círculo, com a
    // cor do tipo (#6b7280) posta sem `style` inline (CSP).
    await expect(solto(posto).locator('svg path')).toHaveCount(2)
    await expect(circulo(posto)).toHaveCount(0)
    await expect(circulo(mirante)).toHaveCSS('background-color', 'rgb(107, 114, 128)')

    // Coletado esmaecido; nenhum selecionado.
    await expect(page.locator('.pino-local')).toHaveCount(2)
    await expect(circulo(mirante)).toHaveCSS('opacity', '0.5')
    await expect(solto(posto)).toHaveCSS('opacity', '1')
    await expect(posto).not.toHaveAttribute('aria-current')

    // Tocar no pino abre o detalhe; o pino fica por cima, sem anel de destaque (#74).
    await posto.click()
    const detalhe = painel.getByRole('article', { name: 'Posto da praia' })
    await expect(detalhe).toBeVisible()
    await expect(detalhe).toContainText('Veículos de destaque')
    await expect(detalhe).toContainText('Vice City')
    await expect(posto).toHaveAttribute('aria-current', 'true')
    await expect(posto).toHaveCSS('box-shadow', 'none')
    const zIndice = async (pino: typeof posto) =>
      Number(await pino.evaluate((elemento) => elemento.style.zIndex))
    expect(await zIndice(posto)).toBeGreaterThan(await zIndice(mirante))

    // Outro pino troca o detalhe; aberto, o coletado continua esmaecido.
    await mirante.click()
    const detalheDoMirante = painel.getByRole('article', { name: 'Mirante' })
    await expect(detalheDoMirante.getByRole('checkbox', { name: 'Já peguei' })).toBeChecked()
    await expect(detalheDoMirante).toContainText('Pacote escondido')
    await expect(posto).not.toHaveAttribute('aria-current')
    await expect(circulo(mirante)).toHaveCSS('opacity', '0.5')
    await expect(mirante).toHaveCSS('box-shadow', 'none')
    await expect(mirante).toHaveCSS('opacity', '1')

    // Voltar fecha o detalhe e devolve o foco ao pino; Enter abre de novo, com o foco no detalhe.
    await painel.getByRole('button', { name: '← Voltar' }).click()
    await expect(page.locator('.pino-local')).toHaveCount(2)
    await expect(mirante).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(painel.getByRole('article', { name: 'Mirante' })).toBeFocused()
  })

  test('E2E-08: escolhendo o ponto do local novo, tocar num pino marca o ponto ali', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')

    const caixa = await page
      .getByRole('button', { name: 'Posto da praia', exact: true })
      .boundingBox()
    if (!caixa) throw new Error('pino sem tamanho')
    await page.getByRole('button', { name: '+ Novo local' }).click()
    // Clique na posição do pino (o pino não recebe o toque, então o Playwright não clica "nele").
    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)

    await expect(page.getByRole('dialog', { name: 'Novo local' })).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(0) // o detalhe do Posto não abriu
  })

  test('E2E-04: Editar abre preenchido; salvar muda o detalhe e o pino', async ({ page }) => {
    const { alterados, pedidos } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await painel.getByRole('button', { name: 'Editar' }).click()

    // O formulário abre preenchido (US-06), com o foco no nome.
    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Posto da praia')
    await expect(formulario.getByLabel('Nome do local')).toBeFocused()
    await expect(formulario.getByLabel('Categoria')).toHaveValue('veiculo')
    await expect(formulario.getByLabel('Região')).toHaveValue('Vice City')
    await expect(formulario.getByLabel('Situação')).toHaveValue('confirmado')

    await formulario.getByLabel('Nome do local').fill('Posto 24 horas')
    await formulario.getByLabel('O que tem aqui (um item por linha)').fill('Moto\nGasolina')
    await formulario.getByLabel('Ideia de vídeo (pauta)').fill('Corrida até o posto')
    await formulario.getByLabel('Já peguei').check()
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    // Fecha; o detalhe e o pino mostram o novo; o foco volta para "Editar".
    await expect(formulario).toBeHidden()
    const detalhe = painel.getByRole('article', { name: 'Posto 24 horas' })
    await expect(detalhe).toContainText('Gasolina')
    await expect(detalhe.getByRole('checkbox', { name: 'Já peguei' })).toBeChecked()
    await expect(detalhe.getByRole('button', { name: 'Editar' })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Posto 24 horas (já peguei)' })).toHaveAttribute(
      'title',
      'Posto 24 horas',
    )

    expect(alterados).toEqual([
      {
        id: 'existente-1',
        corpo: {
          nome: 'Posto 24 horas',
          categoria_id: 'veiculo',
          classe_id: null,
          regiao: 'Vice City',
          itens: ['Moto', 'Gasolina'],
          detalhes: null,
          status: 'confirmado',
        },
      },
    ])
    // A pauta e o "Já peguei" vão cada um para a tabela dele (#80), depois do local.
    expect(pedidos).toEqual([
      'alterar local existente-1',
      'pauta existente-1: Corrida até o posto',
      'encontrado existente-1',
    ])
  })

  test('E2E-04: Mudar posição → toca no mapa → o pino vai para lá', async ({ page }) => {
    const { alterados } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })

    await posto.click()
    const detalhe = painel.getByRole('article', { name: 'Posto da praia' })
    const mudar = detalhe.getByRole('button', { name: 'Mudar posição' })

    // Liga o modo de tocar no mapa, com o nome do local na faixa; Esc cancela.
    await mudar.click()
    await expect(mudar).toHaveAttribute('aria-pressed', 'true')
    const dica = page
      .getByRole('status')
      .filter({ hasText: 'Toque no mapa na nova posição de “Posto da praia”.' })
    await expect(dica).toBeVisible()
    await expect(page.getByRole('button', { name: '+ Novo local' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await page.keyboard.press('Escape')
    await expect(dica).toBeHidden()
    await expect(mudar).toHaveAttribute('aria-pressed', 'false')

    // De novo, agora tocando no meio do mapa: o pino vai para onde tocou.
    await mudar.click()
    const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
    if (!mapa) throw new Error('mapa sem tamanho')
    const alvo = { x: mapa.x + mapa.width / 2, y: mapa.y + mapa.height / 2 }
    await page.mouse.click(alvo.x, alvo.y)

    await expect(detalhe.getByRole('status')).toHaveText('Posição atualizada.')
    await expect(dica).toBeHidden()
    const caixa = await posto.boundingBox()
    expect(Math.abs((caixa?.x ?? 0) + (caixa?.width ?? 0) / 2 - alvo.x)).toBeLessThan(2)
    expect(Math.abs((caixa?.y ?? 0) + (caixa?.height ?? 0) / 2 - alvo.y)).toBeLessThan(2)

    // Só a posição vai para o banco, normalizada (0 a 1).
    expect(alterados).toHaveLength(1)
    expect(alterados[0]?.id).toBe('existente-1')
    expect(Object.keys(alterados[0]?.corpo ?? {}).sort()).toEqual(['x', 'y'])
    for (const valor of Object.values(alterados[0]?.corpo ?? {})) {
      expect(valor).toBeGreaterThan(0.3)
      expect(valor).toBeLessThan(0.7)
    }
  })

  test('mudar posição sem internet: o pino volta e o detalhe avisa', async ({ page }) => {
    await bancoFalso(page, { falharAoAlterar: true })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })

    await posto.click()
    const antes = await posto.boundingBox()
    await painel.getByRole('button', { name: 'Mudar posição' }).click()
    await tocarNoMeioDoMapa(page)

    // Otimista: o pino vai na hora; quando o banco falha, volta para onde estava.
    await expect.poll(async () => await posto.boundingBox()).not.toEqual(antes)
    await expect(painel.getByRole('alert')).toHaveText(
      'Não deu para mudar a posição. Confira a internet e tente de novo.',
    )
    await expect.poll(async () => await posto.boundingBox()).toEqual(antes)
  })

  test('E2E-04: Excluir pede confirmação com o nome; confirmado, o local e os prints somem', async ({
    page,
  }) => {
    const { exclusao } = await bancoFalso(page, {
      locais: [POSTO, MIRANTE],
      arquivosDosPrints: ['print-1.webp', 'print-2.webp'],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })

    // A confirmação mostra o nome; o foco começa em "Manter"; Esc mantém.
    await posto.click()
    await painel.getByRole('button', { name: 'Excluir' }).click()
    const confirmacao = page.getByRole('dialog', { name: 'Excluir local?' })
    await expect(confirmacao).toContainText('“Posto da praia” sai do mapa')
    await expect(confirmacao.getByRole('button', { name: 'Manter' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirmacao).toBeHidden()
    await expect(painel.getByRole('article', { name: 'Posto da praia' })).toBeVisible()
    expect(exclusao).toEqual([])

    // Confirmado: o pino some, o painel avisa e o foco vai para o mapa.
    await painel.getByRole('button', { name: 'Excluir' }).click()
    await confirmacao.getByRole('button', { name: 'Excluir' }).click()
    await expect(confirmacao).toBeHidden()
    await expect(posto).toHaveCount(0)
    await expect(painel.getByText('“Posto da praia” foi excluído.')).toHaveAttribute(
      'role',
      'status',
    )
    await expect(page.locator('.pino-local')).toHaveCount(1)
    await expect(page.locator('.leaflet-container')).toBeFocused()

    // RN-05: primeiro os arquivos da pasta do local, depois o local.
    expect(exclusao).toEqual([
      `listar ${POSTO.owner_id}/existente-1`,
      `apagar ${POSTO.owner_id}/existente-1/print-1.webp, ${POSTO.owner_id}/existente-1/print-2.webp`,
      'excluir existente-1',
    ])
  })

  test('excluir sem internet: avisa na janela e o local fica', async ({ page }) => {
    const { exclusao } = await bancoFalso(page, {
      falharAoApagarArquivos: true,
      arquivosDosPrints: ['print-1.webp'],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await painel.getByRole('button', { name: 'Excluir' }).click()
    const confirmacao = page.getByRole('dialog', { name: 'Excluir local?' })
    await confirmacao.getByRole('button', { name: 'Excluir' }).click()

    await expect(confirmacao.getByRole('alert')).toHaveText(
      'Não deu para excluir agora. Confira a internet e tente de novo.',
    )
    expect(exclusao).not.toContain('excluir existente-1')
    await confirmacao.getByRole('button', { name: 'Manter' }).click()
    await expect(page.getByRole('button', { name: 'Posto da praia', exact: true })).toBeVisible()
  })

  test('E2E-09: cadastrar sem posição → seção própria → Posicionar no mapa → vira pino', async ({
    page,
  }) => {
    const { criados, alterados } = await bancoFalso(page)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    // "+ Novo local" → "Cadastrar sem posição": o formulário abre sem tocar no mapa.
    await page.getByRole('button', { name: '+ Novo local' }).click()
    await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Rádio pirata')
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario).toBeHidden()
    const detalhe = painel.getByRole('article', { name: 'Rádio pirata' })
    await expect(detalhe).toContainText('Este local ainda não tem posição no mapa.')
    await expect(page.locator('.pino-local')).toHaveCount(1) // só o Posto
    expect(criados[0]).toMatchObject({ nome: 'Rádio pirata', x: null, y: null })

    // Voltar: abre a lista dos sem posição na barra (#81), com o foco no local.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    const secao = painel.getByRole('region', { name: 'Sem posição no mapa (1)' })
    const item = secao.getByRole('button', { name: /Rádio pirata/ })
    await expect(item).toBeFocused()
    await expect(page.locator('.pino-local')).toHaveCount(1)

    // Pelo item, o detalhe abre; "Posicionar no mapa" → tocar → vira pino.
    await item.click()
    await detalhe.getByRole('button', { name: 'Posicionar no mapa' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Toque no mapa onde fica “Rádio pirata”.' }),
    ).toBeVisible()
    await tocarNoMeioDoMapa(page)

    await expect(detalhe.getByRole('status')).toHaveText('Local posicionado no mapa.')
    await expect(page.locator('.pino-local[title="Rádio pirata"]')).toBeVisible()
    await expect(detalhe.getByRole('button', { name: 'Mudar posição' })).toBeVisible()
    await expect(detalhe).not.toContainText('ainda não tem posição')
    expect(alterados).toHaveLength(1)
    expect(Object.keys(alterados[0]?.corpo ?? {}).sort()).toEqual(['x', 'y'])

    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    await expect(secao).toHaveCount(0)
    await expect(painel.getByText('Todos os locais têm posição no mapa.')).toBeVisible()
    await expect(page.locator('.pino-local[title="Rádio pirata"]')).toBeFocused()
    await expect(page.locator('.pino-local')).toHaveCount(2)
  })

  test('E2E-09: só pelo teclado, + Novo local → Tab → "Cadastrar sem posição"', async ({
    page,
  }) => {
    await bancoFalso(page)
    await page.goto('/')

    const novoLocal = page.getByRole('button', { name: '+ Novo local' })
    await novoLocal.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab') // a faixa vem logo depois do botão flutuante
    await expect(page.getByRole('button', { name: 'Cadastrar sem posição' })).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(
      page.getByRole('dialog', { name: 'Novo local' }).getByLabel('Nome do local'),
    ).toBeFocused()
  })

  test('E2E-10: "Já peguei" no detalhe salva na hora e o pino esmaece; desmarcar volta', async ({
    page,
  }) => {
    const { alterados, pedidos } = await bancoFalso(page)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    // O Posto é de Veículos de destaque: o pino é o carro solto (#75).
    const desenho = page.locator('.pino-local__solto')
    const progresso = painel.getByRole('progressbar')

    // O progresso da barra (US-13) começa em zero.
    await expect(progresso).toHaveAccessibleName('Encontrei 0 de 1 local (0 %).')
    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const caixa = painel.getByRole('checkbox', { name: 'Já peguei' })
    await expect(caixa).not.toBeChecked()
    await expect(desenho).toHaveCSS('opacity', '1')

    // Marcar: a caixa e o pino mudam na hora (o pino segue aberto).
    await caixa.check()
    await expect(desenho).toHaveCSS('opacity', '0.5')
    await expect(page.getByRole('button', { name: 'Posto da praia (já peguei)' })).toBeVisible()
    // É da conta de quem entrou (#80): vai para `encontrados`, o local não muda.
    await expect.poll(() => pedidos).toEqual(['encontrado existente-1'])

    // De volta à barra, o progresso conta o que acabou de ser encontrado.
    await painel.getByRole('button', { name: '← Voltar' }).click()
    await expect(progresso).toHaveAccessibleName('Encontrei 1 de 1 local (100 %).')
    await page.getByRole('button', { name: 'Posto da praia (já peguei)' }).click()

    // Desmarcar volta ao normal.
    await caixa.uncheck()
    await expect(desenho).toHaveCSS('opacity', '1')
    await expect
      .poll(() => pedidos)
      .toEqual(['encontrado existente-1', 'não encontrado existente-1'])
    expect(alterados).toEqual([])
  })

  test('"Já peguei" sem internet: volta como estava e o detalhe avisa', async ({ page }) => {
    await bancoFalso(page, { falharAoAlterar: true })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const desenho = page.locator('.pino-local__solto')

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const caixa = painel.getByRole('checkbox', { name: 'Já peguei' })
    await caixa.click()

    // Otimista: marca na hora; quando o banco falha, desmarca e avisa.
    await expect(desenho).toHaveCSS('opacity', '0.5')
    await expect(painel.getByRole('alert')).toHaveText(
      'Não deu para salvar agora. Confira a internet e tente de novo.',
    )
    await expect(caixa).not.toBeChecked()
    await expect(desenho).toHaveCSS('opacity', '1')
  })
})
