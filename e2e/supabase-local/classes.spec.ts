import { tocarNoMeioDoMapa } from '../banco-falso.ts'
import { abrirDoMenu } from '../suporte.ts'
import { expect, test } from './apoio.ts'

// E2E-16 contra o Supabase local (US-18, US-19 e US-21): as categorias e as classes vêm das
// migrações; o local salvo com subclasse grava `classe_id`, e o banco recusa uma classe de
// outra categoria.

test('E2E-16: veículo com subclasse grava no banco; classe de outra categoria é recusada', async ({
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
  await formulario.getByLabel('Categoria').selectOption('veiculo')
  const classe = formulario.getByLabel('Classe', { exact: true })
  // As 6 classes de cima (#79); Carros, Serviço e Distintos têm as 40 subclasses.
  await expect(classe.locator('option')).toHaveText([
    'Sem classe',
    'Carros',
    'Motos e outros',
    'Veículos aquáticos',
    'Aeronaves',
    'Serviço',
    'Distintos',
  ])
  await classe.selectOption({ label: 'Carros' })
  const subclasse = formulario.getByLabel('Subclasse')
  await expect(subclasse.locator('option')).toHaveCount(10)
  await classe.selectOption({ label: 'Aeronaves' })
  await expect(subclasse).toBeHidden()
  await classe.selectOption({ label: 'Distintos' })
  await expect(subclasse.locator('option')).toHaveCount(26)
  await expect(subclasse.locator('option').nth(1)).toHaveText('Ultraluxuosos')
  await subclasse.selectOption({ label: 'Saudosistas' })
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const cartao = page.getByRole('article', { name: 'Ferro-velho' })
  await expect(cartao.getByText('Distintos › Saudosistas')).toBeVisible()
  await expect
    .poll(async () => (await conta.ler('locais')).map((local) => local['classe_id']))
    .toEqual(['saudosista'])

  // Pela API, sem o formulário: a chave estrangeira (categoria, classe) não deixa misturar.
  await expect(
    conta.inserir('locais', {
      nome: 'Pistola saudosista',
      categoria_id: 'arma',
      classe_id: 'saudosista',
    }),
  ).rejects.toThrow(/409|23503/)
})

test('E2E-16: as 11 categorias no formulário; Exploração com classe e subclasse (#79, #93, #97)', async ({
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
  const categoria = formulario.getByLabel('Categoria')
  await expect(categoria.locator('option')).toHaveText([
    'Pessoal',
    'Missões',
    'Roubos',
    'Atividades',
    'Exploração',
    'Coleções',
    'Armas',
    'Veículos de destaque',
    'Estilo',
    'Comidas e Bebidas',
    'Outros',
  ])

  const classe = formulario.getByLabel('Classe', { exact: true })
  await categoria.selectOption({ label: 'Pessoal' })
  await expect(classe.locator('option')).toHaveText(['Sem classe', 'Refúgios', 'Garagens'])
  await categoria.selectOption({ label: 'Missões' })
  await expect(classe.locator('option')).toHaveText([
    'Sem classe',
    'Eventos aleatórios',
    'Easter Eggs',
  ])
  await categoria.selectOption({ label: 'Coleções' })
  await expect(classe.locator('option')).toHaveText([
    'Sem classe',
    'Tesouros do Kenton',
    'Cartas Colecionáveis',
    'Revistas, livros e gibis',
    'Flamingos de cocaína',
    'Playlists notáveis',
    'Revistas de estilo',
    'Relógios de luxo',
    'Caixas de saque amarelas',
    'Contêineres da Scoop',
  ])
  // #97: Estilo e Comidas e Bebidas ganharam classes; Lojas de armas, com Regular e Premium.
  await categoria.selectOption({ label: 'Estilo' })
  await expect(classe.locator('option')).toHaveText([
    'Sem classe',
    'Casual e urbano',
    'Lembrancinhas e moda praia',
    'Brechós',
    'Calçados',
    'Cabelo e estética',
    'Tatuagens',
  ])
  await categoria.selectOption({ label: 'Armas' })
  await classe.selectOption({ label: 'Lojas de armas' })
  await expect(formulario.getByLabel('Subclasse').locator('option')).toHaveText([
    'Sem subclasse',
    'Regular',
    'Premium',
  ])
  await categoria.selectOption({ label: 'Outros' })
  await expect(classe).toBeHidden()
  await categoria.selectOption({ label: 'Exploração' })
  await classe.selectOption({ label: 'Máquinas de fliperama' })
  const subclasse = formulario.getByLabel('Subclasse')
  await expect(subclasse.locator('option')).toHaveText([
    'Sem subclasse',
    'Bang For Your Buck',
    'Street Trash 3: Dezombifier',
    'Tenebrae Lux',
    'Time Jackers: Rewind',
  ])
  await subclasse.selectOption({ label: 'Tenebrae Lux' })
  await formulario.getByLabel('Nome do local').fill('Fliperama do píer')
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const cartao = page.getByRole('article', { name: 'Fliperama do píer' })
  await expect(cartao.getByText('Máquinas de fliperama › Tenebrae Lux')).toBeVisible()
  await expect(cartao).toContainText('Exploração')
  await expect
    .poll(async () =>
      (await conta.ler('locais')).map((local) => [local['categoria_id'], local['classe_id']]),
    )
    .toEqual([['exploracao', 'jogo-tenebrae-lux']])
})

test('E2E-16: o pino das Cartas Colecionáveis tem as cartas, herdadas da mãe, no mapa e na live (#72, #79)', async ({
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

  // As cartas (a subclasse não tem ícone; a mãe, Cartas Colecionáveis, tem): o pino é o próprio desenho (amarelo com contorno preto), sem o círculo do tipo.
  const banca = page.locator('.pino-local[title="Banca de cartas"]')
  const cartas = banca.locator('.pino-local__solto svg rect')
  await expect(cartas).toHaveCount(2)
  await expect(cartas.nth(1)).toHaveCSS('fill', 'rgb(255, 212, 100)')
  await expect(cartas.nth(1)).toHaveCSS('stroke', 'rgb(0, 0, 0)')
  await expect(banca.locator('.pino-local__circulo')).toHaveCount(0)
  await expect(banca.locator('.pino-local__solto')).toHaveCSS('width', '34px')
  // Subclasse sem ícone, nem na mãe: a estrela de Coleções.
  const bau = page.locator('.pino-local[title="Baú do Kenton"] svg')
  await expect(bau.locator('path')).toHaveCount(1)
  await expect(bau.locator('rect')).toHaveCount(0)

  // Na live: o pino do mapinha é o mesmo do app.
  const secao = await abrirDoMenu(page, 'Na live (OBS)')
  await secao.getByRole('button', { name: 'Criar link para o OBS' }).click()
  const link = await secao.getByLabel('Link para o OBS').inputValue()
  await secao.getByRole('button', { name: 'Fechar' }).click()
  await banca.click()
  const cartaoDaBanca = page.getByRole('article', { name: 'Banca de cartas' })
  await cartaoDaBanca.getByRole('button', { name: 'Mostrar na live' }).click()
  await expect(cartaoDaBanca.getByRole('status')).toContainText('Na live')
  await page.goto(link)
  await expect(page.getByRole('article').getByRole('heading', { level: 1 })).toHaveText(
    'Banca de cartas',
  )
  await expect(page.locator('.pino-local .pino-local__solto svg rect')).toHaveCount(2)
})

test('E2E-16: carro do Wyman como subclasse, pino lilás; meditação com ícone próprio (#75, #79)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', {
    nome: 'Pedra da meditação',
    categoria_id: 'exploracao',
    classe_id: 'meditacao',
    x: 0.45,
    y: 0.55,
  })
  await entrarComo(conta)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })

  // Em Exploração, a classe "Ache carros para o Wyman", com os 5 carros como subclasses.
  await page.getByRole('button', { name: '+ Novo local' }).click()
  await tocarNoMeioDoMapa(page)
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await formulario.getByLabel('Categoria').selectOption({ label: 'Exploração' })
  await formulario
    .getByLabel('Classe', { exact: true })
    .selectOption({ label: 'Ache carros para o Wyman' })
  const subclasse = formulario.getByLabel('Subclasse')
  await expect(subclasse.locator('option:not([value=""])')).toHaveText([
    'Transgressor (1967)',
    'Riata (1970)',
    'Mamba GT (1964)',
    'Reynolds Kit Car',
    'Deviant (1972)',
  ])
  await subclasse.selectOption({ label: 'Riata (1970)' })
  await formulario.getByLabel('Nome do local').fill('Riata no deserto')
  await formulario.getByRole('button', { name: 'Salvar' }).click()

  const cartao = page.getByRole('article', { name: 'Riata no deserto' })
  await expect(cartao.getByText('Ache carros para o Wyman › Riata (1970)')).toBeVisible()
  await expect(cartao).toContainText('Exploração')
  await expect
    .poll(async () =>
      (await conta.ler('locais'))
        .filter((local) => local['nome'] === 'Riata no deserto')
        .map((local) => local['classe_id']),
    )
    .toEqual(['riata'])
  expect(
    (await conta.ler('locais')).find((local) => local['nome'] === 'Riata no deserto')?.[
      'categoria_id'
    ],
  ).toBe('exploracao')

  // O pino é o carro lilás, solto; o da meditação, o quadrado lilás com a pessoa.
  const lilas = 'rgb(211, 172, 255)'
  const carro = page.locator('.pino-local[title="Riata no deserto"] .pino-local__solto')
  await expect(carro.locator('path').first()).toHaveCSS('fill', lilas)
  const meditacao = page.locator('.pino-local[title="Pedra da meditação"] .pino-local__solto')
  await expect(meditacao.locator('path').first()).toHaveCSS('fill', lilas)

  // Na lista (os resultados da busca), o mesmo desenho em miniatura, que o navegador consegue
  // desenhar.
  await cartao.getByRole('button', { name: 'Fechar' }).click()
  for (const [busca, nome] of [
    ['meditacao', /^Pedra da meditação/],
    ['riata', /^Riata no deserto/],
  ] as const) {
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill(busca)
    const icone = painel.getByRole('button', { name: nome }).locator('img')
    await expect(icone).toHaveAttribute('src', /^data:image\/svg\+xml,/)
    await expect
      .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
  }
})

test('E2E-16: as classes de Roubos e os ícones das classes no pino e na lista (#77, #79)', async ({
  page,
  novaConta,
  entrarComo,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', {
    nome: 'Laboratório do pântano',
    categoria_id: 'roubo',
    classe_id: 'laboratorio-de-bala-gato',
    x: 0.4,
    y: 0.5,
  })
  await conta.inserir('locais', {
    nome: 'Rampa do viaduto',
    categoria_id: 'exploracao',
    classe_id: 'salto-acrobatico',
    x: 0.6,
    y: 0.5,
  })
  await entrarComo(conta)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })

  // Os alvos de Roubos (#79), com os laboratórios e os cofres que vieram de outras categorias.
  await page.getByRole('button', { name: '+ Novo local' }).click()
  await page.getByRole('button', { name: 'Cadastrar sem posição' }).click()
  const formulario = page.getByRole('dialog', { name: 'Novo local' })
  await formulario.getByLabel('Categoria').selectOption({ label: 'Roubos' })
  await expect(formulario.getByLabel('Classe', { exact: true }).locator('option')).toHaveText([
    'Sem classe',
    'Cofres',
    'Laboratórios de bala-gato',
    'Operações ilegais',
    'Assaltos a banco',
    'Assaltos a bancos grandes',
    'Agências de empréstimo',
    'Roubos rápidos',
    'Caixas eletrônicos rebocáveis',
    'Assaltos',
    'Receptadores', // por último, em "Locais de entrega" (#81)
  ])
  await formulario.getByRole('button', { name: 'Cancelar' }).click()

  // O pino é o desenho da classe, solto: o frasco no quadrado lilás e a rampa branca.
  const laboratorio = page.locator('.pino-local[title="Laboratório do pântano"] .pino-local__solto')
  await expect(laboratorio.locator('path').first()).toHaveCSS('fill', 'rgb(173, 141, 217)')
  const rampa = page.locator('.pino-local[title="Rampa do viaduto"] .pino-local__solto')
  await expect(rampa.locator('path').first()).toHaveCSS('fill', 'rgb(255, 255, 255)')

  // Na lista (os resultados da busca), o mesmo desenho em miniatura, que o navegador consegue
  // desenhar.
  for (const [busca, nome] of [
    ['laboratorio', /^Laboratório do pântano/],
    ['rampa', /^Rampa do viaduto/],
  ] as const) {
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill(busca)
    const icone = painel.getByRole('button', { name: nome }).locator('img')
    await expect(icone).toHaveAttribute('src', /^data:image\/svg\+xml,/)
    await expect
      .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
  }
})
