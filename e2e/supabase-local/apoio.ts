// Apoio aos testes contra o Supabase local (playwright.supabase-local.config.ts): login,
// banco, Storage e regras (RLS) de verdade, como na produção. Cada teste cria as próprias
// contas, com e-mails únicos. O mapa é aberto (US-22): todos veem todos os locais, então
// cada teste começa com o banco sem locais nem sugestões (um teste por vez).
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import type { BrowserContext, Page, Request as Pedido } from '@playwright/test'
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
  /** Envia um arquivo para um bucket (o dos prints, se não disser). */
  enviarArquivo: (caminho: string, corpo: Buffer, tipo: string, bucket?: string) => Promise<void>
  /** Nomes dos arquivos de uma pasta de um bucket (o dos prints, se não disser). */
  listarArquivos: (pasta: string, bucket?: string) => Promise<string[]>
  /** Status da resposta de um pedido direto à API com o login desta conta (sem lançar erro). */
  statusDe: (caminho: string, opcoes?: { method?: string; corpo?: Linha }) => Promise<number>
}

/** O Postgres do Supabase local: `supabase_db_<project_id>` (supabase/config.jsonc). */
const CONTAINER_DO_BANCO = 'supabase_db_mapa-leonida'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * Roda um SQL no banco local como o dono do banco, como o João faz no SQL Editor. Pelo
 * Docker, e não pela chave secreta: ela não entra nos testes nem no navegador.
 */
function sqlNoBanco(sql: string): void {
  execFileSync(
    'docker',
    [
      'exec',
      CONTAINER_DO_BANCO,
      'psql',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-q',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
}

/** Marca a conta como admin (docs/10: o João marca a dele no SQL Editor). */
export function tornarAdmin(conta: Pick<Conta, 'id'>): void {
  if (!UUID.test(conta.id)) throw new Error(`Id de conta inválido: ${conta.id}`)
  sqlNoBanco(`insert into public.admins (user_id) values ('${conta.id}') on conflict do nothing`)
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
    enviarArquivo: async (caminho, corpo, tipo, bucket = 'prints') => {
      await pedir(`/storage/v1/object/${bucket}/${caminho}`, {
        method: 'POST',
        headers: { 'content-type': tipo },
        body: new Uint8Array(corpo),
      })
    },
    statusDe: async (caminho, { method = 'GET', corpo } = {}) => {
      const resposta = await fetch(`${supabaseUrl}${caminho}`, {
        method,
        headers: {
          apikey: chavePublica,
          authorization: `Bearer ${sessao.access_token}`,
          ...json,
          prefer: 'return=representation',
        },
        body: corpo ? JSON.stringify(corpo) : undefined,
      })
      return resposta.status
    },
    listarArquivos: async (pasta, bucket = 'prints') => {
      const itens = (await (
        await pedir(`/storage/v1/object/list/${bucket}`, {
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
  /**
   * Cria uma conta nova direto na API de login: admin (o padrão, quem cadastra os locais) ou
   * usuário padrão (só sugere).
   */
  novaConta: (papel?: 'admin' | 'usuario') => Promise<Conta>
  /** Deixa a página logada com a conta, como quem já entrou antes neste navegador. */
  entrarComo: (conta: Conta) => Promise<void>
  /**
   * Outra página, noutro navegador (contexto), já logada com a conta: para ver o mesmo mapa
   * como outra pessoa no mesmo teste (o usuário sugere; o admin aprova).
   */
  paginaDe: (conta: Conta) => Promise<Page>
  /** A conta logada na página (depois de entrar pelo link do e-mail, por exemplo). */
  contaDaPagina: () => Promise<Conta>
  /** Espera o e-mail com o link de acesso chegar ao Mailpit e devolve o link. */
  linkDoEmail: (email: string) => Promise<string>
  /** Reprova o teste se algum pedido ao Supabase der erro (4xx, 5xx ou sem resposta). */
  semErrosDoSupabase: void
  /** Antes de cada teste: o banco sem locais, sugestões nem etapas (o mapa é de todos). */
  bancoSemLocais: void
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
    await usar(async (papel = 'admin') => {
      const resposta = await fetch(`${supabaseUrl}/auth/v1/signup`, {
        method: 'POST',
        headers: { apikey: chavePublica, 'content-type': 'application/json' },
        body: JSON.stringify({ email: emailNovo(), password: randomUUID() }),
      })
      if (!resposta.ok) {
        throw new Error(`Não deu para criar a conta (${resposta.status}): ${await resposta.text()}`)
      }
      const conta = contaDe(supabaseUrl, chavePublica, (await resposta.json()) as Sessao)
      if (papel === 'admin') tornarAdmin(conta)
      return conta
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

  paginaDe: async ({ browser, baseURL, supabaseUrl }, usar) => {
    const contextos: BrowserContext[] = []
    await usar(async (conta) => {
      const contexto = await browser.newContext({
        baseURL,
        permissions: ['local-network-access'],
      })
      contextos.push(contexto)
      await contexto.addInitScript(([chave, valor]) => window.localStorage.setItem(chave, valor), [
        chaveDaSessao(supabaseUrl),
        JSON.stringify(conta.sessao),
      ] as const)
      return contexto.newPage()
    })
    for (const contexto of contextos) await contexto.close()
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

  bancoSemLocais: [
    // O Playwright pede o objeto das fixtures desestruturado, mesmo sem usar nenhuma.
    // eslint-disable-next-line no-empty-pattern
    async ({}, usar) => {
      // Em cascata: prints, pautas, "já peguei", o local da live e as etapas (#95). Os
      // arquivos ficam no Storage, em pastas que nenhum outro teste usa.
      sqlNoBanco(
        'delete from public.sugestoes; delete from public.locais; delete from public.sequencias;',
      )
      await usar()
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
