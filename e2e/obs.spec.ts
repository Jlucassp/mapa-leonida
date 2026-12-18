import type { Page } from '@playwright/test'
import { expect, test } from './csp.ts'
import {
  bancoFalso,
  chaveFalsa,
  MIRANTE,
  POSTO,
  printExistente,
  type Linha,
} from './banco-falso.ts'
import { abrirDoMenu, salvarSessao } from './suporte.ts'

// E2E-15 (US-17): o link da live no app (criar, copiar, trocar), "Mostrar na live" no
// cartão do local (US-24) e a página da sobreposição (obs.html), que é a que entra no OBS. Tudo com a CSP
// de produção (e2e/csp.ts vale para as páginas .html também). A janela "Na live (OBS)" abre
// pelo menu da barra lateral (#81).

/** Abre o cartão de um local tocando no pino dele. */
async function abrirPeloPino(page: Page, nome: string) {
  await page.locator(`.pino-local[title^="${nome}"]`).click()
}

/** O cartão da sobreposição: o local que está na live. */
function cartao(page: Page) {
  return page.getByRole('article')
}

test.describe('na live (US-17)', () => {
  test('E2E-15: criar o link, pôr um local na live, ver no OBS e trocar o link', async ({
    page,
    context,
    baseURL,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL })
    await salvarSessao(page)
    const banco = await bancoFalso(page, { locais: [POSTO, MIRANTE] })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    const cartaoDoApp = page.getByRole('article', { name: 'Mirante' })

    // O pino passa por cima do CSS do Leaflet (display: grid centra o círculo), no app e no
    // mapinha: o CSS dos dois sai junto no build, e a ordem conta.
    const pinoDoApp = page.locator('.pino-local').first()
    await expect(pinoDoApp).toBeVisible()
    expect(await pinoDoApp.evaluate((elemento) => getComputedStyle(elemento).display)).toBe('grid')

    // Sem link, o cartão ainda não tem "Mostrar na live".
    await abrirPeloPino(page, 'Mirante')
    await expect(cartaoDoApp.getByRole('button', { name: 'Excluir' })).toBeVisible()
    await expect(cartaoDoApp.getByRole('button', { name: 'Mostrar na live' })).toHaveCount(0)
    await cartaoDoApp.getByRole('button', { name: 'Fechar' }).click()

    // Criar o link e copiar.
    let secao = await abrirDoMenu(page, 'Na live (OBS)')
    await secao.getByRole('button', { name: 'Criar link para o OBS' }).click()
    await expect(secao.getByRole('status')).toContainText('Link criado.')
    const link = `${new URL(baseURL ?? '').origin}/obs.html#chave=${chaveFalsa(101)}`
    await expect(secao.getByLabel('Link para o OBS')).toHaveValue(link)
    await expect(secao).toContainText('Nenhum local na live.')
    await secao.getByRole('button', { name: 'Copiar link' }).click()
    await expect(secao.getByRole('status')).toHaveText(
      'Link copiado. No OBS, cole em URL de uma fonte de navegador.',
    )
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link)

    // "Mostrar na live" no cartão do Mirante (entre "Desenhar a área" e "Excluir"): liga, e a
    // janela diz qual está na live.
    await secao.getByRole('button', { name: 'Fechar' }).click()
    await expect(painel.getByRole('button', { name: 'Menu' })).toBeFocused()
    await abrirPeloPino(page, 'Mirante')
    const acoes = cartaoDoApp.getByRole('group', { name: 'Ações do local' }).getByRole('button')
    await expect(acoes).toHaveCount(5)
    expect(
      await acoes.evaluateAll((botoes) => botoes.map((botao) => botao.getAttribute('aria-label'))),
    ).toEqual(['Editar', 'Mudar posição', 'Desenhar a área', 'Mostrar na live', 'Excluir'])
    const mostrar = cartaoDoApp.getByRole('button', { name: 'Mostrar na live' })
    await expect(mostrar).toHaveAttribute('aria-pressed', 'false')
    await mostrar.click()
    await expect(mostrar).toHaveAttribute('aria-pressed', 'true')
    await expect(cartaoDoApp.getByRole('status')).toHaveText(
      'Na live: o OBS mostra “Mirante” em até 5 segundos.',
    )
    expect(banco.pedidos).toContain(`live ${MIRANTE.id}`)
    await cartaoDoApp.getByRole('button', { name: 'Fechar' }).click()
    secao = await abrirDoMenu(page, 'Na live (OBS)')
    await expect(secao).toContainText('Na live agora: Mirante.')

    // A página do OBS, com o link copiado: o cartão do Mirante, o mapinha e os créditos.
    await page.goto(link)
    await expect(cartao(page).getByRole('heading', { level: 1 })).toHaveText('Mirante')
    await expect(cartao(page)).toContainText('Outros · Norte')
    await expect(cartao(page).getByRole('list', { name: 'Itens' })).toHaveText('Pacote escondido')
    await expect(cartao(page).getByRole('link', { name: 'CC BY 4.0' })).toBeVisible()
    await expect(cartao(page).getByRole('link', { name: 'gtadb.org' })).toBeVisible()

    // Os blocos do mapinha carregam (de /tiles, do próprio site) e o pino é o mesmo do app.
    const bloco = page.locator('img[src*="/tiles/"]').first()
    await expect(bloco).toBeVisible()
    await expect
      .poll(() => bloco.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
    const pino = page.locator('.pino-local')
    await expect(pino).toBeVisible()
    expect(await pino.evaluate((elemento) => getComputedStyle(elemento).display)).toBe('grid')
    // Com a cor do tipo (Outros, #6b7280), que entra pelo CSSOM por causa da CSP.
    expect(
      await pino
        .locator('.pino-local__circulo')
        .evaluate((elemento) => getComputedStyle(elemento).backgroundColor),
    ).toBe('rgb(107, 114, 128)')

    // O fundo é transparente: no OBS, só o cartão aparece por cima do jogo.
    const fundos = await page.evaluate(() => [
      getComputedStyle(document.documentElement).backgroundColor,
      getComputedStyle(document.body).backgroundColor,
    ])
    expect(fundos).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'])

    // Trocar o link: o antigo para de valer; o local da live fica.
    await page.goto('/')
    secao = await abrirDoMenu(page, 'Na live (OBS)')
    await secao.getByRole('button', { name: 'Trocar link' }).click()
    await expect(secao.getByRole('status')).toHaveText(
      'Link trocado: o antigo parou de funcionar. Cole o novo no OBS.',
    )
    await expect(secao.getByLabel('Link para o OBS')).toHaveValue(
      link.replace(chaveFalsa(101), chaveFalsa(102)),
    )
    await expect(secao).toContainText('Na live agora: Mirante.')

    // Tirar da live pela janela.
    await secao.getByRole('button', { name: 'Tirar da live' }).click()
    await expect(secao.getByRole('status')).toHaveText('“Mirante” saiu da live.')
    await expect(secao).toContainText('Nenhum local na live.')
    expect(banco.pedidos.filter((pedido) => pedido.startsWith('live '))).toEqual([
      `live ${MIRANTE.id}`,
      'live nenhum',
    ])

    // O link antigo, no OBS, avisa que foi trocado.
    await page.goto(link)
    await expect(page.getByRole('alert')).toContainText('Este link não vale mais')
  })

  test('a sobreposição troca de local sozinha, some sem local e avisa do link trocado', async ({
    page,
  }) => {
    const chave = chaveFalsa(1)
    const banco = await bancoFalso(page, {
      locais: [POSTO, MIRANTE],
      live: { chave, local_id: MIRANTE.id },
    })
    await page.clock.install()
    await page.goto(`/obs.html#chave=${chave}`)
    await expect(cartao(page).getByRole('heading', { level: 1 })).toHaveText('Mirante')

    // O João põe outro local na live: em até 5 segundos, o cartão muda.
    banco.estadoDaLive.linha = { chave, local_id: POSTO.id }
    await page.clock.fastForward(5000)
    await expect(cartao(page).getByRole('heading', { level: 1 })).toHaveText('Posto da praia')
    await expect(cartao(page)).toContainText('Veículos de destaque · Vice City')
    // O pino do tipo em miniatura (#75), ao lado do nome do tipo: o carro, desenhado.
    const icone = cartao(page).locator('img[src^="data:image/svg+xml,"]')
    await expect(icone).toBeVisible()
    await expect
      .poll(() => icone.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
    await expect(cartao(page).getByRole('list')).toHaveCount(0) // o Posto não tem itens

    // Tira da live: a página fica vazia (transparente).
    banco.estadoDaLive.linha = { chave, local_id: null }
    await page.clock.fastForward(5000)
    await expect(cartao(page)).toHaveCount(0)
    await expect(page.getByRole('main')).toBeEmpty()

    // Troca o link: o aviso aparece em quem ficou com o antigo.
    banco.estadoDaLive.linha = { chave: chaveFalsa(2), local_id: MIRANTE.id }
    await page.clock.fastForward(5000)
    await expect(page.getByRole('alert')).toContainText('Este link não vale mais')
  })

  test('no tamanho do OBS (640 × 240), o cartão cabe inteiro, com os créditos à vista', async ({
    page,
  }) => {
    // O pior caso: o nome em duas linhas e mais itens do que cabem ("e mais 2").
    const comprido = {
      ...MIRANTE,
      nome: 'Galpão abandonado do porto de Vice City, atrás do mercado de peixe',
      itens: [
        'Colete à prova de balas',
        'Pistola',
        'Munição',
        'Kit médico',
        'Granada',
        'Faca',
        'Rádio',
      ],
    }
    await bancoFalso(page, {
      locais: [comprido],
      live: { chave: chaveFalsa(1), local_id: MIRANTE.id },
    })
    await page.setViewportSize({ width: 640, height: 240 })
    await page.goto(`/obs.html#chave=${chaveFalsa(1)}`)

    await expect(cartao(page)).toBeInViewport({ ratio: 1 })
    await expect(cartao(page).getByText('e mais 2')).toBeInViewport({ ratio: 1 })
    expect((await cartao(page).boundingBox())?.height).toBeLessThanOrEqual(224) // 240 − 2 × 8
    for (const nome of ['gtadb.org', 'CC BY 4.0']) {
      await expect(cartao(page).getByRole('link', { name: nome })).toBeInViewport({ ratio: 1 })
    }
  })

  test('#93: com print, ele aparece inteiro à direita e o cartão ainda cabe em 640 × 240', async ({
    page,
  }) => {
    // O pior caso com print: o nome em duas linhas, etiquetas compridas, uma capa em pé e uma
    // região comprida (a linha do tipo fica numa linha só, com reticências).
    const comprido = {
      ...MIRANTE,
      nome: 'Galpão abandonado do porto de Vice City, atrás do mercado de peixe',
      regiao: 'Ilhas de Leonida, bem ao norte da praia',
      itens: ['Revólver Akulus dos Kingfishers', 'Cofre', 'Cofre', 'Munição', 'Kit médico'],
    }
    const capa: Linha = { ...printExistente(MIRANTE.id, 1), largura: 600, altura: 900 }
    const banco = await bancoFalso(page, {
      locais: [comprido],
      prints: [capa, printExistente(MIRANTE.id, 2)],
      live: { chave: chaveFalsa(1), local_id: MIRANTE.id },
    })
    await page.setViewportSize({ width: 640, height: 240 })
    await page.goto(`/obs.html#chave=${chaveFalsa(1)}`)

    // Só o primeiro print, pela URL assinada (o Storage do Supabase, que a CSP permite).
    const print = cartao(page).locator('img[src*="/storage/v1/object/sign/prints/"]')
    await expect(print).toBeVisible()
    await expect
      .poll(() => print.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)
    expect(banco.pedidos.filter((pedido) => pedido.startsWith('assinar'))).toEqual([
      `assinar prints/${String(capa['caminho'])}`,
    ])
    // Inteiro, em pé: 109 × 164, à direita do texto.
    const caixa = await print.boundingBox()
    expect(caixa && [Math.round(caixa.width), Math.round(caixa.height)]).toEqual([109, 164])
    const texto = await cartao(page).getByRole('heading', { level: 1 }).boundingBox()
    expect(caixa && texto && caixa.x >= texto.x + texto.width).toBe(true)

    // Com o print, 3 etiquetas (o "Cofre" repetido vira "Cofre ×2") e "e mais 1".
    await expect(
      cartao(page).getByRole('list', { name: 'Itens' }).getByRole('listitem'),
    ).toHaveText(['Revólver Akulus dos Kingfishers', 'Cofre ×2', 'Munição', 'e mais 1'])
    await expect(cartao(page)).toBeInViewport({ ratio: 1 })
    await expect(cartao(page).getByText('e mais 1')).toBeInViewport({ ratio: 1 })
    expect((await cartao(page).boundingBox())?.height).toBeLessThanOrEqual(224) // 240 − 2 × 8
    for (const nome of ['gtadb.org', 'CC BY 4.0']) {
      await expect(cartao(page).getByRole('link', { name: nome })).toBeInViewport({ ratio: 1 })
    }

    // A pergunta de 5 em 5 segundos não pede a URL de novo (a imagem não pisca).
    await page.waitForTimeout(5500)
    expect(banco.pedidos.filter((pedido) => pedido.startsWith('assinar'))).toHaveLength(1)
  })

  test('sem a chave no link, a sobreposição diz de onde copiar', async ({ page }) => {
    await bancoFalso(page)
    await page.goto('/obs.html')
    await expect(page.getByRole('alert')).toContainText('Falta a chave no link.')
    await page.goto('/obs.html#chave=nao-e-uma-chave')
    await expect(page.getByRole('alert')).toContainText('Falta a chave no link.')
  })
})
