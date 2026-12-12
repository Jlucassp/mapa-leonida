// Apoio aos testes contra o Supabase local (playwright.supabase-local.config.ts): login,
// banco, Storage e regras (RLS) de verdade, como na produção. Cada teste cria a própria
// conta, com um e-mail único: um teste não vê os locais do outro, e nada precisa ser apagado
// no fim (`npm run db:reset` limpa o banco local, se quiser).
import { randomUUID } from 'node:crypto'
import type { Page, Request as Pedido } from '@playwright/test'
import { expect, test as base } from '../csp.ts'

export { expect }

/** Opções que o playwright.supabase-local.config.ts lê do `supabase status`. */
export type OpcoesDoSupabaseLocal = { chavePublica: string; mailpitUrl: string }

export type Linha = Record<string, unknown>

/** A sessão que o login devolve e o cliente do Supabase guarda no navegador. */
type Sessao = { access_token: string; user: { id: string; email?: string } } & Linha

/** Uma conta do Supabase local e o que ela pede direto à API, com o login dela (e a RLS). */
export type Conta = {
  id: string
  email: string
  sessao: Sessao
  /** Linhas de uma tabela que esta conta enxerga; `consulta` no formato do PostgREST. */
  ler: (tabela: string, consulta?: string) => Promise<Linha[]>
  /** Cria linhas como esta conta e devolve o que o banco gravou. */
  inserir: (tabela: string, linhas: Linha | Linha[]) => Promise<Linha[]>
  /** Envia um arquivo para o bucket dos prints. */
  enviarArquivo: (caminho: string, corpo: Buffer, tipo: string) => Promise<void>
  /** Nomes dos arquivos de uma pasta do bucket dos prints. */
  listarArquivos: (pasta: string) => Promise<string[]>
}

/** Um e-mail que ainda não tem conta. */
export function emailNovo(): string {
  return `e2e-${randomUUID()}@exemplo.test`
}

/** Onde o cliente do Supabase guarda a sessão: sb-<primeira parte do endereço>-auth-token. */
function chaveDaSessao(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
}

function contaDe(supabaseUrl: string, chavePublica: string, sessao: Sessao): Conta {
  type Opcoes = {
    method?: string
    headers?: Record<string, string>
    body?: string | Uint8Array<ArrayBuffer>
  }
  async function pedir(caminho: string, { method = 'GET', headers, body }: Opcoes = {}) {
    const resposta = await fetch(`${supabaseUrl}${caminho}`, {
      method,
      headers: { apikey: chavePublica, authorization: `Bearer ${sessao.access_token}`, ...headers },
      body,
    })
    if (!resposta.ok) {
      throw new Error(`${method} ${caminho} → ${resposta.status}: ${await resposta.text()}`)
    }
    return resposta
  }
  const json = { 'content-type': 'application/json' }

  return {
    id: sessao.user.id,
    email: sessao.user.email ?? '',
    sessao,
    ler: async (tabela, consulta = 'select=*&order=criado_em') =>
      (await (await pedir(`/rest/v1/${tabela}?${consulta}`)).json()) as Linha[],
    inserir: async (tabela, linhas) =>
      (await (
        await pedir(`/rest/v1/${tabela}`, {
          method: 'POST',
          headers: { ...json, prefer: 'return=representation' },
          body: JSON.stringify(linhas),
        })
      ).json()) as Linha[],
    enviarArquivo: async (caminho, corpo, tipo) => {
      await pedir(`/storage/v1/object/prints/${caminho}`, {
        method: 'POST',
        headers: { 'content-type': tipo },
        body: new Uint8Array(corpo),
      })
    },
    listarArquivos: async (pasta) => {
      const itens = (await (
        await pedir('/storage/v1/object/list/prints', {
          method: 'POST',
          headers: json,
          body: JSON.stringify({ prefix: pasta, limit: 100 }),
        })
      ).json()) as { name: string; id: string | null }[]
      return itens.filter((item) => item.id !== null).map((item) => item.name) // pastas: sem id
    },
  }
}

type Fixtures = {
  /** Cria uma conta nova direto na API de login. */
  novaConta: () => Promise<Conta>
  /** Deixa a página logada com a conta, como quem já entrou antes neste navegador. */
  entrarComo: (conta: Conta) => Promise<void>
  /** A conta logada na página (depois de entrar pelo link do e-mail, por exemplo). */
  contaDaPagina: () => Promise<Conta>
  /** Espera o e-mail com o link de acesso chegar ao Mailpit e devolve o link. */
  linkDoEmail: (email: string) => Promise<string>
  /** Reprova o teste se algum pedido ao Supabase der erro (4xx, 5xx ou sem resposta). */
  semErrosDoSupabase: void
}

// O parâmetro que entrega a fixture se chama `usar`: com o nome `use`, a regra dos hooks do
// React (eslint) o confunde com o `use` do React.
export const test = base.extend<OpcoesDoSupabaseLocal & Fixtures>({
  chavePublica: ['', { option: true }],
  mailpitUrl: ['', { option: true }],

  novaConta: async ({ supabaseUrl, chavePublica }, usar) => {
    if (!chavePublica) throw new Error('Rode estes testes com `npm run test:e2e:supabase`.')
    // Com senha só para criar a conta rápido. O app entra pelo link do e-mail (o E2E-02 faz
    // esse caminho inteiro) ou pelo GitHub; a sessão é a mesma.
    await usar(async () => {
      const resposta = await fetch(`${supabaseUrl}/auth/v1/signup`, {
        method: 'POST',
        headers: { apikey: chavePublica, 'content-type': 'application/json' },
        body: JSON.stringify({ email: emailNovo(), password: randomUUID() }),
      })
      if (!resposta.ok) {
        throw new Error(`Não deu para criar a conta (${resposta.status}): ${await resposta.text()}`)
      }
      return contaDe(supabaseUrl, chavePublica, (await resposta.json()) as Sessao)
    })
  },

  entrarComo: async ({ page, supabaseUrl }, usar) => {
    await usar(async (conta) => {
      // Só se não houver sessão: ao recarregar, fica a que o cliente guardou (renovada ou não).
      await page.addInitScript(
        ([chave, valor]) => {
          if (!window.localStorage.getItem(chave)) window.localStorage.setItem(chave, valor)
        },
        [chaveDaSessao(supabaseUrl), JSON.stringify(conta.sessao)] as const,
      )
    })
  },

  contaDaPagina: async ({ page, supabaseUrl, chavePublica }, usar) => {
    await usar(async () => {
      const salva = await page.evaluate(
        (chave) => window.localStorage.getItem(chave),
        chaveDaSessao(supabaseUrl),
      )
      if (!salva) throw new Error('A página não está logada.')
      return contaDe(supabaseUrl, chavePublica, JSON.parse(salva) as Sessao)
    })
  },

  linkDoEmail: async ({ mailpitUrl }, usar) => {
    const lerJson = async <T>(caminho: string) =>
      (await (await fetch(`${mailpitUrl}/api/v1${caminho}`)).json()) as T
    await usar(async (email) => {
      let link: string | undefined
      await expect
        .poll(
          async () => {
            const busca = await lerJson<{ messages: { ID: string }[] }>(
              `/search?query=${encodeURIComponent(`to:"${email}"`)}`,
            )
            const id = busca.messages[0]?.ID
            if (!id) return undefined
            const mensagem = await lerJson<{ Text: string }>(`/message/${id}`)
            link = /https?:\/\/\S+\/auth\/v1\/verify\?[^\s)]+/.exec(mensagem.Text)?.[0]
            return link
          },
          { message: `O e-mail com o link para ${email} não chegou ao Mailpit (${mailpitUrl}).` },
        )
        .toBeDefined()
      if (!link) throw new Error('E-mail sem o link de acesso.')
      return link
    })
  },

  semErrosDoSupabase: [
    async ({ page, supabaseUrl }, usar) => {
      const origem = new URL(supabaseUrl).origin
      const erros: string[] = []
      const descrever = (pedido: Pedido) => `${pedido.method()} ${new URL(pedido.url()).pathname}`
      page.on('response', (resposta) => {
        if (resposta.url().startsWith(origem) && resposta.status() >= 400) {
          erros.push(`${descrever(resposta.request())} → ${resposta.status()}`)
        }
      })
      page.on('requestfailed', (pedido) => {
        const falha = pedido.failure()?.errorText ?? ''
        // ERR_ABORTED: o navegador desistiu (a página mudou ou a imagem saiu da tela).
        if (pedido.url().startsWith(origem) && !falha.includes('ERR_ABORTED')) {
          erros.push(`${descrever(pedido)} → ${falha}`)
        }
      })
      await usar()
      expect(erros, 'Algum pedido ao Supabase local deu erro.').toEqual([])
    },
    { auto: true },
  ],
})

/** Toca no mapa a `dx`, `dy` pixels do centro. */
export async function tocarNoMapa(page: Page, dx = 0, dy = 0) {
  const caixa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2 + dx, caixa.y + caixa.height / 2 + dy)
}
