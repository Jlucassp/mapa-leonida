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

test('E2E-16: os 12 tipos no formulário; Coleções e Atividades com os grupos do jogo (#70, #75)', async ({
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
    'Veículos de destaque',
    'Ache carros para o Wyman',
    'Animais',
    'Coleções',
    'Atividades',
    'Missões',
    'Eventos aleatórios',
    'Cofres',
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

test('E2E-16: o pino das Cartas Colecionáveis tem as cartas, no mapa e na live (#72)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', {
    nome: 'Banca de cartas',
    categoria_id: 'colecionavel',
    classe_id: 'cartas-vc-narcos',
    x: 0.55,
    y: 0.6,
  })
  await conta.inserir('locais', {
    nome: 'Baú do Kenton',
    categoria_id: 'colecionavel',
    classe_id: 'nuestra-senora-del-ocio',
    x: 0.5,
    y: 0.55,
  })
  await entrarComo(conta)
  await page.goto('/')

  // As cartas: o pino é o próprio desenho (amarelo com contorno preto), sem o círculo do tipo.
  const banca = page.locator('.pino-local[title="Banca de cartas"]')
  const cartas = banca.locator('.pino-local__solto svg rect')
  await expect(cartas).toHaveCount(2)
  await expect(cartas.nth(1)).toHaveCSS('fill', 'rgb(255, 212, 100)')
  await expect(cartas.nth(1)).toHaveCSS('stroke', 'rgb(0, 0, 0)')
  await expect(banca.locator('.pino-local__circulo')).toHaveCount(0)
  await expect(banca.locator('.pino-local__solto')).toHaveCSS('width', '34px')
  // Classe sem ícone próprio: a estrela de Coleções.
  const bau = page.locator('.pino-local[title="Baú do Kenton"] svg')
  await expect(bau.locator('path')).toHaveCount(1)
  await expect(bau.locator('rect')).toHaveCount(0)

  // Na live: o pino do mapinha é o mesmo do app.
  const painel = page.getByRole('complementary', { name: 'Locais' })
  const secao = painel.getByRole('region', { name: 'Na live (OBS)' })
  await secao.getByRole('button', { name: 'Criar link para o OBS' }).click()
  const link = await secao.getByLabel('Link para o OBS').inputValue()
  await painel
    .getByRole('listitem')
    .getByRole('button', { name: /^Banca de cartas / })
    .click()
  await painel.getByRole('button', { name: 'Mostrar na live' }).click()
  await expect(painel.getByRole('status')).toContainText('Na live')
  await page.goto(link)
  await expect(page.getByRole('article').getByRole('heading', { level: 1 })).toHaveText(
    'Banca de cartas',
  )
  await expect(page.locator('.pino-local .pino-local__solto svg rect')).toHaveCount(2)
})

test('E2E-16: carro do Wyman com a classe, pino lilás; Meditações com ícone próprio (#75)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', {
    nome: 'Pedra da meditação',
    categoria_id: 'colecionavel',
    classe_id: 'meditacao',
    x: 0.45,
    y: 0.55,
  })
  await entrarComo(conta)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })

  // O tipo novo, com os 5 carros como classes, sem grupos.
  await page.getByRole('button', { name: '+ Novo local' }).click()
  await tocarNoMeioDoMapa(page)
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await formulario.getByLabel('Tipo').selectOption({ label: 'Ache carros para o Wyman' })
  const classe = formulario.getByLabel('Classe')
  await expect(classe.locator('optgroup')).toHaveCount(0)
  await expect(classe.locator('option:not([value=""])')).toHaveText([
    'Transgressor (1967)',
    'Riata (1970)',
    'Mamba GT (1964)',
    'Reynolds Kit Car',
    'Deviant (1972)',
  ])
  await classe.selectOption({ label: 'Riata (1970)' })
  await formulario.getByLabel('Nome do local').fill('Riata no deserto')
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const detalhe = painel.getByRole('article', { name: 'Riata no deserto' })
  await expect(detalhe.getByRole('list', { name: 'Sobre o local' })).toContainText(
    'Ache carros para o WymanRiata (1970)',
  )
  await expect
    .poll(async () =>
      (await conta.ler('locais'))
        .filter((local) => local['categoria_id'] === 'wyman')
        .map((local) => local['classe_id']),
    )
    .toEqual(['riata'])

  // O pino é o carro lilás, solto; o da meditação, o quadrado lilás com a pessoa.
  const lilas = 'rgb(211, 172, 255)'
  const carro = page.locator('.pino-local[title="Riata no deserto"] .pino-local__solto')
  await expect(carro.locator('path').first()).toHaveCSS('fill', lilas)
  const meditacao = page.locator('.pino-local[title="Pedra da meditação"] .pino-local__solto')
  await expect(meditacao.locator('path').first()).toHaveCSS('fill', lilas)

  // Na lista e no detalhe, o mesmo desenho em miniatura, que o navegador consegue desenhar.
  await painel.getByRole('button', { name: '← Voltar' }).click()
  for (const nome of [/^Pedra da meditação/, /^Riata no deserto/]) {
    const icone = painel.getByRole('button', { name: nome }).locator('img')
    await expect(icone).toHaveAttribute('src', /^data:image\/svg\+xml,/)
    await expect
      .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
  }
})

test('E2E-16: as classes novas de Exploração e os ícones das classes no pino e na lista (#77)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', {
    nome: 'Laboratório do pântano',
    categoria_id: 'colecionavel',
    classe_id: 'laboratorio-de-bala-gato',
    x: 0.4,
    y: 0.5,
  })
  await conta.inserir('locais', {
    nome: 'Rampa do viaduto',
    categoria_id: 'atividade',
    classe_id: 'salto-acrobatico',
    x: 0.6,
    y: 0.5,
  })
  await entrarComo(conta)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })

  // As três classes novas, no fim de Exploração.
  await page.getByRole('button', { name: '+ Novo local' }).click()
  await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await formulario.getByLabel('Tipo').selectOption({ label: 'Coleções' })
  const exploracao = formulario.getByLabel('Classe').locator('optgroup[label="Exploração"] option')
  await expect(exploracao).toHaveCount(12)
  expect((await exploracao.allTextContents()).slice(-3)).toEqual([
    'Laboratórios de bala-gato',
    'Caixas de saque amarelas',
    'Contêineres da Scoop',
  ])
  await formulario.getByRole('button', { name: 'Cancelar' }).click()

  // O pino é o desenho da classe, solto: o frasco no quadrado lilás e a rampa branca.
  const laboratorio = page.locator('.pino-local[title="Laboratório do pântano"] .pino-local__solto')
  await expect(laboratorio.locator('path').first()).toHaveCSS('fill', 'rgb(173, 141, 217)')
  const rampa = page.locator('.pino-local[title="Rampa do viaduto"] .pino-local__solto')
  await expect(rampa.locator('path').first()).toHaveCSS('fill', 'rgb(255, 255, 255)')

  // Na lista, o mesmo desenho em miniatura, que o navegador consegue desenhar.
  for (const nome of [/^Laboratório do pântano/, /^Rampa do viaduto/]) {
    const icone = painel.getByRole('button', { name: nome }).locator('img')
    await expect(icone).toHaveAttribute('src', /^data:image\/svg\+xml,/)
    await expect
      .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
  }
})
