import { expect, test } from './csp.ts'
import {
  bancoFalso,
  DONO,
  MIRANTE,
  POSTO,
  printSugerido,
  sugestaoExistente,
  tocarNoMeioDoMapa,
} from './banco-falso.ts'
import { imagemPng, salvarSessao, SUPABASE_FALSO } from './suporte.ts'

// E2E-17 a E2E-21 (US-22): o mapa aberto. Sem login, só ver; o usuário padrão sugere (local
// novo, mudança, problema); o admin aprova, ajusta ou recusa. O que o banco deixa cada um
// fazer é testado nas políticas (supabase/tests/11_admin_e_sugestoes.sql).

/** O nome do arquivo é um UUID novo a cada envio: troca por "UUID" para comparar. */
const semUuidDoArquivo = (pedido: string) =>
  pedido.replace(/\/[0-9a-f-]{36}\.(webp|jpg|png)$/, '/UUID.$1')

test.describe('mapa aberto e sugestões (US-22)', () => {
  test('E2E-17: sem login, vê os locais e o cartão, sem pauta, "Encontrado" nem ações', async ({
    page,
  }) => {
    await bancoFalso(page, {
      locais: [{ ...POSTO, pauta: 'Segredo do admin' }, MIRANTE],
    })
    const tabelas = new Set<string>()
    page.on('request', (pedido) => {
      const url = new URL(pedido.url())
      if (url.origin === new URL(SUPABASE_FALSO).origin && url.pathname.startsWith('/rest/v1/')) {
        tabelas.add(url.pathname.replace('/rest/v1/', ''))
      }
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    await expect(page.locator('.pino-local')).toHaveCount(2)
    await expect(painel.getByRole('navigation', { name: 'Categorias' })).toBeVisible()
    await expect(painel.getByRole('progressbar')).toHaveCount(0)
    await expect(
      painel.getByText('Entre para marcar o que já encontrou e sugerir locais.'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Novo local|Sugerir local novo/ })).toHaveCount(0)
    await expect(painel.getByRole('button', { name: 'Menu' })).toHaveCount(0)

    // O cartão abre em cima do pino, só para ver; o X fecha.
    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    const cartao = page.getByRole('article', { name: 'Posto da praia' })
    await expect(cartao).toContainText('Vice City')
    await expect(cartao.getByRole('checkbox')).toHaveCount(0)
    await expect(
      cartao.getByRole('button', { name: /Editar|Excluir|Sugerir|Relatar/ }),
    ).toHaveCount(0)
    await expect(cartao).not.toContainText('Segredo do admin')
    await expect(
      cartao.getByText('Entre para marcar o que já encontrou e sugerir mudanças.'),
    ).toBeVisible()
    await cartao.getByRole('button', { name: 'Fechar' }).click()
    await expect(cartao).toBeHidden()

    // Sem login, o app nem pede o que é de uma conta (as etapas são do mapa, #95).
    expect([...tabelas].sort()).toEqual(
      ['categorias', 'classes', 'etapas', 'locais', 'prints', 'sequencias'].sort(),
    )
  })

  test.describe('usuário padrão', () => {
    test.beforeEach(async ({ page }) => {
      await salvarSessao(page)
    })

    test('E2E-18: sugerir local novo com print → nada no mapa → aparece em "Suas sugestões"', async ({
      page,
    }) => {
      const banco = await bancoFalso(page, { papel: 'usuario' })
      await page.goto('/')
      const painel = page.getByRole('complementary', { name: 'Locais' })
      const print = await imagemPng(page, 1280, 720)

      // Logado, mas não é admin: no lugar de "+ Novo local", "Sugerir local novo".
      await expect(page.getByRole('button', { name: '+ Novo local' })).toHaveCount(0)
      await page.getByRole('button', { name: 'Sugerir local novo' }).click()
      await tocarNoMeioDoMapa(page)
      const formulario = page.getByRole('dialog', { name: 'Sugerir local novo' })
      await expect(formulario.getByLabel('Ideia de vídeo (pauta)')).toHaveCount(0)
      await expect(formulario.getByLabel('Já peguei')).toHaveCount(0)
      await expect(
        formulario.getByText('A sugestão só aparece no mapa depois que o admin aprovar.'),
      ).toBeVisible()
      await formulario.getByLabel('Nome do local').fill('Galpão do porto')
      await formulario.getByLabel('Itens (um por linha)').fill('Colete')
      await formulario
        .getByLabel('Escolher prints (pode escolher vários)')
        .setInputFiles([{ name: 'print.png', mimeType: 'image/png', buffer: print }])
      await expect(formulario.getByText('1 de 10')).toBeVisible()
      await formulario.getByRole('button', { name: 'Enviar sugestão' }).click()

      // Sem cartão aberto, o aviso fica no alto do mapa.
      await expect(formulario).toBeHidden()
      await expect(
        page
          .getByRole('main')
          .getByText('Sugestão enviada. Ela aparece no mapa quando o admin aprovar.'),
      ).toHaveAttribute('role', 'status')
      // Nada novo no mapa: só o Posto continua lá.
      await expect(page.locator('.pino-local')).toHaveCount(1)
      expect(banco.criados).toEqual([])

      // A sugestão leva o ponto; o print vai para o bucket privado, na pasta da sugestão.
      expect(banco.pedidos.map(semUuidDoArquivo)).toEqual([
        'sugerir novo',
        `enviar sugestoes/${DONO}/sugestao-nova-1/UUID.webp`,
        'gravar print sugerido ordem 0',
      ])
      const [enviada] = banco.linhasDasSugestoes
      expect(enviada?.['dados']).toMatchObject({ nome: 'Galpão do porto', itens: ['Colete'] })
      expect(enviada?.['dados']).not.toHaveProperty('pauta')
      expect((enviada?.['dados'] as { x: number }).x).toBeGreaterThan(0.3)

      await painel.getByRole('button', { name: 'Ver suas sugestões (1 aguardando)' }).click()
      const janela = page.getByRole('dialog', { name: 'Suas sugestões' })
      await expect(janela.getByRole('listitem')).toHaveText([
        /Local novo: Galpão do porto.*Aguardando/,
      ])
      await expect(janela.getByRole('button', { name: /Aprovar|Recusar/ })).toHaveCount(0)
    })

    test('E2E-19: no cartão, "Sugerir mudança" (preenchido) e "Relatar problema"', async ({
      page,
    }) => {
      const banco = await bancoFalso(page, { papel: 'usuario' })
      await page.goto('/')

      await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
      const cartao = page.getByRole('article', { name: 'Posto da praia' })
      await expect(cartao.getByRole('button', { name: 'Editar' })).toHaveCount(0)
      await expect(cartao.getByRole('button', { name: 'Excluir' })).toHaveCount(0)
      await expect(cartao.getByRole('checkbox', { name: 'Encontrado' })).toBeVisible()

      await cartao.getByRole('button', { name: 'Sugerir mudança' }).click()
      const formulario = page.getByRole('dialog', { name: 'Sugerir mudança' })
      await expect(formulario.getByLabel('Nome do local')).toHaveValue('Posto da praia')
      await formulario.getByLabel('Itens (um por linha)').fill('Moto escondida')
      await formulario.getByRole('button', { name: 'Enviar sugestão' }).click()
      await expect(formulario).toBeHidden()
      await expect(
        cartao.getByText('Sugestão enviada. Ela aparece no mapa quando o admin aprovar.'),
      ).toHaveAttribute('role', 'status')
      // O local não muda (só o admin muda): a mudança fica na sugestão, sem a posição.
      expect(banco.alterados).toEqual([])
      expect(banco.linhasDasSugestoes[0]).toMatchObject({
        tipo: 'mudanca',
        local_id: POSTO.id,
        dados: { nome: 'Posto da praia', itens: ['Moto escondida'] },
      })
      expect(banco.linhasDasSugestoes[0]?.['dados']).not.toHaveProperty('x')
      await expect(cartao).not.toContainText('Moto escondida')

      await cartao.getByRole('button', { name: 'Relatar problema' }).click()
      const relato = page.getByRole('dialog', { name: 'Relatar problema' })
      await expect(relato.getByLabel('O que está errado?')).toBeFocused()
      await relato.getByLabel('O que está errado?').fill('O pino está no lago')
      await relato.getByRole('button', { name: 'Enviar' }).click()
      await expect(relato).toBeHidden()
      await expect(cartao.getByText('Problema enviado. O admin vai conferir.')).toHaveAttribute(
        'role',
        'status',
      )
      expect(banco.linhasDasSugestoes[1]).toMatchObject({
        tipo: 'problema',
        local_id: POSTO.id,
        texto: 'O pino está no lago',
      })
    })
  })

  test.describe('admin', () => {
    test.beforeEach(async ({ page }) => {
      await salvarSessao(page)
    })

    test('E2E-20: Aprovar uma mudança: vê o antes e o depois; o local muda e o print entra', async ({
      page,
    }) => {
      const mudanca = sugestaoExistente()
      const banco = await bancoFalso(page, {
        sugestoes: [mudanca],
        printsSugeridos: [printSugerido(mudanca, 1)],
      })
      await page.goto('/')
      const painel = page.getByRole('complementary', { name: 'Locais' })

      await painel.getByRole('button', { name: 'Ver sugestões (1 aguardando)' }).click()
      const janela = page.getByRole('dialog', { name: 'Sugestões' })
      await janela.getByRole('button', { name: /Mudança: Posto da praia/ }).click()
      const antesEDepois = janela.getByLabel('Antes e depois')
      await expect(antesEDepois.getByText('Itens (muda)')).toBeVisible()
      await expect(antesEDepois).toContainText('Antes: —')
      await expect(antesEDepois).toContainText('Depois: Moto escondida')
      await expect(antesEDepois.getByText('Nome (muda)')).toHaveCount(0)
      await expect(janela.getByRole('img', { name: 'Print 1 da sugestão' })).toBeVisible()

      await janela.getByRole('button', { name: 'Aprovar', exact: true }).click()
      await expect(janela.getByRole('status')).toHaveText(
        'Aprovada: “Posto da praia” está no mapa.',
      )
      await expect(janela.getByRole('heading', { name: 'Aguardando (0)' })).toBeVisible()

      // O local muda; o print vai do bucket privado para a pasta do local; a sugestão limpa.
      expect(banco.alterados).toEqual([
        { id: POSTO.id, corpo: expect.objectContaining({ itens: ['Moto escondida'] }) },
      ])
      const caminho = printSugerido(mudanca, 1)['caminho']
      expect(banco.pedidos.map(semUuidDoArquivo)).toEqual([
        'alterar local existente-1',
        'sugestão sugestao-1 aprovada',
        `baixar sugestoes/${String(caminho)}`,
        `enviar arquivo ${DONO}/existente-1/UUID.webp`,
        'gravar print ordem 0',
        `apagar sugestoes/${String(caminho)}`,
        'apagar print sugerido print-sugerido-sugestao-1-1',
      ])
      expect(banco.linhasDosPrints[0]).toMatchObject({ local_id: POSTO.id, owner_id: DONO })

      await janela.getByRole('button', { name: 'Fechar' }).click()
      await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
      await expect(page.getByRole('article', { name: 'Posto da praia' })).toContainText(
        'Moto escondida',
      )
    })

    test('E2E-21: "Ajustar e aprovar" um local novo; recusar outro apaga a sugestão e os prints', async ({
      page,
    }) => {
      const novo = sugestaoExistente({
        id: 'sugestao-1',
        tipo: 'novo',
        local_id: null,
        dados: {
          nome: 'Garagem secreta',
          categoria_id: 'arma',
          classe_id: null,
          regiao: null,
          itens: ['Colete'],
          detalhes: null,
          status: 'confirmado',
          x: 0.3,
          y: 0.35,
        },
      })
      const outro = sugestaoExistente({
        id: 'sugestao-2',
        tipo: 'novo',
        local_id: null,
        criado_em: '2026-12-14T12:00:00Z',
        dados: { ...(novo['dados'] as object), nome: 'Spam' },
      })
      const banco = await bancoFalso(page, {
        sugestoes: [novo, outro],
        printsSugeridos: [printSugerido(outro, 1)],
      })
      await page.goto('/')
      const painel = page.getByRole('complementary', { name: 'Locais' })

      await painel.getByRole('button', { name: 'Ver sugestões (2 aguardando)' }).click()
      const janela = page.getByRole('dialog', { name: 'Sugestões' })
      await janela.getByRole('button', { name: /Local novo: Garagem secreta/ }).click()
      await expect(janela.getByLabel('O que veio na sugestão')).toContainText(
        'No ponto escolhido no mapa',
      )
      await janela.getByRole('button', { name: 'Ajustar e aprovar' }).click()

      // O formulário do admin, preenchido com a sugestão: ajusta o nome e aprova.
      await expect(janela).toBeHidden()
      const formulario = page.getByRole('dialog', { name: 'Ajustar e aprovar' })
      await expect(formulario.getByLabel('Nome do local')).toHaveValue('Garagem secreta')
      await expect(formulario.getByLabel('Ideia de vídeo (pauta)')).toBeVisible()
      await formulario.getByLabel('Nome do local').fill('Garagem do porto')
      await formulario.getByRole('button', { name: 'Aprovar', exact: true }).click()

      // O cartão do local aprovado abre em cima do pino, com o aviso.
      await expect(formulario).toBeHidden()
      const cartao = page.locator('.leaflet-popup').getByRole('article', {
        name: 'Garagem do porto',
      })
      await expect(
        cartao.getByText('Sugestão aprovada: “Garagem do porto” está no mapa.'),
      ).toHaveAttribute('role', 'status')
      await expect(page.locator('.pino-local[title="Garagem do porto"]')).toBeVisible()
      expect(banco.criados).toEqual([
        expect.objectContaining({ nome: 'Garagem do porto', x: 0.3, y: 0.35 }),
      ])
      expect(banco.pedidos).toEqual(['criar local novo-1', 'sugestão sugestao-1 aprovada'])

      // Recusar o outro: pede confirmação; apaga os arquivos e depois a sugestão.
      await cartao.getByRole('button', { name: 'Fechar' }).click()
      await painel.getByRole('button', { name: 'Ver sugestões (1 aguardando)' }).click()
      await janela.getByRole('button', { name: /Local novo: Spam/ }).click()
      await janela.getByRole('button', { name: 'Recusar' }).click()
      await janela.getByRole('button', { name: 'Recusar e apagar' }).click()
      await expect(janela.getByRole('status')).toHaveText('Sugestão recusada e apagada.')
      expect(banco.pedidos.slice(2)).toEqual([
        `apagar sugestoes/${String(printSugerido(outro, 1)['caminho'])}`,
        'recusar sugestao-2',
      ])
      expect(banco.linhasDasSugestoes.map((linha) => linha['id'])).toEqual(['sugestao-1'])
      expect(banco.linhasDosPrintsSugeridos).toEqual([])
    })
  })
})
