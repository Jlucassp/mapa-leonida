import type { Locator, Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, tocarNoMeioDoMapa } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-29 (US-27, #95): a faixa "Letal por Natureza · 1 de 3" no cartão; › abre o cartão da
// etapa seguinte, o mapa voa até ela e o foco fica no › (Enter segue em frente). E2E-30: no
// formulário, pôr um local novo no meio de uma sequência, criar outra pelo nome e "Tirar".

const FAROL = {
  ...POSTO,
  id: 'existente-3',
  nome: 'Farol',
  categoria_id: 'outro',
  regiao: 'Sul',
  x: 0.3,
  y: 0.75,
}

const LETAL = { id: 'seq-letal', nome: 'Letal por Natureza' }
const etapa = (local_id: string, ordem: number) => ({ sequencia_id: LETAL.id, local_id, ordem })

/** Distância (px) entre o centro do pino e o meio do mapa, na horizontal. */
async function distanciaDoMeio(page: Page, pino: Locator): Promise<number> {
  const mapa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  const caixa = await pino.boundingBox()
  if (!mapa || !caixa) return Infinity
  return Math.abs(caixa.x + caixa.width / 2 - (mapa.x + mapa.width / 2))
}

const pino = (page: Page, nome: string) => page.locator(`.pino-local[title="${nome}"]`)

test.describe('etapas (US-27)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-29: a faixa no cartão → › abre a etapa seguinte, o mapa voa e o foco fica no ›', async ({
    page,
  }) => {
    await bancoFalso(page, {
      locais: [POSTO, MIRANTE, FAROL],
      sequencias: [LETAL],
      etapas: [etapa(POSTO.id, 0), etapa(MIRANTE.id, 1), etapa(FAROL.id, 2)],
    })
    await page.goto('/')
    await pino(page, 'Posto da praia').click()

    const posto = page.getByRole('article', { name: 'Posto da praia' })
    await expect(posto.getByRole('list', { name: 'Etapas' })).toHaveText(
      'Letal por Natureza · 1 de 3',
    )
    await expect(
      posto.getByRole('button', { name: 'Etapa anterior de “Letal por Natureza”' }),
    ).toHaveAttribute('aria-disabled', 'true')

    // › leva ao Mirante: o cartão dele, com o mapa centrado no pino e o foco no ›.
    await posto
      .getByRole('button', { name: 'Próxima etapa de “Letal por Natureza”: Mirante' })
      .click()
    const mirante = page.getByRole('article', { name: 'Mirante' })
    await expect(mirante.getByRole('list', { name: 'Etapas' })).toHaveText(
      'Letal por Natureza · 2 de 3',
    )
    await expect(posto).toBeHidden()
    const paraOFarol = mirante.getByRole('button', {
      name: 'Próxima etapa de “Letal por Natureza”: Farol',
    })
    await expect(paraOFarol).toBeFocused()
    await expect.poll(() => distanciaDoMeio(page, pino(page, 'Mirante'))).toBeLessThan(3)

    // Enter segue em frente, sem caçar o botão; no fim, o › fica apagado (com o foco).
    await page.keyboard.press('Enter')
    const farol = page.getByRole('article', { name: 'Farol' })
    await expect(farol.getByRole('list', { name: 'Etapas' })).toHaveText(
      'Letal por Natureza · 3 de 3',
    )
    const fim = farol.getByRole('button', { name: 'Próxima etapa de “Letal por Natureza”' })
    await expect(fim).toBeFocused()
    await expect(fim).toHaveAttribute('aria-disabled', 'true')
    await expect.poll(() => distanciaDoMeio(page, pino(page, 'Farol'))).toBeLessThan(3)

    // ‹ volta; Esc fecha o cartão e o foco vai para o pino do local que estava aberto.
    await farol
      .getByRole('button', { name: 'Etapa anterior de “Letal por Natureza”: Mirante' })
      .click()
    await expect(mirante).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(mirante).toBeHidden()
    await expect(pino(page, 'Mirante')).toBeFocused()
  })

  test('E2E-30: no formulário, pôr no meio de uma sequência, criar outra e "Tirar"', async ({
    page,
  }) => {
    const banco = await bancoFalso(page, {
      locais: [POSTO, MIRANTE],
      sequencias: [LETAL],
      etapas: [etapa(POSTO.id, 0), etapa(MIRANTE.id, 1)],
    })
    await page.goto('/')

    // Local novo, na etapa 2 de "Letal por Natureza" (antes do Mirante) e numa sequência nova.
    await page.getByRole('button', { name: '+ Novo local' }).click()
    await tocarNoMeioDoMapa(page)
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByLabel('Nome do local').fill('Biblioteca')
    const campo = formulario.getByRole('group', { name: 'Etapas' })
    await campo.getByRole('button', { name: '+ Pôr numa sequência' }).click()
    await campo.getByLabel('Sequência', { exact: true }).fill('Letal por Natureza')
    await campo.getByLabel('Posição', { exact: true }).selectOption({
      label: 'Etapa 2, antes de “Mirante”',
    })
    await campo.getByRole('button', { name: '+ Pôr numa sequência' }).click()
    await campo.getByLabel('Sequência', { exact: true }).nth(1).fill('Missão do porto')
    await expect(campo.getByText('Sequência nova: criada ao salvar.')).toBeVisible()
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario).toBeHidden()

    // Primeiro o local; depois cada sequência: a ordem inteira, e a nova criada antes.
    expect(banco.pedidos).toEqual([
      'criar local novo-1',
      'etapas seq-letal: existente-1, novo-1, existente-2',
      'criar sequência Missão do porto',
      'etapas sequencia-nova-2: novo-1',
    ])
    const biblioteca = page.getByRole('article', { name: 'Biblioteca' })
    await expect(biblioteca.getByRole('list', { name: 'Etapas' }).getByRole('listitem')).toHaveText(
      ['Letal por Natureza · 2 de 3', 'Missão do porto · 1 de 1'],
    )

    // Editar o Mirante: "Tirar" o tira da sequência (os outros seguem nela).
    await biblioteca
      .getByRole('button', { name: 'Próxima etapa de “Letal por Natureza”: Mirante' })
      .click()
    const mirante = page.getByRole('article', { name: 'Mirante' })
    await mirante.getByRole('button', { name: 'Editar' }).click()
    const edicao = page.getByRole('dialog', { name: 'Editar local' })
    await expect(edicao.getByLabel('Sequência', { exact: true })).toHaveValue('Letal por Natureza')
    await edicao.getByRole('button', { name: 'Tirar de “Letal por Natureza”' }).click()
    await edicao.getByRole('button', { name: 'Salvar' }).click()
    await expect(edicao).toBeHidden()

    expect(banco.pedidos.slice(4)).toEqual([
      'alterar local existente-2',
      'tirar etapa seq-letal: existente-2',
    ])
    await expect(mirante.getByRole('list', { name: 'Etapas' })).toBeHidden()
    // O mapa aproximou no Mirante e o Posto ficou fora da tela: abre pela busca.
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await painel.getByRole('searchbox', { name: 'Buscar' }).fill('posto')
    await painel
      .getByRole('region', { name: '1 local no mapa' })
      .getByRole('button', { name: /Posto da praia/ })
      .click()
    await expect(
      page.getByRole('article', { name: 'Posto da praia' }).getByRole('list', { name: 'Etapas' }),
    ).toHaveText('Letal por Natureza · 1 de 2')
  })
})
