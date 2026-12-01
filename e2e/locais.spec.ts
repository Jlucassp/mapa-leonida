import { expect, test, type Page } from '@playwright/test'
import { SUPABASE_FALSO, salvarSessao } from './suporte.ts'

// E2E-02 (US-04): logado → + Novo local → tocar no mapa → preencher → salvar → o pino
// aparece e o detalhe abre. E2E-08 (US-05): tocar no pino abre o detalhe.
// O banco é o Supabase falso.

const CATEGORIAS = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'crosshair', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'car', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]

const POSTO = {
  id: 'existente-1',
  owner_id: '11111111-1111-1111-1111-111111111111',
  nome: 'Posto da praia',
  categoria_id: 'veiculo',
  regiao: 'Vice City',
  itens: [],
  detalhes: null,
  pauta: null,
  status: 'confirmado',
  coletado: false,
  x: 0.55,
  y: 0.6,
  criado_em: '2026-12-01T10:00:00Z',
  atualizado_em: '2026-12-01T10:00:00Z',
}

const MIRANTE = {
  ...POSTO,
  id: 'existente-2',
  nome: 'Mirante',
  categoria_id: 'outro',
  regiao: 'Norte',
  itens: ['Pacote escondido'],
  coletado: true,
  x: 0.45,
  y: 0.4,
}

/** Banco falso: categorias, a lista de locais e a criação. Devolve os locais criados. */
async function bancoFalso(
  page: Page,
  { falharAoCriar = false, locais = [POSTO] as object[] } = {},
) {
  const criados: Record<string, unknown>[] = []
  await page.route(`${SUPABASE_FALSO}/rest/v1/categorias**`, (rota) =>
    rota.fulfill({ json: CATEGORIAS }),
  )
  await page.route(`${SUPABASE_FALSO}/rest/v1/locais**`, async (rota) => {
    if (rota.request().method() === 'GET') return rota.fulfill({ json: locais })
    if (falharAoCriar) return rota.abort('internetdisconnected')
    const corpo = rota.request().postDataJSON() as Record<string, unknown>
    criados.push(corpo)
    return rota.fulfill({
      status: 201,
      json: {
        id: `novo-${criados.length}`,
        owner_id: POSTO.owner_id,
        criado_em: '2026-12-01T12:00:00Z',
        atualizado_em: '2026-12-01T12:00:00Z',
        ...corpo,
      },
    })
  })
  return criados
}

async function tocarNoMeioDoMapa(page: Page) {
  const caixa = await page.getByRole('region', { name: 'Mapa' }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
}

test.describe('locais (US-04, US-05)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-02: novo local → toca no mapa → preenche → salva → pino e detalhe', async ({
    page,
  }) => {
    const criados = await bancoFalso(page)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    // O local que já existia aparece como pino.
    await expect(page.locator('.leaflet-marker-icon[title="Posto da praia"]')).toBeVisible()
    await expect(painel).toHaveText('1 local no mapa.')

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
    await formulario.getByLabel('Tipo').selectOption('arma')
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
      coletado: false,
    })
    // A posição é normalizada (0 a 1) e fica perto do centro da ilha, onde o mapa abre.
    expect(criado?.['x']).toBeGreaterThan(0.3)
    expect(criado?.['x']).toBeLessThan(0.7)
    expect(criado?.['y']).toBeGreaterThan(0.3)
    expect(criado?.['y']).toBeLessThan(0.7)
    expect(criado).not.toHaveProperty('owner_id') // quem define o dono é o banco (RLS)

    // Voltar fecha o detalhe.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    await expect(painel).toHaveText('2 locais no mapa.')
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

  test('E2E-08: tocar no pino abre o detalhe; selecionado em destaque, coletado esmaecido', async ({
    page,
  }) => {
    await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const posto = page.getByRole('button', { name: 'Posto da praia', exact: true })
    const mirante = page.getByRole('button', { name: 'Mirante (já peguei)' })
    const circulo = (pino: typeof posto) => pino.locator('.pino-local__circulo')

    // Coletado esmaecido; nenhum selecionado.
    await expect(painel).toHaveText('2 locais no mapa.')
    await expect(circulo(mirante)).toHaveCSS('opacity', '0.5')
    await expect(circulo(posto)).toHaveCSS('opacity', '1')
    await expect(posto).not.toHaveAttribute('aria-current')

    // Tocar no pino abre o detalhe; o pino ganha o anel coral e fica por cima.
    await posto.click()
    const detalhe = painel.getByRole('article', { name: 'Posto da praia' })
    await expect(detalhe).toBeVisible()
    await expect(detalhe).toContainText('Veículos')
    await expect(detalhe).toContainText('Vice City')
    await expect(posto).toHaveAttribute('aria-current', 'true')
    await expect(circulo(posto)).toHaveCSS('box-shadow', /rgb\(255, 90, 78\) 0px 0px 0px 5px/)
    const zIndice = async (pino: typeof posto) =>
      Number(await pino.evaluate((elemento) => elemento.style.zIndex))
    expect(await zIndice(posto)).toBeGreaterThan(await zIndice(mirante))

    // Outro pino troca o detalhe; aberto, o coletado aparece inteiro.
    await mirante.click()
    await expect(painel.getByRole('article', { name: 'Mirante' })).toContainText('Já peguei')
    await expect(painel.getByRole('article', { name: 'Mirante' })).toContainText('Pacote escondido')
    await expect(posto).not.toHaveAttribute('aria-current')
    await expect(circulo(mirante)).toHaveCSS('opacity', '1')

    // Voltar fecha o detalhe e devolve o foco ao pino; Enter abre de novo, com o foco no detalhe.
    await painel.getByRole('button', { name: '← Voltar' }).click()
    await expect(painel).toHaveText('2 locais no mapa.')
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
})
