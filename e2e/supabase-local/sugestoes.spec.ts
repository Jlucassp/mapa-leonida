import { imagemPng } from '../suporte.ts'
import { expect, test, tocarNoMapa } from './apoio.ts'

// E2E-22 contra o Supabase local (US-22): o usuário padrão sugere um local novo com print;
// nada aparece no mapa (nem para quem não entrou) antes de aprovar; o admin aprova, e o
// local entra com o print, que passa do bucket privado das sugestões para o dos prints.
// Recusar apaga a sugestão e os arquivos dela.

test('E2E-22: sugerir local novo com print → admin aprova → o local e o print entram no mapa', async ({
  page,
  novaConta,
  entrarComo,
  paginaDe,
  supabaseUrl,
  chavePublica,
}) => {
  const usuario = await novaConta('usuario')
  const admin = await novaConta()
  const print = await imagemPng(page, 1280, 720)
  await entrarComo(usuario)
  await page.goto('/')
  const painel = page.getByRole('complementary', { name: 'Locais' })

  // O usuário sugere, com um print.
  await page.getByRole('button', { name: 'Sugerir local novo' }).click()
  await tocarNoMapa(page)
  const formulario = page.getByRole('dialog', { name: 'Sugerir local novo' })
  await formulario.getByLabel('Nome do local').fill('Garagem secreta')
  await formulario.getByLabel('O que tem aqui (um item por linha)').fill('Moto')
  await formulario
    .getByLabel('Escolher prints (pode escolher vários)')
    .setInputFiles({ name: 'ps5.png', mimeType: 'image/png', buffer: print })
  await formulario.getByRole('button', { name: 'Enviar sugestão' }).click()
  await expect(formulario).toBeHidden()
  await expect(
    page.getByRole('main').getByText('Sugestão enviada.', { exact: false }),
  ).toBeVisible()

  // No banco: a sugestão aguardando e o print na pasta dela, no bucket privado. Nada no mapa,
  // nem sem login.
  const [sugestao] = await usuario.ler('sugestoes')
  expect(sugestao).toMatchObject({ tipo: 'novo', situacao: 'aguardando', autor_id: usuario.id })
  const pastaDaSugestao = `${usuario.id}/${String(sugestao?.['id'])}`
  expect(await usuario.listarArquivos(pastaDaSugestao, 'sugestoes')).toHaveLength(1)
  expect(await usuario.ler('locais')).toEqual([])
  const anonimo = { apikey: chavePublica }
  const sugestoesSemLogin = await fetch(`${supabaseUrl}/rest/v1/sugestoes?select=*`, {
    headers: anonimo,
  })
  expect(sugestoesSemLogin.status).toBe(401)
  await painel.getByRole('button', { name: 'Ver suas sugestões (1 aguardando)' }).click()
  await expect(page.getByRole('dialog', { name: 'Suas sugestões' })).toContainText(
    'Local novo: Garagem secretaAguardando',
  )

  // O admin, noutro navegador, vê a sugestão com o print e aprova.
  const paginaDoAdmin = await paginaDe(admin)
  await paginaDoAdmin.goto('/')
  const painelDoAdmin = paginaDoAdmin.getByRole('complementary', { name: 'Locais' })
  await painelDoAdmin.getByRole('button', { name: 'Ver sugestões (1 aguardando)' }).click()
  const janela = paginaDoAdmin.getByRole('dialog', { name: 'Sugestões' })
  await janela.getByRole('button', { name: /Local novo: Garagem secreta/ }).click()
  const miniatura = janela.getByRole('img', { name: 'Print 1 da sugestão' })
  await expect
    .poll(() => miniatura.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth))
    .toBeGreaterThan(0)
  await janela.getByRole('button', { name: 'Aprovar', exact: true }).click()
  await expect(janela.getByRole('status')).toHaveText('Aprovada: “Garagem secreta” está no mapa.')

  // No banco: o local (do admin), o print na pasta do local e nada sobrando na sugestão.
  const [local] = await admin.ler('locais')
  expect(local).toMatchObject({ nome: 'Garagem secreta', owner_id: admin.id, itens: ['Moto'] })
  const pastaDoLocal = `${admin.id}/${String(local?.['id'])}`
  expect(await admin.ler('prints', 'select=local_id,owner_id')).toEqual([
    { local_id: local?.['id'], owner_id: admin.id },
  ])
  expect(await admin.listarArquivos(pastaDoLocal)).toHaveLength(1)
  expect(await admin.listarArquivos(pastaDaSugestao, 'sugestoes')).toEqual([])
  expect(await usuario.ler('sugestoes', 'select=situacao,local_id')).toEqual([
    { situacao: 'aprovada', local_id: local?.['id'] },
  ])

  // O usuário vê o local no mapa, com o print, e a sugestão aprovada.
  await page.reload()
  await page.getByRole('button', { name: 'Garagem secreta', exact: true }).click()
  const cartao = page.getByRole('article', { name: 'Garagem secreta' })
  await expect(cartao.getByRole('button', { name: 'Abrir print 1 de 1' })).toBeVisible()
  await cartao.getByRole('button', { name: 'Fechar' }).click()
  await painel.getByRole('button', { name: 'Ver suas sugestões' }).click()
  await expect(page.getByRole('dialog', { name: 'Suas sugestões' })).toContainText(
    'Local novo: Garagem secretaAprovada',
  )
})

test('recusar apaga a sugestão e os prints dela', async ({ novaConta, paginaDe, page }) => {
  const usuario = await novaConta('usuario')
  const admin = await novaConta()
  const [sugestao] = await usuario.inserir('sugestoes', {
    tipo: 'novo',
    dados: {
      nome: 'Spam',
      categoria_id: 'outro',
      classe_id: null,
      regiao: null,
      itens: [],
      detalhes: null,
      status: 'confirmado',
      x: 0.5,
      y: 0.5,
    },
  })
  const pasta = `${usuario.id}/${String(sugestao?.['id'])}`
  await usuario.enviarArquivo(
    `${pasta}/s1.png`,
    await imagemPng(page, 64, 64),
    'image/png',
    'sugestoes',
  )
  await usuario.inserir('prints_sugeridos', {
    sugestao_id: sugestao?.['id'],
    caminho: `${pasta}/s1.png`,
  })

  const paginaDoAdmin = await paginaDe(admin)
  await paginaDoAdmin.goto('/')
  await paginaDoAdmin
    .getByRole('complementary', { name: 'Locais' })
    .getByRole('button', { name: 'Ver sugestões (1 aguardando)' })
    .click()
  const janela = paginaDoAdmin.getByRole('dialog', { name: 'Sugestões' })
  await janela.getByRole('button', { name: /Local novo: Spam/ }).click()
  await janela.getByRole('button', { name: 'Recusar' }).click()
  await janela.getByRole('button', { name: 'Recusar e apagar' }).click()
  await expect(janela.getByRole('status')).toHaveText('Sugestão recusada e apagada.')

  expect(await usuario.ler('sugestoes')).toEqual([])
  expect(await usuario.ler('prints_sugeridos')).toEqual([])
  expect(await usuario.listarArquivos(pasta, 'sugestoes')).toEqual([])
  expect(await admin.ler('locais')).toEqual([])
})
