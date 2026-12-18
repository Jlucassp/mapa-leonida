import type { Page } from '@playwright/test'
import { expect, test } from './apoio.ts'

// E2E-31 contra o Supabase local (US-27, #95): o admin liga dois locais numa sequência pelo
// formulário (a nova é criada pelo nome; a outra entra antes, escrita com outra caixa) → o
// banco guarda a ordem → ao recarregar, a faixa volta → quem não entrou vê a faixa e passa de
// etapa → excluir um local tira ele da sequência, e a sequência vazia some.

const pino = (page: Page, nome: string) => page.locator(`.pino-local[title="${nome}"]`)

/** Abre o local pelo pino → "Editar" → põe numa sequência (na posição, se disser) → "Salvar". */
async function porNaSequencia(page: Page, local: string, nome: string, posicao?: string) {
  await pino(page, local).click()
  await page.getByRole('article', { name: local }).getByRole('button', { name: 'Editar' }).click()
  const formulario = page.getByRole('dialog', { name: 'Editar local' })
  const campo = formulario.getByRole('group', { name: 'Etapas' })
  await campo.getByRole('button', { name: '+ Pôr numa sequência' }).click()
  await campo.getByLabel('Sequência', { exact: true }).fill(nome)
  if (posicao) await campo.getByLabel('Posição', { exact: true }).selectOption({ label: posicao })
  await formulario.getByRole('button', { name: 'Salvar' }).click()
  await expect(formulario).toBeHidden()
}

test('E2E-31: o admin liga dois locais numa sequência → o banco guarda a ordem → todos veem a faixa', async ({
  page,
  browser,
  baseURL,
  novaConta,
  entrarComo,
}) => {
  const admin = await novaConta()
  const [casa, biblioteca] = await admin.inserir('locais', [
    { nome: 'Casa do Jason', categoria_id: 'outro', itens: [], x: 0.45, y: 0.4 },
    { nome: 'Biblioteca', categoria_id: 'outro', itens: [], x: 0.55, y: 0.6 },
  ])
  await entrarComo(admin)
  await page.goto('/')

  // A Biblioteca numa sequência nova: criada ao salvar.
  await porNaSequencia(page, 'Biblioteca', 'Letal por Natureza')
  await expect(
    page.getByRole('article', { name: 'Biblioteca' }).getByRole('list', { name: 'Etapas' }),
  ).toHaveText('Letal por Natureza · 1 de 1')

  // A Casa antes dela, com o nome em minúsculas: é a mesma sequência.
  await page.reload()
  await porNaSequencia(
    page,
    'Casa do Jason',
    'letal por natureza',
    'Etapa 1, antes de “Biblioteca”',
  )
  await expect(
    page.getByRole('article', { name: 'Casa do Jason' }).getByRole('list', { name: 'Etapas' }),
  ).toHaveText('Letal por Natureza · 1 de 2')

  // No banco: uma sequência só, com a Casa e depois a Biblioteca.
  expect(await admin.ler('sequencias', 'select=nome')).toEqual([{ nome: 'Letal por Natureza' }])
  expect(await admin.ler('etapas', 'select=local_id,ordem&order=ordem')).toEqual([
    { local_id: casa?.['id'], ordem: 0 },
    { local_id: biblioteca?.['id'], ordem: 1 },
  ])

  // Quem não entrou (o mapa é aberto) vê a faixa e passa de etapa.
  const contexto = await browser.newContext({ baseURL, permissions: ['local-network-access'] })
  try {
    const visitante = await contexto.newPage()
    await visitante.goto('/')
    await pino(visitante, 'Casa do Jason').click()
    const cartaoDaCasa = visitante.getByRole('article', { name: 'Casa do Jason' })
    await expect(cartaoDaCasa.getByRole('list', { name: 'Etapas' })).toHaveText(
      'Letal por Natureza · 1 de 2',
    )
    await cartaoDaCasa
      .getByRole('button', { name: 'Próxima etapa de “Letal por Natureza”: Biblioteca' })
      .click()
    await expect(
      visitante.getByRole('article', { name: 'Biblioteca' }).getByRole('list', { name: 'Etapas' }),
    ).toHaveText('Letal por Natureza · 2 de 2')
  } finally {
    await contexto.close()
  }

  // Excluir a Biblioteca: a Casa fica sozinha na sequência. Excluir a Casa: a sequência some.
  await page.reload()
  for (const nome of ['Biblioteca', 'Casa do Jason']) {
    await pino(page, nome).click()
    await page.getByRole('article', { name: nome }).getByRole('button', { name: 'Excluir' }).click()
    await page
      .getByRole('dialog', { name: 'Excluir local?' })
      .getByRole('button', { name: 'Excluir' })
      .click()
    await expect(pino(page, nome)).toHaveCount(0)
    if (nome === 'Biblioteca') {
      expect(await admin.ler('etapas', 'select=local_id,ordem')).toEqual([
        { local_id: casa?.['id'], ordem: 0 },
      ])
    }
  }
  expect(await admin.ler('sequencias', 'select=nome')).toEqual([])
})
