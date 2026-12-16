import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-16 (US-18, US-21): veículo novo com classe e subclasse → aparecem no detalhe e na lista,
// a busca acha pela subclasse e pela classe-mãe; trocar a categoria tira as duas. Banco falso
// (e2e/banco-falso.ts).

test.describe('classes (US-18, US-21)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-16: veículo com subclasse → etiqueta, lista e busca; trocar a categoria tira a classe', async ({
    page,
  }) => {
    const { criados, alterados } = await bancoFalso(page, {
      locais: [{ ...POSTO, classe_id: 'retro' }, MIRANTE],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await expect(page.locator('.pino-local')).toHaveCount(2)

    // Novo local: o campo "Classe" só aparece quando a categoria tem classes; o "Subclasse",
    // quando a classe tem subclasses.
    await page.getByRole('button', { name: '+ Novo local' }).click()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Garagem do Jason')
    await expect(formulario.getByLabel('Classe', { exact: true })).toBeHidden()
    await formulario.getByLabel('Categoria').selectOption('veiculo')
    const classe = formulario.getByLabel('Classe', { exact: true })
    await expect(classe).toHaveValue('')
    await expect(classe.locator('option')).toHaveText([
      'Sem classe',
      'Carros',
      'Aeronaves',
      'Serviço',
      'Distintos',
    ])
    const subclasse = formulario.getByLabel('Subclasse')
    await expect(subclasse).toBeHidden()
    await classe.selectOption({ label: 'Carros' })
    await expect(subclasse.locator('option')).toHaveText(['Sem subclasse', 'Coupés', 'Sedans'])
    await subclasse.selectOption({ label: 'Coupés' })
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario).toBeHidden()
    const detalhe = painel.getByRole('article', { name: 'Garagem do Jason' })
    await expect(detalhe.getByRole('list', { name: 'Sobre o local' })).toContainText(
      'Carros › Coupés',
    )
    expect(criados).toEqual([
      expect.objectContaining({ categoria_id: 'veiculo', classe_id: 'coupe' }),
    ])

    // A busca acha pela classe (sem acento) e pela mãe; o resultado mostra o nome da classe.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    const busca = painel.getByRole('searchbox', { name: 'Buscar' })
    await busca.fill('coupe')
    await expect(painel.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText(
      '1 local encontrado.',
    )
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toContainText('Coupés')
    await busca.fill('carros')
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toBeVisible()
    await expect(painel.getByRole('button', { name: /Posto da praia/ })).toBeHidden()
    await busca.fill('distintos')
    await expect(painel.getByRole('button', { name: /Posto da praia/ })).toContainText('Retrôs')
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toBeHidden()
    await busca.fill('')

    // Pela barra lateral (#81): Veículos › Distintos › Retrôs → o Posto.
    await painel
      .getByRole('navigation', { name: 'Categorias' })
      .getByRole('button', { name: 'Veículos de destaque' })
      .click()
    await painel.getByRole('button', { name: 'Ver as subclasses de Distintos' }).click()
    await expect(painel.getByRole('heading', { level: 2, name: 'Distintos' })).toBeFocused()
    await painel.getByRole('button', { name: 'Ver os locais de Retrôs' }).click()
    await expect(painel.getByRole('heading', { level: 2, name: 'Retrôs' })).toBeFocused()

    // Editar: abre com a classe e a subclasse; trocar a categoria tira as duas (o banco
    // recusaria a mistura).
    await painel.getByRole('button', { name: /Posto da praia/ }).click()
    const posto = painel.getByRole('article', { name: 'Posto da praia' })
    await expect(posto.getByRole('list', { name: 'Sobre o local' })).toContainText(
      'Distintos › Retrôs',
    )
    await posto.getByRole('button', { name: 'Editar' }).click()
    const edicao = page.getByRole('dialog', { name: 'Editar local' })
    await expect(edicao.getByLabel('Classe', { exact: true })).toHaveValue('distintos')
    await expect(edicao.getByLabel('Subclasse')).toHaveValue('retro')
    await edicao.getByLabel('Categoria').selectOption('outro')
    await expect(edicao.getByLabel('Classe', { exact: true })).toBeHidden()
    await expect(edicao.getByLabel('Subclasse')).toBeHidden()
    await edicao.getByRole('button', { name: 'Salvar' }).click()

    await expect(edicao).toBeHidden()
    await expect(posto.getByRole('list', { name: 'Sobre o local' })).toContainText('Outros')
    await expect(posto.getByRole('list', { name: 'Sobre o local' })).not.toContainText('Retrôs')
    expect(alterados).toEqual([
      {
        id: 'existente-1',
        corpo: expect.objectContaining({ categoria_id: 'outro', classe_id: null }),
      },
    ])
  })

  for (const largura of [1280, 360]) {
    test(`#79: nome comprido de subclasse não alarga o campo nem faz a janela rolar de lado (${largura} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 860 })
      await bancoFalso(page, { locais: [{ ...POSTO, classe_id: 'retro' }] })
      await page.goto('/')
      const painel = page.getByRole('complementary', { name: 'Locais' })
      // Tocar no pino abre o detalhe (e a barra, se estiver escondida, como no celular).
      await page.locator('.pino-local[title="Posto da praia"]').click()
      await painel
        .getByRole('article', { name: 'Posto da praia' })
        .getByRole('button', { name: 'Editar' })
        .click()
      const edicao = page.getByRole('dialog', { name: 'Editar local' })
      const subclasse = edicao.getByLabel('Subclasse')
      await expect(subclasse).toHaveValue('retro')
      // Um dos nomes mais compridos do jogo (Atividades › Corridas).
      await subclasse.evaluate((campo: HTMLSelectElement) => {
        const opcao = document.createElement('option')
        opcao.textContent = 'Percurso de Manobras de Motocross de Areias Poentes'
        opcao.value = 'comprido'
        campo.append(opcao)
        campo.value = 'comprido'
      })

      const larguraDe = async (rotulo: string) =>
        (await edicao.getByLabel(rotulo, { exact: true }).boundingBox())?.width
      expect(await larguraDe('Subclasse')).toBe(await larguraDe('Região'))
      expect(await larguraDe('Classe')).toBe(await larguraDe('Categoria'))
      expect(await edicao.evaluate((janela) => janela.scrollWidth - janela.clientWidth)).toBe(0)
    })
  }
})
