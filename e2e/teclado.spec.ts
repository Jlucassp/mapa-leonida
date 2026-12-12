import type { Locator, Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import { bancoFalso, MIRANTE, POSTO, printExistente } from './banco-falso.ts'
import { salvarSessao } from './suporte.ts'

// E2E-13 (RNF-05; checklist antes de uma versão, docs/06-testes.md): só pelo teclado, o Tab
// chega em tudo o que dá para usar, sempre com o foco visível, e o Esc fecha cada janela,
// devolvendo o foco para quem a abriu.

type Focado = { indice: string | null; nome: string; contornoVisivel: boolean }

/**
 * Marca (data-focavel) cada elemento na tela que o Tab deveria alcançar: links, botões e
 * campos ativos, e o que tem tabindex 0 (o mapa e os pinos). Devolve o nome de cada um.
 */
async function marcarFocaveis(page: Page): Promise<Map<string, string>> {
  const lista = await page.evaluate(() => {
    const seletor = [
      'a[href]',
      'button:not(:disabled)',
      'input:not(:disabled)',
      'select:not(:disabled)',
      'textarea:not(:disabled)',
      '[tabindex]:not([tabindex="-1"])',
    ].join(', ')
    const elementos = [...document.querySelectorAll<HTMLElement>(seletor)].filter(
      (elemento) =>
        elemento.getClientRects().length > 0 && getComputedStyle(elemento).visibility !== 'hidden',
    )
    return elementos.map((elemento, indice) => {
      elemento.dataset['focavel'] = String(indice)
      const nome = elemento.getAttribute('aria-label') ?? elemento.textContent ?? ''
      return [String(indice), `${elemento.tagName.toLowerCase()} "${nome.trim().slice(0, 40)}"`]
    })
  })
  return new Map(lista.map(([indice = '', nome = '']) => [indice, nome]))
}

/** Aperta Tab e diz quem ficou com o foco e se o contorno do foco aparece. */
async function tab(page: Page): Promise<Focado | null> {
  await page.keyboard.press('Tab')
  return page.evaluate(() => {
    const elemento = document.activeElement
    if (!(elemento instanceof HTMLElement) || elemento === document.body) return null
    const estilo = getComputedStyle(elemento)
    const contorno = estilo.outlineStyle !== 'none' && parseFloat(estilo.outlineWidth) >= 2
    const nome = elemento.getAttribute('aria-label') ?? elemento.textContent ?? ''
    return {
      indice: elemento.dataset['focavel'] ?? null,
      nome: `${elemento.tagName.toLowerCase()} "${nome.trim().slice(0, 40)}"`,
      contornoVisivel: elemento.matches(':focus-visible') && contorno,
    }
  })
}

/** Dá a volta inteira na página com o Tab e confere quem ficou de fora e quem ficou sem foco. */
async function conferirVoltaDoTab(page: Page) {
  const focaveis = await marcarFocaveis(page)
  expect(focaveis.size).toBeGreaterThan(5)
  const alcancados = new Set<string>()
  const semContorno = new Set<string>()
  const inesperados = new Set<string>()
  // Duas voltas: o foco pode começar no meio da página.
  for (let vez = 0; vez < focaveis.size * 2 + 4; vez += 1) {
    const focado = await tab(page)
    if (!focado) continue
    if (focado.indice === null) inesperados.add(focado.nome)
    else alcancados.add(focado.indice)
    if (!focado.contornoVisivel) semContorno.add(focado.nome)
  }
  const deFora = [...focaveis].filter(([indice]) => !alcancados.has(indice)).map(([, nome]) => nome)
  expect(deFora, 'o Tab não chega nestes').toEqual([])
  expect([...semContorno], 'com o foco sem contorno visível').toEqual([])
  expect([...inesperados], 'o foco parou no que não é para usar').toEqual([])
}

/**
 * Abre a janela pelo teclado (foco no botão e Enter), fecha com Esc e confere que o foco
 * volta para o botão (ou para `focoDepois`, se o botão sai da tela ao abrir a janela).
 */
async function abrirEFecharComEsc(
  page: Page,
  botao: Locator,
  janela: Locator,
  focoDepois: Locator = botao,
) {
  await botao.focus()
  await page.keyboard.press('Enter')
  await expect(janela).toBeVisible()
  await expect
    .poll(() => janela.evaluate((elemento) => elemento.contains(document.activeElement)))
    .toBe(true)
  await page.keyboard.press('Escape')
  await expect(janela).toBeHidden()
  await expect(focoDepois).toBeFocused()
}

test.describe('só pelo teclado (RNF-05)', () => {
  test('E2E-13: sem login, o Tab chega em tudo, com o foco visível; Esc fecha "Entrar"', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.locator('.leaflet-container')).toBeVisible()
    await conferirVoltaDoTab(page)

    await abrirEFecharComEsc(
      page,
      page.getByRole('banner').getByRole('button', { name: 'Entrar' }),
      page.getByRole('dialog', { name: 'Entrar' }),
    )
  })

  test.describe('logado', () => {
    test.beforeEach(async ({ page }) => {
      await salvarSessao(page)
      await bancoFalso(page, {
        locais: [POSTO, MIRANTE],
        prints: [printExistente(POSTO.id, 1)],
      })
      await page.goto('/')
      await expect(page.locator('.pino-local')).toHaveCount(2)
      // A seção da live chega depois (outra consulta): os botões dela também contam.
      await expect(page.getByRole('button', { name: 'Criar link para o OBS' })).toBeVisible()
    })

    test('E2E-13: com a lista, o Tab chega em tudo (pinos, busca, filtros, dados)', async ({
      page,
    }) => {
      await conferirVoltaDoTab(page)
    })

    test('E2E-13: com o detalhe aberto, o Tab chega em tudo; Esc fecha cada janela', async ({
      page,
    }) => {
      const painel = page.getByRole('complementary', { name: 'Locais' })
      const pino = page.getByRole('button', { name: 'Posto da praia', exact: true })
      await pino.focus()
      await page.keyboard.press('Enter')
      const detalhe = painel.getByRole('article', { name: 'Posto da praia' })
      await expect(detalhe).toBeFocused()
      await expect(detalhe.getByRole('button', { name: 'Abrir print 1 de 1' })).toBeVisible()
      await conferirVoltaDoTab(page)

      await abrirEFecharComEsc(
        page,
        detalhe.getByRole('button', { name: 'Editar' }),
        page.getByRole('dialog', { name: 'Editar local' }),
      )
      await abrirEFecharComEsc(
        page,
        detalhe.getByRole('button', { name: 'Excluir' }),
        page.getByRole('dialog', { name: 'Excluir local?' }),
      )
      await abrirEFecharComEsc(
        page,
        detalhe.getByRole('button', { name: 'Abrir print 1 de 1' }),
        page.getByRole('dialog', { name: 'Prints de “Posto da praia”' }),
      )

      // Voltar à lista: "Importar" e o formulário de um local sem posição.
      await detalhe.getByRole('button', { name: '← Voltar' }).focus()
      await page.keyboard.press('Enter')
      await abrirEFecharComEsc(
        page,
        painel
          .getByRole('region', { name: 'Seus dados' })
          .getByRole('button', { name: 'Importar' }),
        page.getByRole('dialog', { name: 'Importar locais' }),
      )
      const novoLocal = page.getByRole('button', { name: '+ Novo local' })
      await novoLocal.focus()
      await page.keyboard.press('Enter')
      await expect(novoLocal).toHaveAttribute('aria-pressed', 'true')
      // "Cadastrar sem posição" some ao abrir o formulário: o foco volta para "+ Novo local".
      await abrirEFecharComEsc(
        page,
        page.getByRole('button', { name: 'Cadastrar sem posição' }),
        page.getByRole('dialog', { name: 'Novo local' }),
        novoLocal,
      )
      await expect(novoLocal).toHaveAttribute('aria-pressed', 'false')
    })
  })
})
