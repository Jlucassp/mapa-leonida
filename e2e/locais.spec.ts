import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-02 (US-04): logado → + Novo local → tocar no mapa → preencher → salvar → o pino
// aparece e o cartão abre em cima dele. E2E-08 (US-05, US-24): tocar no pino abre o cartão.
// E2E-04 (US-06 e US-07): editar, mudar a posição e excluir. E2E-09 (US-08): local sem
// posição. E2E-10 (US-10): "Encontrado" no cartão, contado no progresso (US-13).
// O banco e o Storage são o Supabase falso (e2e/banco-falso.ts).

test.describe('locais (US-04 a US-08, US-10)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-02: novo local → toca no mapa → preenche → salva → pino e cartão', async ({ page }) => {
    const { criados } = await bancoFalso(page)
    await page.goto('/')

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
    await formulario.getByLabel('Itens (um por linha)').fill('Colete\nPistola')
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    // O pino aparece na hora e o cartão abre em cima dele, no mapa (US-24).
    await expect(formulario).toBeHidden()
    await expect(page.locator('.leaflet-marker-icon[title="Galpão do porto"]')).toBeVisible()
    const cartao = page.locator('.leaflet-popup').getByRole('article', { name: 'Galpão do porto' })
    await expect(cartao).toBeVisible()
    await expect(cartao).toBeFocused()
    await expect(cartao).toContainText('Armas')
    await expect(cartao).toContainText('Colete')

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

    // O X fecha o cartão; o foco volta para o pino.
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await expect(cartao).toBeHidden()
    await expect(page.locator('.pino-local')).toHaveCount(2)
    await expect(page.locator('.leaflet-marker-icon[title="Galpão do porto"]')).toBeFocused()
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

  test('E2E-08: tocar no pino abre o cartão em cima dele; aberto por cima, sem anel; coletado esmaecido', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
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

    // Tocar no pino abre o cartão, em cima dele. Aberto, o coletado continua esmaecido.
    await mirante.click()
    const cartaoDoMirante = page.getByRole('article', { name: 'Mirante' })
    await expect(cartaoDoMirante).toBeFocused()
    await expect(cartaoDoMirante.getByRole('checkbox', { name: 'Encontrado' })).toBeChecked()
    await expect(cartaoDoMirante).toContainText('Pacote escondido')
    await expect(mirante).toHaveAttribute('aria-current', 'true')
    await expect(circulo(mirante)).toHaveCSS('opacity', '0.5')
    await expect(mirante).toHaveCSS('box-shadow', 'none')
    await expect(mirante).toHaveCSS('opacity', '1')

    // Outro pino (fora do cartão) troca o cartão: um só aberto, com a ponta no meio do pino
    // (US-24). O pino aberto fica por cima dos outros, sem anel de destaque (#74).
    await posto.click()
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    await expect(cartao).toBeFocused()
    await expect(cartao).toContainText('Veículos de destaque')
    await expect(cartao).toContainText('Vice City')
    await expect(page.getByRole('article')).toHaveCount(1)
    await expect(async () => {
      const ponta = await page.locator('.leaflet-popup-tip-container').boundingBox()
      const pino = await posto.boundingBox()
      if (!ponta || !pino) throw new Error('sem tamanho')
      expect(Math.abs(ponta.x + ponta.width / 2 - (pino.x + pino.width / 2))).toBeLessThan(2)
      expect(ponta.y + ponta.height).toBeLessThanOrEqual(pino.y + pino.height / 2)
      expect(ponta.y + ponta.height).toBeGreaterThan(pino.y)
    }).toPass({ timeout: 5000 })
    await expect(posto).toHaveAttribute('aria-current', 'true')
    await expect(mirante).not.toHaveAttribute('aria-current')
    await expect(posto).toHaveCSS('box-shadow', 'none')
    const zIndice = async (pino: typeof posto) =>
      Number(await pino.evaluate((elemento) => elemento.style.zIndex))
    expect(await zIndice(posto)).toBeGreaterThan(await zIndice(mirante))

    // O X fecha o cartão e devolve o foco ao pino; Enter abre de novo, com o foco no cartão.
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await expect(page.getByRole('article')).toHaveCount(0)
    await expect(page.locator('.pino-local')).toHaveCount(2)
    await expect(posto).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(cartao).toBeFocused()

    // Esc também fecha, com o foco de volta no pino.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('article')).toHaveCount(0)
    await expect(posto).toBeFocused()
  })

  test('E2E-26: tocar no mapa fora do cartão fecha (arrastar não); o foco volta ao pino', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
    if (!mapa) throw new Error('mapa sem tamanho')
    // No canto de baixo, à esquerda, acima dos créditos: longe do cartão e dos pinos.
    const longe = { x: mapa.x + 60, y: mapa.y + mapa.height - 120 }

    await posto.click()
    await expect(cartao).toBeVisible()

    // Tocar dentro do cartão não fecha.
    await cartao.getByRole('heading', { name: 'Posto da praia' }).click()
    await expect(cartao).toBeVisible()

    // Arrastar o mapa não fecha: o cartão anda junto com o pino.
    await page.mouse.move(longe.x, longe.y)
    await page.mouse.down()
    await page.mouse.move(longe.x + 80, longe.y - 40, { steps: 8 })
    await page.mouse.up()
    await expect(cartao).toBeVisible()

    // Tocar no mapa fecha; o foco volta ao pino.
    await page.mouse.click(longe.x, longe.y)
    await expect(cartao).toBeHidden()
    await expect(posto).toBeFocused()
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
    await expect(page.getByRole('article')).toHaveCount(0) // o cartão do Posto não abriu
  })

  test('E2E-04: Editar abre preenchido; salvar muda o cartão e o pino', async ({ page }) => {
    const { alterados, pedidos } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await page.getByRole('article').getByRole('button', { name: 'Editar' }).click()

    // O formulário abre preenchido (US-06), com o foco no nome.
    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Posto da praia')
    await expect(formulario.getByLabel('Nome do local')).toBeFocused()
    await expect(formulario.getByLabel('Categoria')).toHaveValue('veiculo')
    await expect(formulario.getByLabel('Região')).toHaveValue('Vice City')
    await expect(formulario.getByLabel('Situação')).toHaveValue('confirmado')

    await formulario.getByLabel('Nome do local').fill('Posto 24 horas')
    await formulario.getByLabel('Itens (um por linha)').fill('Moto\nGasolina')
    await formulario.getByLabel('Ideia de vídeo (pauta)').fill('Corrida até o posto')
    await formulario.getByLabel('Já peguei').check()
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    // Fecha; o cartão e o pino mostram o novo; o foco volta para "Editar".
    await expect(formulario).toBeHidden()
    const cartao = page.getByRole('article', { name: 'Posto 24 horas' })
    await expect(cartao).toContainText('Gasolina')
    await expect(cartao).toContainText('Corrida até o posto')
    await expect(cartao.getByRole('checkbox', { name: 'Encontrado' })).toBeChecked()
    await expect(cartao.getByRole('button', { name: 'Editar' })).toBeFocused()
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
          caracteristicas: [],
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
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })

    await posto.click()
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    const mudar = cartao.getByRole('button', { name: 'Mudar posição' })

    // Liga o modo de tocar no mapa, com o nome do local na faixa; o cartão sai da frente e o
    // foco vai para "Cancelar". Esc cancela e o cartão volta, com o foco nele.
    await mudar.click()
    const dica = page
      .getByRole('status')
      .filter({ hasText: 'Toque no mapa na nova posição de “Posto da praia”.' })
    await expect(dica).toBeVisible()
    await expect(cartao).toBeHidden()
    await expect(dica.getByRole('button', { name: 'Cancelar' })).toBeFocused()
    await expect(page.getByRole('button', { name: '+ Novo local' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await page.keyboard.press('Escape')
    await expect(dica).toBeHidden()
    await expect(cartao).toBeFocused()

    // De novo, agora tocando no meio do mapa: o pino vai para onde tocou, e o cartão volta em
    // cima dele.
    await mudar.click()
    const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
    if (!mapa) throw new Error('mapa sem tamanho')
    const alvo = { x: mapa.x + mapa.width / 2, y: mapa.y + mapa.height / 2 }
    await page.mouse.click(alvo.x, alvo.y)

    await expect(cartao.getByRole('status')).toHaveText('Posição atualizada.')
    await expect(dica).toBeHidden()
    await expect(cartao).toBeFocused()
    // O cartão volta em cima do pino, no lugar novo (o mapa pode andar para ele caber).
    await expect
      .poll(() =>
        page.evaluate(() => {
          const pino = document.querySelector('.pino-local[title="Posto da praia"]')
          const ponta = document.querySelector('.leaflet-popup-tip-container')
          if (!pino || !ponta) return null
          const a = pino.getBoundingClientRect()
          const b = ponta.getBoundingClientRect()
          return Math.abs(a.left + a.width / 2 - (b.left + b.width / 2))
        }),
      )
      .toBeLessThan(2)

    // Só a posição vai para o banco, normalizada (0 a 1).
    expect(alterados).toHaveLength(1)
    expect(alterados[0]?.id).toBe('existente-1')
    expect(Object.keys(alterados[0]?.corpo ?? {}).sort()).toEqual(['x', 'y'])
    for (const valor of Object.values(alterados[0]?.corpo ?? {})) {
      expect(valor).toBeGreaterThan(0.3)
      expect(valor).toBeLessThan(0.7)
    }
  })

  test('mudar posição sem internet: o pino volta e o cartão avisa', async ({ page }) => {
    await bancoFalso(page, { falharAoAlterar: true })
    await page.goto('/')
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    // Onde o pino está no mundo (o mapa pode andar para o cartão caber).
    const noMundo = () =>
      page.evaluate(() => {
        const pino = document.querySelector<HTMLElement>('.pino-local[title="Posto da praia"]')
        return pino ? pino.style.transform : null
      })

    await posto.click()
    await expect(cartao).toBeVisible()
    const antes = await noMundo()
    await cartao.getByRole('button', { name: 'Mudar posição' }).click()
    await tocarNoMeioDoMapa(page)

    // Otimista: o pino vai na hora; quando o banco falha, volta para onde estava.
    await expect.poll(noMundo).not.toEqual(antes)
    await expect(cartao.getByRole('alert')).toHaveText(
      'Não deu para mudar a posição. Confira a internet e tente de novo.',
    )
    await expect.poll(noMundo).toEqual(antes)
  })

  test('E2E-04: Excluir pede confirmação com o nome; confirmado, o local e os prints somem', async ({
    page,
  }) => {
    const { exclusao } = await bancoFalso(page, {
      locais: [POSTO, MIRANTE],
      arquivosDosPrints: ['print-1.webp', 'print-2.webp'],
    })
    await page.goto('/')
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
    const cartao = page.getByRole('article', { name: 'Posto da praia' })

    // A confirmação mostra o nome; o foco começa em "Manter"; Esc mantém (e o cartão fica).
    await posto.click()
    await cartao.getByRole('button', { name: 'Excluir' }).click()
    const confirmacao = page.getByRole('dialog', { name: 'Excluir local?' })
    await expect(confirmacao).toContainText('“Posto da praia” sai do mapa')
    await expect(confirmacao.getByRole('button', { name: 'Manter' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirmacao).toBeHidden()
    await expect(cartao).toBeVisible()
    expect(exclusao).toEqual([])

    // Confirmado: o pino e o cartão somem, o aviso fica no alto do mapa e o foco vai para o
    // mapa. O aviso fecha no X.
    await cartao.getByRole('button', { name: 'Excluir' }).click()
    await confirmacao.getByRole('button', { name: 'Excluir' }).click()
    await expect(confirmacao).toBeHidden()
    await expect(posto).toHaveCount(0)
    await expect(cartao).toHaveCount(0)
    const aviso = page.getByRole('main').getByText('“Posto da praia” foi excluído.')
    await expect(aviso).toHaveAttribute('role', 'status')
    await expect(page.locator('.pino-local')).toHaveCount(1)
    await expect(page.locator('.leaflet-container')).toBeFocused()
    await page.getByRole('button', { name: 'Fechar o aviso' }).click()
    await expect(aviso).toHaveCount(0)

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

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await page.getByRole('article').getByRole('button', { name: 'Excluir' }).click()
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

    // Sem pino, o cartão fica no canto do mapa (fora do popup do Leaflet).
    await expect(formulario).toBeHidden()
    const cartao = page.getByRole('article', { name: 'Rádio pirata' })
    await expect(cartao).toContainText('Este local ainda não tem posição no mapa.')
    await expect(cartao).toBeFocused()
    await expect(page.locator('.leaflet-popup')).toHaveCount(0)
    await expect(page.locator('.pino-local')).toHaveCount(1) // só o Posto
    expect(criados[0]).toMatchObject({ nome: 'Rádio pirata', x: null, y: null })

    // Fechar: abre a lista dos sem posição na barra (#81), com o foco no local.
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    const secao = painel.getByRole('region', { name: 'Sem posição no mapa (1)' })
    const item = secao.getByRole('button', { name: /Rádio pirata/ })
    await expect(item).toBeFocused()
    await expect(page.locator('.pino-local')).toHaveCount(1)

    // Pelo item, o cartão abre; "Posicionar no mapa" → tocar → vira pino, com o cartão em cima.
    await item.click()
    await cartao.getByRole('button', { name: 'Posicionar no mapa' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Toque no mapa onde fica “Rádio pirata”.' }),
    ).toBeVisible()
    await tocarNoMeioDoMapa(page)

    await expect(cartao.getByRole('status')).toHaveText('Local posicionado no mapa.')
    await expect(page.locator('.pino-local[title="Rádio pirata"]')).toBeVisible()
    await expect(page.locator('.leaflet-popup').getByRole('article')).toHaveAccessibleName(
      'Rádio pirata',
    )
    await expect(cartao.getByRole('button', { name: 'Mudar posição' })).toBeVisible()
    await expect(cartao).not.toContainText('ainda não tem posição')
    expect(alterados).toHaveLength(1)
    expect(Object.keys(alterados[0]?.corpo ?? {}).sort()).toEqual(['x', 'y'])

    await cartao.getByRole('button', { name: 'Fechar' }).click()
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

  test('E2E-10: "Encontrado" no cartão salva na hora e o pino esmaece; desmarcar volta', async ({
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
    const caixa = page.getByRole('article').getByRole('checkbox', { name: 'Encontrado' })
    await expect(caixa).not.toBeChecked()
    await expect(desenho).toHaveCSS('opacity', '1')

    // Marcar: a caixa e o pino mudam na hora (o pino segue aberto).
    await caixa.check()
    await expect(desenho).toHaveCSS('opacity', '0.5')
    await expect(page.getByRole('button', { name: 'Posto da praia (já peguei)' })).toBeVisible()
    // É da conta de quem entrou (#80): vai para `encontrados`, o local não muda.
    await expect.poll(() => pedidos).toEqual(['encontrado existente-1'])

    // A barra, ao lado, já conta o que acabou de ser encontrado.
    await expect(progresso).toHaveAccessibleName('Encontrei 1 de 1 local (100 %).')

    // Desmarcar volta ao normal.
    await caixa.uncheck()
    await expect(desenho).toHaveCSS('opacity', '1')
    await expect
      .poll(() => pedidos)
      .toEqual(['encontrado existente-1', 'não encontrado existente-1'])
    expect(alterados).toEqual([])
  })

  test('"Encontrado" sem internet: volta como estava e o cartão avisa', async ({ page }) => {
    await bancoFalso(page, { falharAoAlterar: true })
    await page.goto('/')
    const cartao = page.getByRole('article')
    const desenho = page.locator('.pino-local__solto')

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const caixa = cartao.getByRole('checkbox', { name: 'Encontrado' })
    await caixa.click()

    // Otimista: marca na hora; quando o banco falha, desmarca e avisa.
    await expect(desenho).toHaveCSS('opacity', '0.5')
    await expect(cartao.getByRole('alert')).toHaveText(
      'Não deu para salvar agora. Confira a internet e tente de novo.',
    )
    await expect(caixa).not.toBeChecked()
    await expect(desenho).toHaveCSS('opacity', '1')
  })
})
