import { expect, test } from './apoio.ts'

// E2E-25 contra o Supabase local (US-23): a barra lateral com as categorias e as classes do
// banco de verdade, incluindo as seções de Roubos (migração da #81), e o filtro por classe
// tirando os pinos do mapa. Sem login: o mapa é aberto (ADR-0009).

test('E2E-25: as categorias do banco na coluna; Roubos com "Alvos" e "Locais de entrega"; esconder uma classe tira o pino', async ({
  page,
  novaConta,
}) => {
  const conta = await novaConta()
  await conta.inserir('locais', [
    {
      nome: 'Banco do centro',
      categoria_id: 'roubo',
      classe_id: 'assalto-a-banco',
      x: 0.45,
      y: 0.5,
    },
    {
      nome: 'Oficina do Randy',
      categoria_id: 'roubo',
      classe_id: 'receptador-randy',
      x: 0.5,
      y: 0.55,
    },
    { nome: 'Mirante', categoria_id: 'outro', classe_id: null, x: 0.55, y: 0.45 },
  ])
  await page.goto('/')
  const barra = page.getByRole('complementary', { name: 'Locais' })
  const pinos = page.locator('.pino-local')
  await expect(pinos).toHaveCount(3)

  // A coluna: as 11 categorias, na ordem do banco, cada uma com o nome no rótulo. Pessoal (#93)
  // é a primeira, e por isso a que abre.
  const coluna = barra.getByRole('navigation', { name: 'Categorias' })
  const icones = coluna.getByRole('button')
  await expect(icones).toHaveCount(11)
  expect(
    await icones.evaluateAll((botoes) => botoes.map((b) => b.getAttribute('aria-label'))),
  ).toEqual([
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
  for (const icone of await icones.all()) {
    const caixa = await icone.boundingBox()
    expect(caixa?.width).toBeGreaterThanOrEqual(44)
    expect(caixa?.height).toBeGreaterThanOrEqual(44)
  }
  await expect(barra.getByRole('button', { name: 'Refúgios', exact: true })).toBeVisible()
  await expect(barra.getByRole('button', { name: 'Garagens', exact: true })).toBeVisible()

  // Roubos: as classes sem título primeiro; depois as seções, em maiúsculas.
  await coluna.getByRole('button', { name: 'Roubos' }).click()
  const titulos = barra.getByRole('heading', { level: 3 })
  await expect(titulos).toHaveText(['Alvos', 'Locais de entrega'])
  await expect(titulos.first()).toHaveCSS('text-transform', 'uppercase')
  await expect(barra.getByRole('button', { name: 'Assaltos a banco', exact: true })).toBeVisible()

  // Receptadores › Randy, Moses e Pay 'n' Sprays.
  await barra.getByRole('button', { name: 'Ver as subclasses de Receptadores' }).click()
  await expect(barra.getByRole('heading', { level: 2, name: 'Receptadores' })).toBeFocused()
  await expect(barra.locator('li button[aria-pressed]')).toHaveText([
    'Randy',
    'Moses',
    "Pay 'n' Sprays",
  ])

  // Esconder o Randy tira a oficina do mapa; a mãe fica "em parte".
  await barra.getByRole('button', { name: 'Randy', exact: true }).click()
  await expect(pinos).toHaveCount(2)
  await expect(page.locator('.pino-local[title="Oficina do Randy"]')).toHaveCount(0)
  await barra.getByRole('button', { name: 'Voltar para Roubos' }).click()
  await expect(barra.getByRole('button', { name: 'Receptadores', exact: true })).toHaveAttribute(
    'aria-pressed',
    'mixed',
  )

  // Com algo escondido, "Mostrar todos" volta tudo; "Esconder todos" esconde Roubos inteira: só o
  // Mirante fica, e a barrinha de Roubos some (a de Outros fica).
  const barrinha = (nome: string) =>
    coluna.locator('li', { has: page.getByRole('button', { name: nome }) }).locator('rect')
  await barra.getByRole('button', { name: 'Mostrar todos' }).click()
  await expect(pinos).toHaveCount(3)
  await barra.getByRole('button', { name: 'Esconder todos' }).click()
  await expect(pinos).toHaveCount(1)
  await expect(barrinha('Roubos')).toHaveCount(0)
  await expect(barrinha('Outros')).toHaveCount(1)
  await barra.getByRole('button', { name: 'Mostrar todos' }).click()
  await expect(pinos).toHaveCount(3)
})
