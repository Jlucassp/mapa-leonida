import type { Page } from '@playwright/test'
import { expect, test } from './apoio.ts'

// E2E-32 contra o Supabase local (US-28, #97): o admin põe características pelo formulário
// (um texto e etiquetas, uma com o ícone de Lojas de armas › Premium) → o banco guarda a lista
// → quem não entrou vê as linhas no cartão → o banco recusa uma lista fora do formato.

const pino = (page: Page, nome: string) => page.locator(`.pino-local[title="${nome}"]`)

test('E2E-32: características pelo formulário → o banco guarda → quem não entrou vê', async ({
  page,
  browser,
  baseURL,
  novaConta,
  entrarComo,
}) => {
  const admin = await novaConta()
  await admin.inserir('locais', [
    { nome: 'Ammu-Nation do centro', categoria_id: 'arma', itens: [], x: 0.5, y: 0.5 },
  ])
  await entrarComo(admin)
  await page.goto('/')

  await pino(page, 'Ammu-Nation do centro').click()
  await page
    .getByRole('article', { name: 'Ammu-Nation do centro' })
    .getByRole('button', { name: 'Editar' })
    .click()
  const formulario = page.getByRole('dialog', { name: 'Editar local' })
  const campo = formulario.getByRole('group', { name: 'Características' })
  await campo.getByRole('button', { name: '+ Adicionar característica' }).click()
  await campo.getByLabel('Título', { exact: true }).fill('Tipo')
  await campo.getByLabel('Texto', { exact: true }).fill('Premium')
  await campo.getByRole('button', { name: '+ Adicionar característica' }).click()
  await campo.getByLabel('Título', { exact: true }).nth(1).fill('Destaques')
  await campo.getByLabel('Tipo', { exact: true }).nth(1).selectOption({ label: 'Etiquetas' })
  await campo.getByLabel('Etiqueta', { exact: true }).fill('Fuzil de precisão')
  await campo
    .getByLabel('Ícone', { exact: true })
    .selectOption({ label: 'Armas › Lojas de armas › Premium' })
  await formulario.getByRole('button', { name: 'Salvar' }).click()
  await expect(formulario).toBeHidden()

  const lista = [
    { titulo: 'Tipo', tipo: 'texto', texto: 'Premium' },
    {
      titulo: 'Destaques',
      tipo: 'etiquetas',
      etiquetas: [{ nome: 'Fuzil de precisão', icone: 'loja-de-armas-p' }],
    },
  ]
  await expect
    .poll(async () => (await admin.ler('locais', 'select=caracteristicas'))[0]?.['caracteristicas'])
    .toEqual(lista)

  // Quem não entrou (o mapa é aberto) vê as linhas no cartão.
  const contexto = await browser.newContext({ baseURL, permissions: ['local-network-access'] })
  try {
    const visitante = await contexto.newPage()
    await visitante.goto('/')
    await pino(visitante, 'Ammu-Nation do centro').click()
    const cartao = visitante.getByRole('article', { name: 'Ammu-Nation do centro' })
    await expect(cartao.getByRole('term')).toHaveText(['Tipo', 'Destaques'])
    await expect(cartao.getByRole('definition')).toHaveText(['Premium', 'Fuzil de precisão'])
    await expect(cartao.getByRole('definition').nth(1).locator('img')).toHaveCount(1)
  } finally {
    await contexto.close()
  }

  // Pela API, sem o formulário: o banco recusa o que foge do formato (aqui, um texto vazio).
  await expect(
    admin.inserir('locais', {
      nome: 'Loja vazia',
      categoria_id: 'arma',
      caracteristicas: [{ titulo: 'Tipo', tipo: 'texto', texto: ' ' }],
    }),
  ).rejects.toThrow(/400|23514/)
})
