import { abrirDoMenu } from '../suporte.ts'
import { expect, test } from './apoio.ts'

// E2E-15 contra o Supabase local (US-17, ADR-0008): criar o link da live, pôr um local na
// live e abrir a sobreposição do OBS, que lê o banco sem login, só com a chave do link. A
// pauta e o "como chegar" não saem do banco; trocar o link derruba o antigo. A janela "Na live
// (OBS)" abre pelo menu da barra lateral (#81).

test.describe('na live no Supabase local (US-17)', () => {
  test('E2E-15: o link do OBS mostra o local da live, sem login e sem a pauta', async ({
    page,
    novaConta,
    entrarComo,
    supabaseUrl,
    chavePublica,
  }) => {
    const conta = await novaConta()
    const [local] = await conta.inserir('locais', {
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      regiao: 'Vice City',
      itens: ['Colete', 'Pistola'],
      detalhes: 'Entrar pelos fundos',
      x: 0.55,
      y: 0.6,
    })
    if (!local) throw new Error('O local não foi criado.')
    await conta.inserir('pautas', { local_id: local['id'], texto: 'Vídeo secreto: tudo do porto' })
    await entrarComo(conta)
    await page.goto('/')

    // Criar o link e pôr o galpão na live.
    let secao = await abrirDoMenu(page, 'Na live (OBS)')
    await secao.getByRole('button', { name: 'Criar link para o OBS' }).click()
    await expect(secao.getByRole('status')).toContainText('Link criado.')
    const link = await secao.getByLabel('Link para o OBS').inputValue()
    expect(link).toMatch(/\/obs\.html#chave=[0-9a-f-]{36}$/)
    await secao.getByRole('button', { name: 'Fechar' }).click()
    await page.locator('.pino-local[title="Galpão do porto"]').click()
    const cartaoDoApp = page.getByRole('article', { name: 'Galpão do porto' })
    const mostrar = cartaoDoApp.getByRole('button', { name: 'Mostrar na live' })
    await mostrar.click()
    await expect(mostrar).toHaveAttribute('aria-pressed', 'true')
    await expect(cartaoDoApp.getByRole('status')).toContainText('Na live')

    // No banco: a linha da conta, com o galpão (a chave saiu do banco, não do navegador).
    const chave = link.split('#chave=')[1]
    expect(await conta.ler('sobreposicoes', 'select=chave,local_id')).toEqual([
      { chave, local_id: local['id'] },
    ])

    // Sem login (só a chave pública): a tabela fica fechada, e a função devolve só o que a
    // sobreposição mostra, sem pauta nem "como chegar".
    const anonimo = { apikey: chavePublica, 'content-type': 'application/json' }
    const tabela = await fetch(`${supabaseUrl}/rest/v1/sobreposicoes?select=*`, {
      headers: anonimo,
    })
    expect(tabela.status).toBe(401)
    const funcao = await fetch(`${supabaseUrl}/rest/v1/rpc/local_na_live`, {
      method: 'POST',
      headers: anonimo,
      body: JSON.stringify({ chave }),
    })
    expect(await funcao.json()).toEqual({
      local: {
        nome: 'Galpão do porto',
        regiao: 'Vice City',
        itens: ['Colete', 'Pistola'],
        x: 0.55,
        y: 0.6,
        tipo: { nome: 'Armas', cor: '#e4572e', icone: 'pistola' },
      },
    })

    // A página do OBS, no mesmo navegador: pergunta sem o login da conta (a chave basta).
    const pergunta = page.waitForRequest(/\/rest\/v1\/rpc\/local_na_live/)
    await page.goto(link)
    const cabecalhos = (await pergunta).headers()
    expect(cabecalhos['authorization'] ?? '').not.toContain(conta.sessao.access_token)
    const cartao = page.getByRole('article')
    await expect(cartao.getByRole('heading', { level: 1 })).toHaveText('Galpão do porto')
    await expect(cartao).toContainText('Armas · Vice City')
    await expect(cartao.getByRole('list', { name: 'O que tem aqui' })).toContainText('Pistola')
    await expect(page.locator('img[src*="/tiles/"]').first()).toBeVisible()
    await expect(page.locator('body')).not.toContainText('Vídeo secreto')
    await expect(page.locator('body')).not.toContainText('Entrar pelos fundos')

    // Trocar o link no app: o antigo passa a avisar; o novo mostra o mesmo local.
    await page.goto('/')
    secao = await abrirDoMenu(page, 'Na live (OBS)')
    await secao.getByRole('button', { name: 'Trocar link' }).click()
    await expect(secao.getByRole('status')).toContainText('Link trocado')
    const novo = await secao.getByLabel('Link para o OBS').inputValue()
    expect(novo).not.toBe(link)
    await page.goto(link)
    await expect(page.getByRole('alert')).toContainText('Este link não vale mais')
    await page.goto(novo)
    await expect(page.getByRole('article').getByRole('heading', { level: 1 })).toHaveText(
      'Galpão do porto',
    )
  })
})
