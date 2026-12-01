import { expect, test, type Page } from '@playwright/test'
import { SUPABASE_FALSO, salvarSessao } from './suporte.ts'

// E2E-02 (US-04): logado → + Novo local → tocar no mapa → preencher → salvar → o pino
// aparece e o detalhe abre. E2E-08 (US-05): tocar no pino abre o detalhe. E2E-04 (US-06 e
// US-07): editar, mudar a posição e excluir. E2E-09 (US-08): local sem posição. E2E-10
// (US-10): "Já peguei" no detalhe.
// O banco e o Storage são o Supabase falso.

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

type Linha = Record<string, unknown>

/**
 * Banco falso: categorias, a lista de locais, criar (POST), alterar (PATCH), excluir
 * (DELETE) e, no Storage, listar e apagar os arquivos dos prints. Devolve o que o app mandou
 * criar e alterar, e a ordem dos pedidos de exclusão.
 */
async function bancoFalso(
  page: Page,
  {
    falharAoCriar = false,
    falharAoAlterar = false,
    falharAoApagarArquivos = false,
    locais = [POSTO] as Linha[],
    arquivosDosPrints = [] as string[],
  } = {},
) {
  const criados: Linha[] = []
  const alterados: { id: string | undefined; corpo: Linha }[] = []
  const exclusao: string[] = []
  await page.route(`${SUPABASE_FALSO}/storage/v1/object/**`, async (rota) => {
    const pedido = rota.request()
    const corpo = pedido.postDataJSON() as { prefix?: string; prefixes?: string[] }
    if (pedido.url().endsWith('/object/list/prints')) {
      exclusao.push(`listar ${corpo.prefix}`)
      return rota.fulfill({
        json: arquivosDosPrints.map((nome) => ({ name: nome, id: `id-${nome}`, metadata: {} })),
      })
    }
    if (pedido.method() === 'DELETE' && pedido.url().endsWith('/object/prints')) {
      if (falharAoApagarArquivos) return rota.abort('internetdisconnected')
      exclusao.push(`apagar ${corpo.prefixes?.join(', ')}`)
      return rota.fulfill({ json: (corpo.prefixes ?? []).map((nome) => ({ name: nome })) })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })
  await page.route(`${SUPABASE_FALSO}/rest/v1/categorias**`, (rota) =>
    rota.fulfill({ json: CATEGORIAS }),
  )
  await page.route(`${SUPABASE_FALSO}/rest/v1/locais**`, async (rota) => {
    const metodo = rota.request().method()
    if (metodo === 'GET') return rota.fulfill({ json: locais })
    if (metodo === 'PATCH') {
      if (falharAoAlterar) {
        await new Promise((pronto) => setTimeout(pronto, 400)) // dá tempo de ver o otimista
        return rota.abort('internetdisconnected')
      }
      // update().eq('id', …) vira ?id=eq.<id>
      const id = new URL(rota.request().url()).searchParams.get('id')?.replace(/^eq\./, '')
      const corpo = rota.request().postDataJSON() as Linha
      alterados.push({ id, corpo })
      const atual = locais.find((local) => local['id'] === id)
      return rota.fulfill({ json: { ...atual, ...corpo, atualizado_em: '2026-12-01T13:00:00Z' } })
    }
    if (metodo === 'DELETE') {
      const id = new URL(rota.request().url()).searchParams.get('id')?.replace(/^eq\./, '')
      exclusao.push(`excluir ${id}`)
      return rota.fulfill({ status: 204 })
    }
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
  return { criados, alterados, exclusao }
}

async function tocarNoMeioDoMapa(page: Page) {
  const caixa = await page.getByRole('region', { name: 'Mapa' }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
}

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
    // O anel fica no elemento do pino (44 px), não no círculo: o esmaecido não o apaga.
    await expect(posto).toHaveCSS('box-shadow', /rgb\(255, 90, 78\) 0px 0px 0px 5px inset/)
    const zIndice = async (pino: typeof posto) =>
      Number(await pino.evaluate((elemento) => elemento.style.zIndex))
    expect(await zIndice(posto)).toBeGreaterThan(await zIndice(mirante))

    // Outro pino troca o detalhe; aberto, o coletado continua esmaecido, com o anel inteiro.
    await mirante.click()
    const detalheDoMirante = painel.getByRole('article', { name: 'Mirante' })
    await expect(detalheDoMirante.getByRole('checkbox', { name: 'Já peguei' })).toBeChecked()
    await expect(detalheDoMirante).toContainText('Pacote escondido')
    await expect(posto).not.toHaveAttribute('aria-current')
    await expect(circulo(mirante)).toHaveCSS('opacity', '0.5')
    await expect(mirante).toHaveCSS('box-shadow', /rgb\(255, 90, 78\) 0px 0px 0px 5px inset/)
    await expect(mirante).toHaveCSS('opacity', '1')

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

  test('E2E-04: Editar abre preenchido; salvar muda o detalhe e o pino', async ({ page }) => {
    const { alterados } = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await painel.getByRole('button', { name: 'Editar' }).click()

    // O formulário abre preenchido (US-06), com o foco no nome.
    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Posto da praia')
    await expect(formulario.getByLabel('Nome do local')).toBeFocused()
    await expect(formulario.getByLabel('Tipo')).toHaveValue('veiculo')
    await expect(formulario.getByLabel('Região')).toHaveValue('Vice City')
    await expect(formulario.getByLabel('Situação')).toHaveValue('confirmado')

    await formulario.getByLabel('Nome do local').fill('Posto 24 horas')
    await formulario.getByLabel('O que tem aqui (um item por linha)').fill('Moto\nGasolina')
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
          regiao: 'Vice City',
          itens: ['Moto', 'Gasolina'],
          detalhes: null,
          pauta: null,
          status: 'confirmado',
          coletado: true,
        },
      },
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
    const mapa = await page.getByRole('region', { name: 'Mapa' }).boundingBox()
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
    await expect(painel.getByRole('status')).toHaveText('“Posto da praia” foi excluído.')
    await expect(painel).toContainText('1 local no mapa.')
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

    // Voltar: o local aparece na seção "Sem posição no mapa", que recebe o foco.
    await detalhe.getByRole('button', { name: '← Voltar' }).click()
    const secao = painel.getByRole('region', { name: 'Sem posição no mapa (1)' })
    const item = secao.getByRole('button', { name: /Rádio pirata/ })
    await expect(item).toBeFocused()
    await expect(painel).toContainText('1 local no mapa.')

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
    await expect(painel).toContainText('2 locais no mapa.')
  })

  test('E2E-09: só pelo teclado, + Novo local → Tab → "Cadastrar sem posição"', async ({
    page,
  }) => {
    await bancoFalso(page)
    await page.goto('/')

    const novoLocal = page.getByRole('button', { name: '+ Novo local' })
    await novoLocal.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab') // "Sair"
    await page.keyboard.press('Tab') // a faixa vem logo depois da barra superior
    await expect(page.getByRole('button', { name: 'Cadastrar sem posição' })).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(
      page.getByRole('dialog', { name: 'Novo local' }).getByLabel('Nome do local'),
    ).toBeFocused()
  })

  test('E2E-10: "Já peguei" no detalhe salva na hora e o pino esmaece; desmarcar volta', async ({
    page,
  }) => {
    const { alterados } = await bancoFalso(page)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const circulo = page.locator('.pino-local__circulo')

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const caixa = painel.getByRole('checkbox', { name: 'Já peguei' })
    await expect(caixa).not.toBeChecked()
    await expect(circulo).toHaveCSS('opacity', '1')

    // Marcar: a caixa e o pino mudam na hora (o pino segue aberto, com o anel).
    await caixa.check()
    await expect(circulo).toHaveCSS('opacity', '0.5')
    await expect(page.getByRole('button', { name: 'Posto da praia (já peguei)' })).toBeVisible()
    await expect.poll(() => alterados.length).toBe(1)
    expect(alterados[0]).toEqual({ id: 'existente-1', corpo: { coletado: true } })

    // Desmarcar volta ao normal.
    await caixa.uncheck()
    await expect(circulo).toHaveCSS('opacity', '1')
    await expect.poll(() => alterados.length).toBe(2)
    expect(alterados[1]).toEqual({ id: 'existente-1', corpo: { coletado: false } })
  })

  test('"Já peguei" sem internet: volta como estava e o detalhe avisa', async ({ page }) => {
    await bancoFalso(page, { falharAoAlterar: true })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const circulo = page.locator('.pino-local__circulo')

    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const caixa = painel.getByRole('checkbox', { name: 'Já peguei' })
    await caixa.click()

    // Otimista: marca na hora; quando o banco falha, desmarca e avisa.
    await expect(circulo).toHaveCSS('opacity', '0.5')
    await expect(painel.getByRole('alert')).toHaveText(
      'Não deu para salvar agora. Confira a internet e tente de novo.',
    )
    await expect(caixa).not.toBeChecked()
    await expect(circulo).toHaveCSS('opacity', '1')
  })
})
