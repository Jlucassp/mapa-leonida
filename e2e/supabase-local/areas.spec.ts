import { esperarZoom } from '../suporte.ts'
import { expect, test, tocarNoMapa } from './apoio.ts'

// E2E-28 contra o Supabase local (US-25): o admin desenha a região de um local tocando no mapa
// e troca por um círculo; o que fica em `locais.area` (lido com o login da conta), o que volta
// ao recarregar e o que o banco recusa (fora do formato, de quem não é admin).

/** A largura do mundo em pixels do nível 5 (1 px ≈ 1 m, ADR-0004). */
const LARGURA_DO_MUNDO = 18432

test('E2E-28: região e círculo gravam em locais.area; ao recarregar, a área continua lá', async ({
  page,
  novaConta,
  entrarComo,
  supabaseUrl,
  chavePublica,
}) => {
  const admin = await novaConta()
  const [local] = await admin.inserir('locais', {
    nome: 'Pântano dos jacarés',
    categoria_id: 'atividade',
    classe_id: 'esporte-caca',
    x: 0.5,
    y: 0.5,
  })
  const id = String(local?.['id'])
  await entrarComo(admin)
  await page.goto('/')

  // Região: três toques no mapa → "Salvar área".
  await page.locator('.pino-local[title="Pântano dos jacarés"]').click()
  const cartao = page.getByRole('article', { name: 'Pântano dos jacarés' })
  await cartao.getByRole('button', { name: 'Desenhar a área' }).click()
  const faixa = page.getByRole('group', { name: 'Área de “Pântano dos jacarés”' })
  await expect
    .poll(async () => (await page.locator('path.rascunho-da-area').boundingBox())?.width ?? 0)
    .toBeGreaterThan(120)
  await esperarZoom(page)
  await faixa.getByRole('radio', { name: 'Região' }).check()
  await tocarNoMapa(page, -100, 0)
  await tocarNoMapa(page, 100, 0)
  await tocarNoMapa(page, 0, 120)
  await expect(faixa.getByRole('status')).toHaveText(
    '3 pontos marcados. Toque para marcar mais ou salve a área.',
  )
  await faixa.getByRole('button', { name: 'Salvar área' }).click()
  await expect(cartao.getByRole('status')).toHaveText('Área salva.')

  await expect
    .poll(async () => (await admin.ler('locais', 'select=area'))[0]?.['area'])
    .toMatchObject({ tipo: 'regiao' })
  const [{ area: regiao } = {}] = await admin.ler('locais', 'select=area')
  const pontos = (regiao as { pontos: number[][] }).pontos
  expect(pontos).toHaveLength(3)
  for (const [x, y] of pontos) {
    expect(x).toBeGreaterThan(0.4)
    expect(x).toBeLessThan(0.6)
    expect(y).toBeGreaterThan(0.4)
    expect(y).toBeLessThan(0.6)
  }

  // Ao recarregar, a região volta do banco (e quem não entrou também a vê: o mapa é aberto).
  await page.reload()
  await expect(page.locator('path.area-regiao')).toHaveCount(1)
  const semLogin = await fetch(`${supabaseUrl}/rest/v1/locais?select=area`, {
    headers: { apikey: chavePublica },
  })
  expect(await semLogin.json()).toEqual([{ area: regiao }])

  // Trocar por um círculo de 800 m.
  await page.locator('.pino-local[title="Pântano dos jacarés"]').click()
  await cartao.getByRole('button', { name: 'Mudar a área' }).click()
  await faixa.getByRole('radio', { name: 'Círculo' }).check()
  await faixa.getByRole('slider', { name: 'Raio' }).fill('800')
  await faixa.getByRole('button', { name: 'Salvar área' }).click()
  await expect(cartao.getByText('Área: círculo de 800 m em volta do pino.')).toBeVisible()
  await expect
    .poll(async () => (await admin.ler('locais', 'select=area'))[0]?.['area'])
    .toEqual({ tipo: 'circulo', raio: 800 / LARGURA_DO_MUNDO })
  await page.reload()
  await expect(page.locator('path.area-circulo')).toHaveCount(1)

  // O banco recusa a área fora do formato (mesmo do admin) e a de quem não é admin.
  expect(
    await admin.statusDe(`/rest/v1/locais?id=eq.${id}`, {
      method: 'PATCH',
      corpo: { area: { tipo: 'circulo', raio: 5 } },
    }),
  ).toBe(400)
  const usuario = await novaConta('usuario')
  await usuario.statusDe(`/rest/v1/locais?id=eq.${id}`, {
    method: 'PATCH',
    corpo: { area: null },
  })
  expect((await admin.ler('locais', 'select=area'))[0]?.['area']).toEqual({
    tipo: 'circulo',
    raio: 800 / LARGURA_DO_MUNDO,
  })
})
