import { tocarNoMeioDoMapa } from '../banco-falso.ts'
import { expect, test } from './apoio.ts'

// E2E-16 contra o Supabase local (US-18 e US-19): as classes vêm das migrações; o local
// salvo com classe grava `classe_id`, e o banco recusa uma classe de outro tipo.

test('E2E-16: veículo com classe grava no banco; classe de outro tipo é recusada', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await entrarComo(conta)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })
  await expect(painel).toContainText('Nenhum local ainda.')

  await page.getByRole('button', { name: '+ Novo local' }).click()
  await tocarNoMeioDoMapa(page)
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await formulario.getByLabel('Nome do local').fill('Ferro-velho')
  await formulario.getByLabel('Tipo').selectOption('veiculo')
  const classe = formulario.getByLabel('Classe')
  // "Sem classe" e as 43 da migração, em Carros, Serviço e Distintos (mais as 3 soltas).
  await expect(classe.locator('option')).toHaveCount(44)
  await expect(classe.locator('optgroup')).toHaveText([
    /Coupés.*Vans/,
    /Caminhões.*Veículos de transporte/,
    /Ultraluxuosos.*Saudosistas/,
  ])
  await classe.selectOption({ label: 'Saudosistas' })
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const detalhe = painel.getByRole('article', { name: 'Ferro-velho' })
  await expect(detalhe.getByRole('list', { name: 'Sobre o local' })).toContainText(
    'Distintos › Saudosistas',
  )
  await expect
    .poll(async () => (await conta.ler('locais')).map((local) => local['classe_id']))
    .toEqual(['saudosista'])

  // Pela API, sem o formulário: a chave estrangeira (tipo, classe) não deixa misturar.
  await expect(
    conta.inserir('locais', {
      nome: 'Pistola saudosista',
      categoria_id: 'arma',
      classe_id: 'saudosista',
    }),
  ).rejects.toThrow(/409|23503/)
})

test('E2E-16: os 10 tipos no formulário; Coleções e Atividades com os grupos do jogo (#70)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await entrarComo(conta)
  await page.goto('/')

  await page.getByRole('button', { name: '+ Novo local' }).click()
  await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await expect(formulario.getByLabel('Tipo').locator('option')).toHaveText([
    'Armas',
    'Veículos',
    'Animais',
    'Coleções',
    'Atividades',
    'Missões',
    'Dinheiro',
    'Lojas e serviços',
    'Segredos',
    'Outros',
  ])

  const tipo = formulario.getByLabel('Tipo')
  const classe = formulario.getByLabel('Classe')
  await tipo.selectOption({ label: 'Coleções' })
  expect(
    await classe
      .locator('optgroup')
      .evaluateAll((grupos) => grupos.map((g) => g.getAttribute('label'))),
  ).toEqual([
    'Tesouros do Kenton',
    'Cartas Colecionáveis',
    'Locais de Waink',
    'Arte de Rua do Ahol',
    'Exploração',
  ])
  await tipo.selectOption({ label: 'Missões' })
  await expect(classe).toBeHidden()
  await tipo.selectOption({ label: 'Atividades' })
  await classe.selectOption({ label: 'Tenebrae Lux' })
  await formulario.getByLabel('Nome do local').fill('Fliperama do píer')
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const detalhe = page.getByRole('article', { name: 'Fliperama do píer' })
  await expect(detalhe.getByRole('list', { name: 'Sobre o local' })).toContainText(
    'AtividadesJogos › Tenebrae Lux',
  )
  await expect
    .poll(async () =>
      (await conta.ler('locais')).map((local) => [local['categoria_id'], local['classe_id']]),
    )
    .toEqual([['atividade', 'jogo-tenebrae-lux']])
})
