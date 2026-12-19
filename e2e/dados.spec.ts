import { readFile } from 'node:fs/promises'
import { expect, test } from './csp.ts'
import { bancoFalso, DONO, MIRANTE, POSTO, printExistente } from './banco-falso.ts'
import { abrirDoMenu, abrirSemPosicao, salvarSessao } from './suporte.ts'

// E2E-05 (US-15): exportar → apagar → importar → os locais voltam (com a área, US-25, as
// etapas, US-27, e as características, US-28). E a importação do texto do "Copiar dados" do protótipo. A janela "Exportar e
// importar" abre pelo menu da barra (#81).

/** Um círculo de uns 370 m em volta do pino (US-25). */
const AREA = { tipo: 'circulo', raio: 0.02 }

/** Uma característica (US-28): vai no arquivo e volta igual. */
const CARACTERISTICAS = [
  { titulo: 'Destaques', tipo: 'etiquetas', etiquetas: [{ nome: 'Gasolina', icone: 'carro' }] },
]

test.describe('dados (US-15)', () => {
  test.beforeEach(async ({ page }) => {
    await salvarSessao(page)
  })

  test('E2E-05: exportar → excluir um local → importar o backup → ele volta', async ({ page }) => {
    const banco = await bancoFalso(page, {
      locais: [{ ...POSTO, area: AREA, caracteristicas: CARACTERISTICAS }, MIRANTE],
      prints: [printExistente(POSTO.id, 1)],
      sequencias: [{ id: 'seq-letal', nome: 'Letal por Natureza' }],
      etapas: [
        { sequencia_id: 'seq-letal', local_id: POSTO.id, ordem: 0 },
        { sequencia_id: 'seq-letal', local_id: MIRANTE.id, ordem: 1 },
      ],
    })
    await page.goto('/')
    const painel = page.getByRole('complementary', { name: 'Locais' })
    await expect(page.locator('.pino-local')).toHaveCount(2)
    let dados = await abrirDoMenu(page, 'Exportar e importar')

    // Exportar baixa o JSON no formato de docs/04, com os caminhos dos prints e as sequências
    // (cada etapa é a posição do local na lista).
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dados.getByRole('button', { name: 'Exportar' }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^mapa-leonida-\d{4}-\d{2}-\d{2}\.json$/)
    const caminho = await download.path()
    const backup = JSON.parse(await readFile(caminho, 'utf8')) as {
      app: string
      versao: number
      locais: {
        nome: string
        categoria: string
        area: unknown
        caracteristicas: unknown
        prints: string[]
      }[]
      sequencias: unknown
    }
    expect(backup).toMatchObject({ app: 'mapa-leonida', versao: 3 })
    expect(backup.sequencias).toEqual([{ nome: 'Letal por Natureza', etapas: [0, 1] }])
    expect(
      backup.locais.map((local) => [
        local.nome,
        local.categoria,
        local.area,
        local.caracteristicas,
        local.prints,
      ]),
    ).toEqual([
      ['Posto da praia', 'veiculo', AREA, CARACTERISTICAS, [`${DONO}/${POSTO.id}/p1.webp`]],
      ['Mirante', 'outro', null, [], []],
    ])
    await expect(dados.getByRole('status')).toHaveText(
      `Backup baixado: 2 locais em ${download.suggestedFilename()}.`,
    )

    // Fecha a janela (o foco volta ao "Menu") e exclui o Posto.
    await dados.getByRole('button', { name: 'Fechar' }).click()
    await expect(dados).toBeHidden()
    await expect(painel.getByRole('button', { name: 'Menu' })).toBeFocused()
    await page.getByRole('button', { name: 'Posto da praia', exact: true }).click()
    await page.getByRole('article').getByRole('button', { name: 'Excluir' }).click()
    await page
      .getByRole('dialog', { name: 'Excluir local?' })
      .getByRole('button', { name: 'Excluir' })
      .click()
    await expect(page.locator('.pino-local')).toHaveCount(1)

    // Importa o mesmo arquivo: só o Posto volta (o Mirante já existe), e de novo na sequência,
    // que no banco ficou só com o Mirante: o que volta entra no fim.
    dados = await abrirDoMenu(page, 'Exportar e importar')
    await dados.getByRole('button', { name: 'Importar' }).click()
    const janela = page.getByRole('dialog', { name: 'Importar locais' })
    await janela.getByLabel('Arquivo do backup (.json)').setInputFiles(caminho)
    const resumo = janela.getByRole('status')
    await expect(resumo).toContainText('1 local será criado.')
    await expect(resumo).toContainText('1 já existe (mesmo nome e posição) e fica de fora.')
    await expect(resumo).toContainText('Os prints não vêm junto')
    await expect(resumo).toContainText('1 sequência de etapas vem junto.')
    await janela.getByRole('button', { name: 'Importar 1 local' }).click()

    await expect(janela).toBeHidden()
    await expect(dados.getByRole('status')).toHaveText('1 local importado.')
    await expect(page.locator('.pino-local[title="Posto da praia"]')).toBeVisible()
    await expect(page.locator('.pino-local')).toHaveCount(2)
    expect(banco.criados.at(-1)).toEqual({
      nome: 'Posto da praia',
      categoria_id: 'veiculo',
      classe_id: null,
      regiao: 'Vice City',
      itens: [],
      detalhes: null,
      status: 'confirmado',
      x: 0.55,
      y: 0.6,
      area: AREA,
      caracteristicas: CARACTERISTICAS,
    })
    await expect(page.locator('path.area-circulo')).toHaveCount(1)
    expect(banco.pedidos).toContain('etapas seq-letal: existente-2, novo-1')
    await dados.getByRole('button', { name: 'Fechar' }).click()
    await page.locator('.pino-local[title="Posto da praia"]').click()
    await expect(page.getByRole('list', { name: 'Etapas' })).toHaveText(
      'Letal por Natureza · 2 de 2',
    )
  })

  test('importar o texto do "Copiar dados" do protótipo ("a-confirmar" vira "a_confirmar")', async ({
    page,
  }) => {
    const banco = await bancoFalso(page, { locais: [] })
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
    await expect(page.locator('.pino-local[title="Rádio pirata"]')).toBeVisible()
    await expect((await abrirSemPosicao(page, 1)).getByRole('button')).toContainText(
      'Ilha do farol',
    )
    expect(
      banco.criados.map((local) => [local['nome'], local['status'], local['categoria_id']]),
    ).toEqual([
      ['Rádio pirata', 'a_confirmar', 'outro'], // "segredo" não está nas categorias do teste
      ['Ilha do farol', 'confirmado', 'outro'],
    ])
  })
})
