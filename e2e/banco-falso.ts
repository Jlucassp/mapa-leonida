// Banco e Storage falsos dos testes ponta a ponta: cada teste responde no lugar do Supabase.
import type { Page } from '@playwright/test'
import { SUPABASE_FALSO } from './suporte.ts'

export type Linha = Record<string, unknown>

export const DONO = '11111111-1111-1111-1111-111111111111'

export const CATEGORIAS = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'crosshair', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'car', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]

export const POSTO = {
  id: 'existente-1',
  owner_id: DONO,
  nome: 'Posto da praia',
  categoria_id: 'veiculo',
  regiao: 'Vice City',
  itens: [] as string[],
  detalhes: null,
  pauta: null,
  status: 'confirmado',
  coletado: false,
  x: 0.55,
  y: 0.6,
  criado_em: '2026-12-01T10:00:00Z',
  atualizado_em: '2026-12-01T10:00:00Z',
}

export const MIRANTE = {
  ...POSTO,
  id: 'existente-2',
  nome: 'Mirante',
  categoria_id: 'outro',
  regiao: 'Norte',
  itens: ['Pacote escondido'],
  coletado: true,
  x: 0.45,
  y: 0.4,
}

/** Um print que já existe no banco (a imagem servida é um PNG de 1 × 1). */
export function printExistente(localId: string, numero: number): Linha {
  return {
    id: `print-${localId}-${numero}`,
    local_id: localId,
    owner_id: DONO,
    caminho: `${DONO}/${localId}/p${numero}.webp`,
    largura: 1920,
    altura: 1080,
    ordem: numero - 1,
    criado_em: '2026-12-01T10:00:00Z',
  }
}

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

/** `?id=eq.<id>` (o que o supabase-js manda para `.eq('id', …)`) → `<id>`. */
function filtro(url: string, coluna: string): string | undefined {
  return new URL(url).searchParams.get(coluna)?.replace(/^eq\./, '')
}

/**
 * Banco falso: categorias; locais (listar, criar, alterar, excluir); prints (listar, criar,
 * apagar); no Storage, enviar, assinar, baixar, listar e apagar arquivos. Devolve o que o
 * app mandou e a ordem dos pedidos (`pedidos`), para conferir quem vem antes.
 */
export async function bancoFalso(
  page: Page,
  {
    falharAoCriar = false,
    falharAoAlterar = false,
    falharAoApagarArquivos = false,
    falharAoGravarPrint = false,
    locais = [POSTO] as Linha[],
    prints = [] as Linha[],
    arquivosDosPrints = [] as string[],
  } = {},
) {
  const criados: Linha[] = []
  const alterados: { id: string | undefined; corpo: Linha }[] = []
  const exclusao: string[] = []
  const pedidos: string[] = []
  const linhasDosPrints = [...prints]
  const arquivos = new Map<string, { corpo: Buffer; tipo: string }>()

  await page.route(`${SUPABASE_FALSO}/storage/v1/object/**`, async (rota) => {
    const pedido = rota.request()
    const caminhoDaUrl = new URL(pedido.url()).pathname.replace('/storage/v1/object', '')

    // Baixar pela URL assinada: devolve o que foi enviado (ou um PNG para os que já existiam).
    if (pedido.method() === 'GET' && caminhoDaUrl.startsWith('/sign/prints/')) {
      const caminho = decodeURIComponent(caminhoDaUrl.slice('/sign/prints/'.length))
      const arquivo = arquivos.get(caminho)
      return rota.fulfill({
        body: arquivo?.corpo ?? PNG_1X1,
        contentType: arquivo?.tipo ?? 'image/png',
      })
    }
    // Enviar: o corpo é o próprio arquivo.
    if (pedido.method() === 'POST' && caminhoDaUrl.startsWith('/prints/')) {
      const caminho = decodeURIComponent(caminhoDaUrl.slice('/prints/'.length))
      const tipo = (await pedido.headerValue('content-type')) ?? ''
      arquivos.set(caminho, { corpo: pedido.postDataBuffer() ?? Buffer.alloc(0), tipo })
      pedidos.push(`enviar arquivo ${caminho}`)
      return rota.fulfill({ json: { Id: caminho, Key: `prints/${caminho}` } })
    }

    const corpo = (pedido.postDataJSON() ?? {}) as {
      prefix?: string
      prefixes?: string[]
      paths?: string[]
    }
    if (caminhoDaUrl === '/sign/prints') {
      return rota.fulfill({
        json: (corpo.paths ?? []).map((caminho) => ({
          path: caminho,
          signedURL: `/object/sign/prints/${caminho}?token=falso`,
          error: null,
        })),
      })
    }
    if (caminhoDaUrl === '/list/prints') {
      exclusao.push(`listar ${corpo.prefix}`)
      return rota.fulfill({
        json: arquivosDosPrints.map((nome) => ({ name: nome, id: `id-${nome}`, metadata: {} })),
      })
    }
    if (pedido.method() === 'DELETE' && caminhoDaUrl === '/prints') {
      if (falharAoApagarArquivos) return rota.abort('internetdisconnected')
      for (const caminho of corpo.prefixes ?? []) arquivos.delete(caminho)
      exclusao.push(`apagar ${corpo.prefixes?.join(', ')}`)
      pedidos.push(`apagar arquivo ${corpo.prefixes?.join(', ')}`)
      return rota.fulfill({ json: (corpo.prefixes ?? []).map((nome) => ({ name: nome })) })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  await page.route(`${SUPABASE_FALSO}/rest/v1/categorias**`, (rota) =>
    rota.fulfill({ json: CATEGORIAS }),
  )

  await page.route(`${SUPABASE_FALSO}/rest/v1/prints**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') {
      // Com ?local_id=eq.…: os de um local (detalhe); sem: todos (exportar).
      const localId = filtro(pedido.url(), 'local_id')
      const doLocal = linhasDosPrints
        .filter((linha) => localId === undefined || linha['local_id'] === localId)
        .sort((a, b) => Number(a['ordem']) - Number(b['ordem']))
      return rota.fulfill({ json: doLocal })
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha
      pedidos.push(`gravar print ordem ${String(corpo['ordem'])}`)
      if (falharAoGravarPrint) return rota.abort('internetdisconnected')
      const linha = {
        id: `print-novo-${linhasDosPrints.length + 1}`,
        owner_id: DONO,
        criado_em: '2026-12-01T12:00:00Z',
        ...corpo,
      }
      linhasDosPrints.push(linha)
      return rota.fulfill({ status: 201, json: linha })
    }
    if (pedido.method() === 'DELETE') {
      const id = filtro(pedido.url(), 'id')
      pedidos.push(`apagar linha ${id}`)
      const indice = linhasDosPrints.findIndex((linha) => linha['id'] === id)
      if (indice >= 0) linhasDosPrints.splice(indice, 1)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  await page.route(`${SUPABASE_FALSO}/rest/v1/locais**`, async (rota) => {
    const metodo = rota.request().method()
    if (metodo === 'GET') return rota.fulfill({ json: locais })
    if (metodo === 'PATCH') {
      if (falharAoAlterar) {
        await new Promise((pronto) => setTimeout(pronto, 400)) // dá tempo de ver o otimista
        return rota.abort('internetdisconnected')
      }
      const id = filtro(rota.request().url(), 'id')
      const corpo = rota.request().postDataJSON() as Linha
      alterados.push({ id, corpo })
      pedidos.push(`alterar local ${id}`)
      const atual = locais.find((local) => local['id'] === id)
      return rota.fulfill({ json: { ...atual, ...corpo, atualizado_em: '2026-12-01T13:00:00Z' } })
    }
    if (metodo === 'DELETE') {
      exclusao.push(`excluir ${filtro(rota.request().url(), 'id')}`)
      return rota.fulfill({ status: 204 })
    }
    if (falharAoCriar) return rota.abort('internetdisconnected')
    // Um local (cadastro) ou vários de uma vez (importar).
    const corpo = rota.request().postDataJSON() as Linha | Linha[]
    const linhas = (Array.isArray(corpo) ? corpo : [corpo]).map((linha) => {
      criados.push(linha)
      pedidos.push(`criar local novo-${criados.length}`)
      return {
        id: `novo-${criados.length}`,
        owner_id: DONO,
        criado_em: '2026-12-01T12:00:00Z',
        atualizado_em: '2026-12-01T12:00:00Z',
        ...linha,
      }
    })
    return rota.fulfill({ status: 201, json: Array.isArray(corpo) ? linhas : linhas[0] })
  })

  return { criados, alterados, exclusao, pedidos, linhasDosPrints, arquivos }
}

export async function tocarNoMeioDoMapa(page: Page) {
  const caixa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
}
