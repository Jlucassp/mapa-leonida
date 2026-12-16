import { readFile } from 'node:fs/promises'
import { abrirDoMenu, abrirSemPosicao, imagemPng } from '../suporte.ts'
import { expect, test, type Linha } from './apoio.ts'

// E2E-05 contra o Supabase local: exportar → excluir um local → importar o backup → só ele
// volta, gravado no banco. E o texto do "Copiar dados" do protótipo.

/** O que o local guarda, sem o que o banco preenche (id, dono e datas). */
const DO_BANCO = ['id', 'owner_id', 'criado_em', 'atualizado_em']
const conteudo = (local: Linha) =>
  Object.fromEntries(Object.entries(local).filter(([coluna]) => !DO_BANCO.includes(coluna)))

const porNome = (a: Linha, b: Linha) => String(a['nome']).localeCompare(String(b['nome']))

test.describe('dados no Supabase local (US-15)', () => {
  test('E2E-05: exportar → excluir um local → importar o backup → só ele volta', async ({
    page,
    novaConta,
    entrarComo,
  }) => {
    const conta = await novaConta()
    const originais = await conta.inserir('locais', [
      {
        nome: 'Posto da praia',
        categoria_id: 'veiculo',
        regiao: 'Vice City',
        itens: ['Gasolina'],
        detalhes: 'Atrás da loja',
        status: 'confirmado',
        x: 0.55,
        y: 0.6,
      },
      {
        nome: 'Mirante',
        categoria_id: 'outro',
        regiao: 'Norte',
        itens: ['Pacote escondido'],
        detalhes: null,
        status: 'a_confirmar',
        x: 0.45,
        y: 0.4,
      },
    ])
    const posto = originais.find((local) => local['nome'] === 'Posto da praia')
    const mirante = originais.find((local) => local['nome'] === 'Mirante')
    // A pauta e o "já peguei" têm as tabelas deles (#80); o backup leva os dois.
    await conta.inserir('pautas', { local_id: posto?.['id'], texto: 'Vídeo do posto' })
    await conta.inserir('encontrados', { local_id: mirante?.['id'] })
    const pasta = `${conta.id}/${String(posto?.['id'])}`
    await conta.enviarArquivo(`${pasta}/p1.png`, await imagemPng(page, 640, 360), 'image/png')
    await conta.inserir('prints', { local_id: posto?.['id'], caminho: `${pasta}/p1.png` })
    await entrarComo(conta)
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await expect(page.locator('.pino-local')).toHaveCount(2)
    let dados = await abrirDoMenu(page, 'Exportar e importar')

    // Exportar: o JSON de docs/04, com o caminho do print no Storage.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dados.getByRole('button', { name: 'Exportar' }).click(),
    ])
    const arquivo = await download.path()
    const backup = JSON.parse(await readFile(arquivo, 'utf8')) as {
      app: string
      versao: number
      locais: {
        nome: string
        categoria: string
        pauta: string | null
        coletado: boolean
        prints: string[]
      }[]
    }
    expect(backup).toMatchObject({ app: 'mapa-leonida', versao: 2 })
    expect(
      backup.locais
        .map((local) => [local.nome, local.categoria, local.pauta, local.coletado, local.prints])
        .sort(),
    ).toEqual([
      ['Mirante', 'outro', null, true, []],
      ['Posto da praia', 'veiculo', 'Vídeo do posto', false, [`${pasta}/p1.png`]],
    ])
    await expect(dados.getByRole('status')).toHaveText(
      `Backup baixado: 2 locais em ${download.suggestedFilename()}.`,
    )

    // Excluir o Posto: some do banco, com o print (linha e arquivo).
    await dados.getByRole('button', { name: 'Fechar' }).click()
    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await painel.getByRole('button', { name: 'Excluir' }).click()
    await page
      .getByRole('dialog', { name: 'Excluir local?' })
      .getByRole('button', { name: 'Excluir' })
      .click()
    await expect(page.locator('.pino-local')).toHaveCount(1)
    expect((await conta.ler('locais')).map((local) => local['nome'])).toEqual(['Mirante'])
    expect(await conta.ler('prints')).toEqual([])
    expect(await conta.listarArquivos(pasta)).toEqual([])

    // Importar o mesmo arquivo: só o Posto volta (o Mirante já existe), sem o print.
    dados = await abrirDoMenu(page, 'Exportar e importar')
    await dados.getByRole('button', { name: 'Importar' }).click()
    const janela = page.getByRole('dialog', { name: 'Importar locais' })
    await janela.getByLabel('Arquivo do backup (.json)').setInputFiles(arquivo)
    const resumo = janela.getByRole('status')
    await expect(resumo).toContainText('1 local será criado.')
    await expect(resumo).toContainText('1 já existe (mesmo nome e posição) e fica de fora.')
    await expect(resumo).toContainText('Os prints não vêm junto')
    await janela.getByRole('button', { name: 'Importar 1 local' }).click()
    await expect(janela).toBeHidden()
    await expect(dados.getByRole('status')).toHaveText('1 local importado.')
    await dados.getByRole('button', { name: 'Fechar' }).click()
    await expect(page.getByRole('button', { name: 'Posto da praia', exact: true })).toBeVisible()

    // No banco, os dois locais com tudo o que tinham (o Posto com outro id e a pauta dele).
    const depois = (await conta.ler('locais')).sort(porNome)
    expect(depois.map(conteudo)).toEqual(originais.sort(porNome).map(conteudo))
    const postoDeNovo = depois.find((local) => local['nome'] === 'Posto da praia')
    expect(postoDeNovo?.['id']).not.toBe(posto?.['id'])
    expect(await conta.ler('pautas', 'select=local_id,texto')).toEqual([
      { local_id: postoDeNovo?.['id'], texto: 'Vídeo do posto' },
    ])
    expect(await conta.ler('encontrados', 'select=local_id')).toEqual([
      { local_id: mirante?.['id'] },
    ])
    await page.reload()
    await expect(page.locator('.pino-local')).toHaveCount(2)
  })

  test('importar o texto do "Copiar dados" do protótipo ("a-confirmar" vira "a_confirmar")', async ({
    page,
    novaConta,
    entrarComo,
  }) => {
    const conta = await novaConta()
    await entrarComo(conta)
    await page.goto('/')
    const dados = await abrirDoMenu(page, 'Exportar e importar')
    const doPrototipo = [
      {
        id: 'lm1',
        nome: 'Rádio pirata',
        categoria: 'segredo',
        status: 'a-confirmar',
        x: 0.5,
        y: 0.5,
      },
      { id: 'lm2', nome: 'Ilha do farol', categoria: 'colecionavel', x: null, y: null },
    ]

    await dados.getByRole('button', { name: 'Importar' }).click()
    const janela = page.getByRole('dialog', { name: 'Importar locais' })
    await janela.getByLabel('Ou cole o texto aqui').fill(JSON.stringify(doPrototipo))
    await janela.getByRole('button', { name: 'Conferir' }).click()
    await expect(janela.getByRole('status')).toContainText('2 locais serão criados.')
    await janela.getByRole('button', { name: 'Importar 2 locais' }).click()
    await expect(janela).toBeHidden()
    await dados.getByRole('button', { name: 'Fechar' }).click()

    // No mapa, na lista "Sem posição" e no banco, com as categorias do banco de verdade: os
    // "Segredos" do protótipo viraram Easter Eggs, em Missões (#79).
    await expect(page.getByRole('button', { name: 'Rádio pirata', exact: true })).toBeVisible()
    await expect((await abrirSemPosicao(page, 1)).getByRole('button')).toContainText(
      'Ilha do farol',
    )
    const gravados = (await conta.ler('locais')).sort(porNome)
    expect(
      gravados.map((local) => [
        local['nome'],
        local['status'],
        local['categoria_id'],
        local['classe_id'],
        local['x'],
        local['y'],
      ]),
    ).toEqual([
      ['Ilha do farol', 'confirmado', 'colecionavel', null, null, null],
      ['Rádio pirata', 'a_confirmar', 'missao', 'easter-egg', 0.5, 0.5],
    ])
  })
})
