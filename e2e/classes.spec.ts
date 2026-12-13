import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-16 (US-18): veículo novo com classe → a classe aparece no detalhe e na lista, a busca
// acha pela classe e pelo grupo; trocar o tipo tira a classe. Banco falso (e2e/banco-falso.ts).

test.describe('classes (US-18)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-16: veículo com classe → etiqueta, lista e busca; trocar o tipo tira a classe', async ({
    page,
  }) => {
    const { criados, alterados } = await bancoFalso(page, {
      locais: [{ ...POSTO, classe_id: 'retro' }, MIRANTE],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await expect(painel).toContainText('2 locais no mapa')

    // Novo local: o campo "Classe" só aparece quando o tipo tem classes.
    await page.getByRole('button', { name: '+ Novo local' }).click()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Garagem do Jason')
    await expect(formulario.getByLabel('Classe')).toBeHidden()
    await formulario.getByLabel('Tipo').selectOption('veiculo')
    const classe = formulario.getByLabel('Classe')
    await expect(classe).toHaveValue('')
    await expect(classe.locator('optgroup')).toHaveCount(3)
    await classe.selectOption({ label: 'Coupés' })
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario).toBeHidden()
    const detalhe = painel.getByRole('article', { name: 'Garagem do Jason' })
    await expect(detalhe.getByRole('list', { name: 'Sobre o local' })).toContainText(
      'Carros › Coupés',
    )
    expect(criados).toEqual([
      expect.objectContaining({ categoria_id: 'veiculo', classe_id: 'coupe' }),
    ])

    // Na lista, o nome da classe; a busca acha pela classe (sem acento) e pelo grupo.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toContainText('Coupés')
    const busca = painel.getByRole('searchbox', { name: 'Buscar' })
    await busca.fill('coupe')
    await expect(painel.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText(
      '1 local encontrado.',
    )
    await busca.fill('carros')
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toBeVisible()
    await expect(painel.getByRole('button', { name: /Posto da praia/ })).toBeHidden()
    await busca.fill('distintos')
    await expect(painel.getByRole('button', { name: /Posto da praia/ })).toContainText('Retrôs')
    await expect(painel.getByRole('button', { name: /Garagem do Jason/ })).toBeHidden()
    await busca.fill('')

    // Editar: abre com a classe; trocar o tipo tira a classe (o banco recusaria a mistura).
    await painel.getByRole('button', { name: /Posto da praia/ }).click()
    const posto = painel.getByRole('article', { name: 'Posto da praia' })
    await expect(posto.getByRole('list', { name: 'Sobre o local' })).toContainText(
      'Distintos › Retrôs',
    )
    await posto.getByRole('button', { name: 'Editar' }).click()
    const edicao = page.getByRole('dialog', { name: 'Editar local' })
    await expect(edicao.getByLabel('Classe')).toHaveValue('retro')
    await edicao.getByLabel('Tipo').selectOption('outro')
    await expect(edicao.getByLabel('Classe')).toBeHidden()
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
})
