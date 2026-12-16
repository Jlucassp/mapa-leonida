// Banco e Storage falsos dos testes ponta a ponta: cada teste responde no lugar do Supabase.
import type { Page } from '@playwright/test'
import { SUPABASE_FALSO } from './suporte.ts'

export type Linha = Record<string, unknown>

export const DONO = '11111111-1111-1111-1111-111111111111'

export const CATEGORIAS = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos de destaque', cor: '#2a7de1', icone: 'carro', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 12 },
]

/**
 * Algumas das classes de veículos da migração (US-18), com a ordem de lá: as de cima e, com
 * `pai_id`, as subclasses (#79).
 */
const veiculo = (id: string, nome: string, ordem: number, pai_id: string | null = null) => ({
  id,
  categoria_id: 'veiculo',
  pai_id,
  grupo: null,
  nome,
  ordem,
  icone: null,
})
export const CLASSES = [
  veiculo('carros', 'Carros', 1),
  veiculo('coupe', 'Coupés', 1, 'carros'),
  veiculo('sedan', 'Sedans', 5, 'carros'),
  veiculo('aeronave', 'Aeronaves', 4),
  veiculo('veiculos-de-servico', 'Serviço', 5),
  veiculo('caminhao', 'Caminhões', 1, 'veiculos-de-servico'),
  veiculo('distintos', 'Distintos', 6),
  veiculo('retro', 'Retrôs', 11, 'distintos'),
]

export const POSTO = {
  id: 'existente-1',
  owner_id: DONO,
  nome: 'Posto da praia',
  categoria_id: 'veiculo',
  classe_id: null as string | null,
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

/** A linha da live (US-17): a chave do link e o local que está na live. */
export type Live = { chave: string; local_id: string | null }

/** Uma chave de link da live (um uuid): a primeira é a que já existe nos testes. */
export function chaveFalsa(numero: number): string {
  return `00000000-0000-4000-8000-${String(numero).padStart(12, '0')}`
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
 * Banco falso: categorias e classes; locais (listar, criar, alterar, excluir); prints (listar, criar,
 * apagar); no Storage, enviar, assinar, baixar, listar e apagar arquivos; a live (a linha de
 * `sobreposicoes` e as funções `nova_chave_da_live` e `local_na_live`). Devolve o que o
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
    live = null as Live | null,
  } = {},
) {
  const criados: Linha[] = []
  const alterados: { id: string | undefined; corpo: Linha }[] = []
  const exclusao: string[] = []
  const pedidos: string[] = []
  const linhasDosPrints = [...prints]
  const arquivos = new Map<string, { corpo: Buffer; tipo: string }>()
  const estadoDaLive = { linha: live, chavesCriadas: 0 }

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
  await page.route(`${SUPABASE_FALSO}/rest/v1/classes**`, (rota) => rota.fulfill({ json: CLASSES }))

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

  await page.route(`${SUPABASE_FALSO}/rest/v1/sobreposicoes**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') {
      return rota.fulfill({ json: estadoDaLive.linha ? [estadoDaLive.linha] : [] })
    }
    if (pedido.method() === 'PATCH' && estadoDaLive.linha) {
      const corpo = pedido.postDataJSON() as { local_id: string | null }
      pedidos.push(`live ${corpo.local_id ?? 'nenhum'}`)
      estadoDaLive.linha = { ...estadoDaLive.linha, local_id: corpo.local_id }
      return rota.fulfill({ json: estadoDaLive.linha })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  // Criar ou trocar a chave: a do link antigo para de valer; o local da live fica.
  await page.route(`${SUPABASE_FALSO}/rest/v1/rpc/nova_chave_da_live`, async (rota) => {
    estadoDaLive.chavesCriadas += 1
    const chave = chaveFalsa(100 + estadoDaLive.chavesCriadas)
    pedidos.push(`nova chave ${chave}`)
    estadoDaLive.linha = { chave, local_id: estadoDaLive.linha?.local_id ?? null }
    return rota.fulfill({ json: chave })
  })

  // O que a página no OBS lê, sem login, com a chave do link (como a função do banco).
  await page.route(`${SUPABASE_FALSO}/rest/v1/rpc/local_na_live`, async (rota) => {
    const { chave } = rota.request().postDataJSON() as { chave: string }
    const linha = estadoDaLive.linha
    if (!linha || linha.chave !== chave) return rota.fulfill({ json: null })
    const local = locais.find((candidato) => candidato['id'] === linha.local_id)
    if (!local) return rota.fulfill({ json: { local: null } })
    const tipo = CATEGORIAS.find((categoria) => categoria.id === local['categoria_id'])
    return rota.fulfill({
      json: {
        local: {
          nome: local['nome'],
          regiao: local['regiao'],
          itens: local['itens'],
          x: local['x'],
          y: local['y'],
          tipo: { nome: tipo?.nome, cor: tipo?.cor, icone: tipo?.icone },
        },
      },
    })
  })

  return { criados, alterados, exclusao, pedidos, linhasDosPrints, arquivos, estadoDaLive }
}

export async function tocarNoMeioDoMapa(page: Page) {
  const caixa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
}
