import { imagemPng } from '../suporte.ts'
import { emailNovo, expect, test, tocarNoMapa, tornarAdmin } from './apoio.ts'

// E2E-02 e E2E-04 contra o Supabase local: entrar pelo link do e-mail, virar admin, criar,
// editar (com um print), mudar a posição e excluir. Depois de cada passo, o que ficou no
// banco e no Storage (lido com o login da própria conta) e o que volta ao recarregar a
// página. E o mapa aberto (US-22): outra conta e quem não entrou veem, mas não mudam.

test.describe('locais no Supabase local (US-02, US-04, US-06, US-07)', () => {
  test('E2E-02: entrar pelo link do e-mail → novo local → salvar → continua lá ao recarregar', async ({
    page,
    linkDoEmail,
    contaDaPagina,
  }) => {
    const email = emailNovo()
    await page.goto('/')

    // Entrar: o link mágico chega no Mailpit e, aberto no mesmo navegador, entra (PKCE).
    await page
      .getByRole('complementary', { name: 'Locais' })
      .getByRole('button', { name: 'Entrar' })
      .click()
    const janela = page.getByRole('dialog', { name: 'Entrar' })
    await janela.getByLabel('E-mail').fill(email)
    await janela.getByRole('button', { name: 'Enviar link de acesso' }).click()
    await expect(janela.getByRole('status')).toContainText(`Enviamos um link para ${email}`)
    await page.goto(await linkDoEmail(email))
    // Logado: o "Menu" (com o "Sair") no rodapé da barra lateral.
    const barra = page.getByRole('complementary', { name: 'Locais' })
    await expect(barra.getByRole('button', { name: 'Menu' })).toBeVisible()
    await expect(page.locator('body')).not.toContainText(email) // a tela vai para a live (#67)

    const painel = page.getByRole('complementary', { name: 'Locais' })
    await expect(painel).toContainText('Nenhum local ainda.')

    // Conta nova é usuário padrão (sugere). O admin é marcado no banco, como o João faz no
    // SQL Editor (docs/10); ao recarregar, a conta vira admin.
    await expect(page.getByRole('button', { name: 'Sugerir local novo' })).toBeVisible()
    const conta = await contaDaPagina()
    expect(conta.email).toBe(email)
    tornarAdmin(conta)
    await page.reload()

    // + Novo local (Esc cancela; o atalho N liga de novo) → tocar no mapa.
    const novoLocal = page.getByRole('button', { name: '+ Novo local' })
    await novoLocal.click()
    await expect(novoLocal).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(novoLocal).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('n')
    await expect(novoLocal).toHaveAttribute('aria-pressed', 'true')
    await tocarNoMapa(page)

    // Sem nome não salva; preenchido, salva.
    const formulario = page.getByRole('dialog', { name: 'Novo local' })
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario.getByText('Dê um nome ao local.')).toBeVisible()
    await formulario.getByLabel('Nome do local').fill('Galpão do porto')
    await formulario.getByLabel('Categoria').selectOption('arma')
    await formulario.getByLabel('Região').fill('Vice City')
    await formulario.getByLabel('O que tem aqui (um item por linha)').fill('Colete\nPistola')
    await formulario.getByRole('button', { name: 'Salvar' }).click()

    await expect(formulario).toBeHidden()
    const pino = page.getByRole('button', { name: 'Galpão do porto', exact: true })
    await expect(pino).toBeVisible()
    const detalhe = painel.getByRole('article', { name: 'Galpão do porto' })
    await expect(detalhe).toContainText('Armas')
    await expect(detalhe).toContainText('Colete')

    // No banco: uma linha, da conta que entrou (o banco põe o dono), com x/y de 0 a 1.
    const locais = await conta.ler('locais')
    expect(locais).toHaveLength(1)
    expect(locais[0]).toMatchObject({
      owner_id: conta.id,
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      regiao: 'Vice City',
      itens: ['Colete', 'Pistola'],
      status: 'confirmado',
    })
    for (const eixo of ['x', 'y']) {
      expect(locais[0]?.[eixo]).toBeGreaterThan(0.3)
      expect(locais[0]?.[eixo]).toBeLessThan(0.7)
    }

    // Recarregar: continua logado, e o local vem do banco.
    await page.reload()
    await expect(barra.getByRole('button', { name: 'Menu' })).toBeVisible()
    await expect(pino).toBeVisible()
    await expect(page.locator('.pino-local')).toHaveCount(1)
  })

  test('mapa aberto (US-22): outra conta e quem não entrou veem o local, mas não mudam (RLS)', async ({
    page,
    novaConta,
    entrarComo,
    supabaseUrl,
    chavePublica,
  }) => {
    const admin = await novaConta()
    const [local] = await admin.inserir('locais', {
      nome: 'Esconderijo do admin',
      detalhes: 'Pela escada de incêndio',
      x: 0.5,
      y: 0.5,
    })
    const id = String(local?.['id'])
    await admin.inserir('pautas', { local_id: id, texto: 'Vídeo secreto' })
    const outra = await novaConta('usuario')
    await entrarComo(outra)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    // O usuário padrão vê o local e o "como chegar", sem a pauta nem Editar e Excluir.
    await expect(
      page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Menu' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Esconderijo do admin', exact: true }).click()
    const detalhe = painel.getByRole('article', { name: 'Esconderijo do admin' })
    await expect(detalhe).toContainText('Pela escada de incêndio')
    await expect(detalhe).not.toContainText('Vídeo secreto')
    await expect(detalhe.getByRole('button', { name: 'Editar' })).toHaveCount(0)
    await expect(detalhe.getByRole('button', { name: 'Sugerir mudança' })).toBeVisible()

    // Direto na API, o banco recusa: criar, alterar e excluir não mudam nada; a pauta não sai.
    expect(await outra.statusDe('/rest/v1/locais', { method: 'POST', corpo: { nome: 'X' } })).toBe(
      403,
    )
    await outra.statusDe(`/rest/v1/locais?id=eq.${id}`, {
      method: 'PATCH',
      corpo: { nome: 'Invadido' },
    })
    await outra.statusDe(`/rest/v1/locais?id=eq.${id}`, { method: 'DELETE' })
    expect(await admin.ler('locais', 'select=nome')).toEqual([{ nome: 'Esconderijo do admin' }])
    expect(await outra.ler('pautas', 'select=texto')).toEqual([])

    // Sem login (só a chave pública): vê o local, nunca a pauta.
    const anonimo = { apikey: chavePublica }
    const locais = await fetch(`${supabaseUrl}/rest/v1/locais?select=nome`, { headers: anonimo })
    expect(await locais.json()).toEqual([{ nome: 'Esconderijo do admin' }])
    const pautas = await fetch(`${supabaseUrl}/rest/v1/pautas?select=*`, { headers: anonimo })
    expect(pautas.status).toBe(401)
  })

  test('E2E-04: editar (pondo um print), mudar a posição e excluir: tudo no banco e no Storage', async ({
    page,
    novaConta,
    entrarComo,
  }) => {
    const conta = await novaConta()
    const [posto] = await conta.inserir('locais', {
      nome: 'Posto da praia',
      categoria_id: 'veiculo',
      regiao: 'Vice City',
      x: 0.55,
      y: 0.6,
    })
    const pasta = `${conta.id}/${String(posto?.['id'])}`
    const print = await imagemPng(page, 2560, 1440)
    await entrarComo(conta)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })

    // Editar: o formulário vem preenchido; muda o nome e põe um print.
    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await painel.getByRole('button', { name: 'Editar' }).click()
    const formulario = page.getByRole('dialog', { name: 'Editar local' })
    await expect(formulario.getByLabel('Nome do local')).toHaveValue('Posto da praia')
    await expect(formulario.getByLabel('Categoria')).toHaveValue('veiculo')
    await formulario.getByLabel('Nome do local').fill('Posto do farol')
    await formulario
      .getByLabel('Escolher prints (pode escolher vários)')
      .setInputFiles({ name: 'ps5.png', mimeType: 'image/png', buffer: print })
    await formulario.getByRole('button', { name: 'Salvar' }).click()
    await expect(formulario).toBeHidden()

    // O detalhe e o pino mudam; a miniatura vem do Storage, pela URL assinada.
    const detalhe = painel.getByRole('article', { name: 'Posto do farol' })
    const pino = page.getByRole('button', { name: 'Posto do farol', exact: true })
    await expect(pino).toBeVisible()
    const miniatura = detalhe.getByRole('button', { name: 'Abrir print 1 de 1' }).locator('img')
    await expect
      .poll(() => miniatura.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
      .toBeGreaterThan(0)

    // No banco e no Storage: o nome novo, a linha do print e o arquivo (WebP, até 1920 px).
    expect((await conta.ler('locais'))[0]).toMatchObject({ nome: 'Posto do farol', x: 0.55 })
    const prints = await conta.ler('prints')
    expect(prints).toHaveLength(1)
    expect(prints[0]).toMatchObject({ local_id: posto?.['id'], largura: 1920, altura: 1080 })
    expect(String(prints[0]?.['caminho'])).toMatch(new RegExp(`^${pasta}/[0-9a-f-]{36}\\.webp$`))
    expect(await conta.listarArquivos(pasta)).toHaveLength(1)

    // Mudar posição → tocar no mapa: só a posição muda, e o pino vai para lá.
    const antes = await pino.boundingBox()
    await detalhe.getByRole('button', { name: 'Mudar posição' }).click()
    await tocarNoMapa(page, -150, -100)
    await expect.poll(async () => (await conta.ler('locais'))[0]?.['x']).not.toBe(0.55)
    const [movido] = await conta.ler('locais')
    expect(movido).toMatchObject({ nome: 'Posto do farol', categoria_id: 'veiculo' })
    expect(movido?.['x']).toBeLessThan(0.55)
    expect(movido?.['y']).toBeLessThan(0.6)
    await page.reload()
    await expect(pino).toBeVisible()
    const depois = await pino.boundingBox()
    expect(depois?.x).toBeLessThan((antes?.x ?? 0) - 100)

    // Excluir → confirmar: o local, a linha do print (em cascata) e o arquivo somem.
    await pino.click()
    await painel.getByRole('button', { name: 'Excluir' }).click()
    const confirmacao = page.getByRole('dialog', { name: 'Excluir local?' })
    await expect(confirmacao).toContainText('Posto do farol')
    await confirmacao.getByRole('button', { name: 'Excluir' }).click()
    await expect(confirmacao).toBeHidden()
    await expect(pino).toHaveCount(0)
    expect(await conta.ler('locais')).toEqual([])
    expect(await conta.ler('prints')).toEqual([])
    expect(await conta.listarArquivos(pasta)).toEqual([])
    await page.reload()
    await expect(painel).toContainText('Nenhum local ainda.')
  })
})
