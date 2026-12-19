import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-32 (US-28, #97): o admin põe duas características no Posto: "Estilo" (texto) e
// "Destaques" (etiquetas, uma com o ícone de Armas); o banco recebe a lista; o cartão mostra
// "título ….. valor" na mesma linha; a busca acha pelo valor; e, ao editar, as linhas voltam.

const ESTILO_DO_MIRANTE = { titulo: 'Estilo', tipo: 'texto', texto: 'Brechó' }

test.describe('características (US-28)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-32: pôr texto e etiquetas → o cartão mostra as linhas → a busca acha', async ({
    page,
  }) => {
    const banco = await bancoFalso(page, {
      locais: [POSTO, { ...MIRANTE, caracteristicas: [ESTILO_DO_MIRANTE] }],
    })
    await page.goto('/')
    await page.locator('.pino-local[title="Posto da praia"]').click()
    const posto = page.getByRole('article', { name: 'Posto da praia' })
    await expect(posto.getByRole('term')).toHaveCount(0)
    await posto.getByRole('button', { name: 'Editar' }).click()

    const edicao = page.getByRole('dialog', { name: 'Editar local' })
    const campo = edicao.getByRole('group', { name: 'Características' })
    await campo.getByRole('button', { name: '+ Adicionar característica' }).click()
    // O título já usado no Mirante aparece enquanto digita (a lista do campo).
    const titulo = campo.getByLabel('Título', { exact: true })
    await expect(titulo).toHaveAttribute('list', /.+/)
    const lista = await titulo.getAttribute('list')
    await expect(page.locator(`datalist[id="${lista}"] option`)).toHaveAttribute('value', 'Estilo')
    await titulo.fill('Estilo')
    await campo.getByLabel('Texto', { exact: true }).fill('Lembrancinhas')

    await campo.getByRole('button', { name: '+ Adicionar característica' }).click()
    await campo.getByLabel('Título', { exact: true }).nth(1).fill('Destaques')
    await campo.getByLabel('Tipo', { exact: true }).nth(1).selectOption({ label: 'Etiquetas' })
    await campo.getByLabel('Etiqueta', { exact: true }).fill('Pistola de sinalização')
    await campo.getByLabel('Ícone', { exact: true }).selectOption({ label: 'Armas' })
    await campo.getByRole('button', { name: '+ Etiqueta' }).click()
    await campo.getByLabel('Etiqueta', { exact: true }).nth(1).fill('Bonés')
    await edicao.getByRole('button', { name: 'Salvar' }).click()
    await expect(edicao).toBeHidden()

    // O banco recebe a lista inteira, só com o valor do tipo escolhido.
    expect(banco.alterados.at(-1)?.corpo['caracteristicas']).toEqual([
      { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        etiquetas: [
          { nome: 'Pistola de sinalização', icone: 'pistola' },
          { nome: 'Bonés', icone: null },
        ],
      },
    ])

    // No cartão: o título à esquerda (em maiúsculas pelo CSS) e o valor à direita.
    await expect(posto.getByRole('term')).toHaveText(['Estilo', 'Destaques'])
    await expect(posto.getByRole('definition').first()).toHaveText('Lembrancinhas')
    const destaques = posto.getByRole('definition').nth(1).getByRole('listitem')
    await expect(destaques).toHaveText(['Pistola de sinalização', 'Bonés'])
    await expect(destaques.first().locator('img')).toHaveCount(1)
    await expect(destaques.nth(1).locator('img')).toHaveCount(0)
    await expect(posto.getByRole('term').first()).toHaveCSS('text-transform', 'uppercase')
    const [termo, valor] = await Promise.all([
      posto.getByRole('term').first().boundingBox(),
      posto.getByRole('definition').first().boundingBox(),
    ])
    expect(termo && valor && Math.abs(termo.y - valor.y) < 4 && valor.x > termo.x).toBe(true)

    // A busca acha pelo valor de uma característica (texto ou etiqueta).
    await page.keyboard.press('Escape')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('lembrancinhas')
    await expect(
      painel.getByRole('region', { name: '1 local no mapa' }).getByRole('button'),
    ).toHaveText(/Posto da praia/)
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('bonés')
    await painel
      .getByRole('region', { name: '1 local no mapa' })
      .getByRole('button', { name: /Posto da praia/ })
      .click()

    // Editar de novo: as linhas voltam como foram salvas.
    await posto.getByRole('button', { name: 'Editar' }).click()
    const titulos = page
      .getByRole('dialog', { name: 'Editar local' })
      .getByRole('group', { name: 'Características' })
      .getByLabel('Título', { exact: true })
    await expect(titulos.first()).toHaveValue('Estilo')
    await expect(titulos.nth(1)).toHaveValue('Destaques')
    await expect(campo.getByLabel('Etiqueta', { exact: true }).first()).toHaveValue(
      'Pistola de sinalização',
    )
  })
})
