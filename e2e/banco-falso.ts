// Banco e Storage falsos dos testes ponta a ponta: cada teste responde no lugar do Supabase.
import type { Page } from '@playwright/test'
import { SUPABASE_FALSO } from './suporte.ts'

export type Linha = Record<string, unknown>

/** Quem entrou nos testes (a sessão falsa de suporte.ts) e, por padrão, o admin. */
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
  /** A área em volta do pino (US-25): o formato de `locais.area`. */
  area: null as Linha | null,
  /** As características (US-28, #97): o formato de `locais.caracteristicas`. */
  caracteristicas: [] as Linha[],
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

/** Uma sugestão que já existe no banco (US-22): por padrão, uma mudança no Posto. */
export function sugestaoExistente(campos: Linha = {}): Linha {
  return {
    id: 'sugestao-1',
    autor_id: '22222222-2222-2222-2222-222222222222',
    tipo: 'mudanca',
    local_id: POSTO.id,
    dados: {
      nome: POSTO.nome,
      categoria_id: POSTO.categoria_id,
      classe_id: null,
      regiao: POSTO.regiao,
      itens: ['Moto escondida'],
      detalhes: null,
      status: 'confirmado',
    },
    texto: null,
    situacao: 'aguardando',
    criado_em: '2026-12-15T12:00:00Z',
    atualizado_em: '2026-12-15T12:00:00Z',
    ...campos,
  }
}

/** Um print de uma sugestão (bucket privado "sugestoes"). */
export function printSugerido(sugestao: Linha, numero: number): Linha {
  return {
    id: `print-sugerido-${String(sugestao['id'])}-${numero}`,
    sugestao_id: sugestao['id'],
    autor_id: sugestao['autor_id'],
    caminho: `${String(sugestao['autor_id'])}/${String(sugestao['id'])}/s${numero}.webp`,
    largura: 1920,
    altura: 1080,
    ordem: numero - 1,
    criado_em: '2026-12-15T12:00:00Z',
  }
}

/** A linha de `locais` como o banco devolve: a pauta e o "já peguei" têm tabelas próprias. */
function comoNoBanco(local: Linha): Linha {
  const linha = { ...local }
  delete linha['pauta']
  delete linha['coletado']
  return linha
}

type Arquivo = { corpo: Buffer; tipo: string }

/**
 * Banco falso: categorias e classes; locais (listar, criar, alterar, excluir); o "já peguei"
 * (`encontrados`) e as pautas, que nos dados dos testes vêm em `coletado` e `pauta` de cada
 * local; prints (listar, criar, apagar); as sugestões e os prints delas (US-22); no Storage,
 * enviar, assinar, baixar, listar e apagar arquivos dos dois buckets; a live (a linha de
 * `sobreposicoes` e as funções `nova_chave_da_live` e `local_na_live`); as sequências e as
 * etapas (#95: listar, criar a sequência, gravar a ordem com upsert, tirar a etapa, e a
 * sequência vazia some, como no banco); e `eh_admin`, que responde conforme o `papel`. Devolve o que o app mandou e a ordem dos pedidos (`pedidos`),
 * para conferir quem vem antes.
 */
export async function bancoFalso(
  page: Page,
  {
    papel = 'admin' as 'admin' | 'usuario',
    falharAoCriar = false,
    falharAoAlterar = false,
    falharAoApagarArquivos = false,
    falharAoGravarPrint = false,
    locais = [POSTO] as Linha[],
    prints = [] as Linha[],
    arquivosDosPrints = [] as string[],
    sugestoes = [] as Linha[],
    printsSugeridos = [] as Linha[],
    live = null as Live | null,
    sequencias = [] as Linha[],
    etapas = [] as Linha[],
  } = {},
) {
  const criados: Linha[] = []
  const alterados: { id: string | undefined; corpo: Linha }[] = []
  const exclusao: string[] = []
  const pedidos: string[] = []
  const linhasDosPrints = [...prints]
  const arquivos = new Map<string, Arquivo>()
  const arquivosDasSugestoes = new Map<string, Arquivo>()
  const estadoDaLive = { linha: live, chavesCriadas: 0 }
  const encontrados = new Set(
    locais.filter((local) => local['coletado'] === true).map((local) => String(local['id'])),
  )
  const pautas = new Map(
    locais.flatMap((local) =>
      typeof local['pauta'] === 'string' ? [[String(local['id']), local['pauta']] as const] : [],
    ),
  )
  const linhasDasSugestoes = [...sugestoes]
  const linhasDosPrintsSugeridos = [...printsSugeridos]
  const bucket = (nome: string) => (nome === 'sugestoes' ? arquivosDasSugestoes : arquivos)
  const linhasDasSequencias = [...sequencias]
  const linhasDasEtapas = [...etapas]

  await page.route(`${SUPABASE_FALSO}/storage/v1/object/**`, async (rota) => {
    const pedido = rota.request()
    const caminhoDaUrl = new URL(pedido.url()).pathname.replace('/storage/v1/object', '')
    const [, primeiro = '', segundo = ''] = caminhoDaUrl.split('/')
    const restoDepois = (prefixo: string) => decodeURIComponent(caminhoDaUrl.slice(prefixo.length))

    // Baixar pela URL assinada, ou direto (aprovar uma sugestão): devolve o que foi enviado
    // (ou um PNG para os que já existiam).
    if (pedido.method() === 'GET') {
      const assinada = primeiro === 'sign'
      const nome = assinada ? segundo : primeiro
      const caminho = restoDepois(assinada ? `/sign/${nome}/` : `/${nome}/`)
      const arquivo = bucket(nome).get(caminho)
      if (!assinada) pedidos.push(`baixar ${nome}/${caminho}`)
      return rota.fulfill({
        body: arquivo?.corpo ?? PNG_1X1,
        contentType: arquivo?.tipo ?? 'image/png',
      })
    }
    // Enviar: o corpo é o próprio arquivo.
    if (
      pedido.method() === 'POST' &&
      (primeiro === 'prints' || primeiro === 'sugestoes') &&
      segundo !== ''
    ) {
      const caminho = restoDepois(`/${primeiro}/`)
      const tipo = (await pedido.headerValue('content-type')) ?? ''
      bucket(primeiro).set(caminho, { corpo: pedido.postDataBuffer() ?? Buffer.alloc(0), tipo })
      pedidos.push(
        primeiro === 'prints' ? `enviar arquivo ${caminho}` : `enviar sugestoes/${caminho}`,
      )
      return rota.fulfill({ json: { Id: caminho, Key: `${primeiro}/${caminho}` } })
    }

    const corpo = (pedido.postDataJSON() ?? {}) as {
      prefix?: string
      prefixes?: string[]
      paths?: string[]
    }
    // Assinar um só (o print da live, #93): a página do OBS pede sem login.
    if (primeiro === 'sign' && segundo !== '' && caminhoDaUrl.startsWith(`/sign/${segundo}/`)) {
      const caminho = restoDepois(`/sign/${segundo}/`)
      pedidos.push(`assinar ${segundo}/${caminho}`)
      return rota.fulfill({ json: { signedURL: `/object/sign/${segundo}/${caminho}?token=falso` } })
    }
    if (primeiro === 'sign' && segundo !== '' && caminhoDaUrl === `/sign/${segundo}`) {
      return rota.fulfill({
        json: (corpo.paths ?? []).map((caminho) => ({
          path: caminho,
          signedURL: `/object/sign/${segundo}/${caminho}?token=falso`,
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
    if (pedido.method() === 'DELETE' && caminhoDaUrl === '/sugestoes') {
      for (const caminho of corpo.prefixes ?? []) arquivosDasSugestoes.delete(caminho)
      pedidos.push(`apagar sugestoes/${corpo.prefixes?.join(', ')}`)
      return rota.fulfill({ json: (corpo.prefixes ?? []).map((nome) => ({ name: nome })) })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  await page.route(`${SUPABASE_FALSO}/rest/v1/rpc/eh_admin`, (rota) =>
    rota.fulfill({ json: papel === 'admin' }),
  )

  // O "já peguei" de quem entrou (#80): `upsert` para marcar, `delete` para desmarcar.
  await page.route(`${SUPABASE_FALSO}/rest/v1/encontrados**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') {
      return rota.fulfill({ json: [...encontrados].map((local_id) => ({ local_id })) })
    }
    if (falharAoAlterar) {
      await new Promise((pronto) => setTimeout(pronto, 400)) // dá tempo de ver o otimista
      return rota.abort('internetdisconnected')
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha | Linha[]
      for (const linha of Array.isArray(corpo) ? corpo : [corpo]) {
        encontrados.add(String(linha['local_id']))
        pedidos.push(`encontrado ${String(linha['local_id'])}`)
      }
      return rota.fulfill({ status: 201, json: [] })
    }
    if (pedido.method() === 'DELETE') {
      const localId = filtro(pedido.url(), 'local_id') ?? ''
      encontrados.delete(localId)
      pedidos.push(`não encontrado ${localId}`)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  // As pautas (só do admin): `upsert` para salvar, `delete` para apagar.
  await page.route(`${SUPABASE_FALSO}/rest/v1/pautas**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') {
      if (papel !== 'admin') return rota.fulfill({ json: [] }) // a RLS não devolve nada
      return rota.fulfill({
        json: [...pautas].map(([local_id, texto]) => ({ local_id, texto })),
      })
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha | Linha[]
      for (const linha of Array.isArray(corpo) ? corpo : [corpo]) {
        pautas.set(String(linha['local_id']), String(linha['texto']))
        pedidos.push(`pauta ${String(linha['local_id'])}: ${String(linha['texto'])}`)
      }
      return rota.fulfill({ status: 201, json: [] })
    }
    if (pedido.method() === 'DELETE') {
      const localId = filtro(pedido.url(), 'local_id') ?? ''
      pautas.delete(localId)
      pedidos.push(`sem pauta ${localId}`)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  // As sugestões (US-22): o usuário manda; o admin aprova (PATCH), resolve ou recusa (DELETE).
  await page.route(`${SUPABASE_FALSO}/rest/v1/sugestoes**`, async (rota) => {
    const pedido = rota.request()
    const id = filtro(pedido.url(), 'id')
    if (pedido.method() === 'GET') {
      return rota.fulfill({
        json: [...linhasDasSugestoes].sort((a, b) =>
          String(b['criado_em']).localeCompare(String(a['criado_em'])),
        ),
      })
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha
      const linha: Linha = {
        id: `sugestao-nova-${linhasDasSugestoes.length + 1}`,
        autor_id: DONO,
        local_id: null,
        dados: null,
        texto: null,
        situacao: 'aguardando',
        criado_em: '2026-12-16T12:00:00Z',
        atualizado_em: '2026-12-16T12:00:00Z',
        ...corpo,
      }
      linhasDasSugestoes.push(linha)
      pedidos.push(`sugerir ${String(linha['tipo'])}`)
      return rota.fulfill({ status: 201, json: linha })
    }
    if (pedido.method() === 'PATCH') {
      const corpo = pedido.postDataJSON() as Linha
      const indice = linhasDasSugestoes.findIndex((linha) => linha['id'] === id)
      const linha = { ...linhasDasSugestoes[indice], ...corpo }
      if (indice >= 0) linhasDasSugestoes[indice] = linha
      pedidos.push(`sugestão ${id} ${String(corpo['situacao'])}`)
      return rota.fulfill({ json: [linha] })
    }
    if (pedido.method() === 'DELETE') {
      const indice = linhasDasSugestoes.findIndex((linha) => linha['id'] === id)
      if (indice >= 0) linhasDasSugestoes.splice(indice, 1)
      // Em cascata, como no banco: as linhas dos prints da sugestão saem junto.
      for (let i = linhasDosPrintsSugeridos.length - 1; i >= 0; i -= 1) {
        if (linhasDosPrintsSugeridos[i]?.['sugestao_id'] === id) {
          linhasDosPrintsSugeridos.splice(i, 1)
        }
      }
      pedidos.push(`recusar ${id}`)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  await page.route(`${SUPABASE_FALSO}/rest/v1/prints_sugeridos**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') {
      const sugestaoId = filtro(pedido.url(), 'sugestao_id')
      return rota.fulfill({
        json: linhasDosPrintsSugeridos
          .filter((linha) => sugestaoId === undefined || linha['sugestao_id'] === sugestaoId)
          .sort((a, b) => Number(a['ordem']) - Number(b['ordem'])),
      })
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha
      const linha = {
        id: `print-sugerido-novo-${linhasDosPrintsSugeridos.length + 1}`,
        autor_id: DONO,
        criado_em: '2026-12-16T12:00:00Z',
        ...corpo,
      }
      linhasDosPrintsSugeridos.push(linha)
      pedidos.push(`gravar print sugerido ordem ${String(corpo['ordem'])}`)
      return rota.fulfill({ status: 201, json: linha })
    }
    if (pedido.method() === 'DELETE') {
      const id = filtro(pedido.url(), 'id')
      const indice = linhasDosPrintsSugeridos.findIndex((linha) => linha['id'] === id)
      if (indice >= 0) linhasDosPrintsSugeridos.splice(indice, 1)
      pedidos.push(`apagar print sugerido ${id}`)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  await page.route(`${SUPABASE_FALSO}/rest/v1/categorias**`, (rota) =>
    rota.fulfill({ json: CATEGORIAS }),
  )
  await page.route(`${SUPABASE_FALSO}/rest/v1/classes**`, (rota) => rota.fulfill({ json: CLASSES }))

  await page.route(`${SUPABASE_FALSO}/rest/v1/prints**`, async (rota) => {
    const pedido = rota.request()
    // O padrão pega também `prints_sugeridos`, que tem a rota dela.
    if (new URL(pedido.url()).pathname !== '/rest/v1/prints') return rota.fallback()
    if (pedido.method() === 'GET') {
      // Com ?local_id=eq.…: os de um local (detalhe); sem: todos (exportar). Com
      // ?order=ordem.desc&limit=1: o último (aprovar uma sugestão põe os prints depois dele).
      const url = new URL(pedido.url())
      const localId = filtro(pedido.url(), 'local_id')
      const doLocal = linhasDosPrints
        .filter((linha) => localId === undefined || linha['local_id'] === localId)
        .sort((a, b) => Number(a['ordem']) - Number(b['ordem']))
      if (url.searchParams.get('order') === 'ordem.desc') doLocal.reverse()
      const limite = Number(url.searchParams.get('limit') ?? doLocal.length)
      return rota.fulfill({ json: doLocal.slice(0, limite) })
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
    if (metodo === 'GET') return rota.fulfill({ json: locais.map(comoNoBanco) })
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
      return rota.fulfill({
        json: comoNoBanco({ ...atual, ...corpo, atualizado_em: '2026-12-01T13:00:00Z' }),
      })
    }
    if (metodo === 'DELETE') {
      const id = filtro(rota.request().url(), 'id')
      exclusao.push(`excluir ${id}`)
      // Como no banco (on delete cascade): as etapas do local saem, e a sequência vazia some.
      for (let i = linhasDasEtapas.length - 1; i >= 0; i -= 1) {
        if (linhasDasEtapas[i]?.['local_id'] === id) linhasDasEtapas.splice(i, 1)
      }
      for (let i = linhasDasSequencias.length - 1; i >= 0; i -= 1) {
        const sequenciaId = linhasDasSequencias[i]?.['id']
        if (!linhasDasEtapas.some((etapa) => etapa['sequencia_id'] === sequenciaId)) {
          linhasDasSequencias.splice(i, 1)
        }
      }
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

  // As sequências das etapas (#95): todos leem; o admin cria (o nome; o id vem do banco).
  await page.route(`${SUPABASE_FALSO}/rest/v1/sequencias**`, async (rota) => {
    const pedido = rota.request()
    if (pedido.method() === 'GET') return rota.fulfill({ json: linhasDasSequencias })
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha
      const linha = { id: `sequencia-nova-${linhasDasSequencias.length + 1}`, ...corpo }
      linhasDasSequencias.push(linha)
      pedidos.push(`criar sequência ${String(corpo['nome'])}`)
      return rota.fulfill({ status: 201, json: linha })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
  })

  // As etapas: o upsert regrava a ordem; o delete tira uma (e a sequência vazia some).
  await page.route(`${SUPABASE_FALSO}/rest/v1/etapas**`, async (rota) => {
    const pedido = rota.request()
    const sequenciaId = filtro(pedido.url(), 'sequencia_id')
    const localId = filtro(pedido.url(), 'local_id')
    if (pedido.method() === 'GET') {
      return rota.fulfill({
        json: linhasDasEtapas
          .filter((linha) => sequenciaId === undefined || linha['sequencia_id'] === sequenciaId)
          .sort((a, b) => Number(a['ordem']) - Number(b['ordem'])),
      })
    }
    if (pedido.method() === 'POST') {
      const corpo = pedido.postDataJSON() as Linha | Linha[]
      const linhas = Array.isArray(corpo) ? corpo : [corpo]
      for (const linha of linhas) {
        const indice = linhasDasEtapas.findIndex(
          (etapa) =>
            etapa['sequencia_id'] === linha['sequencia_id'] &&
            etapa['local_id'] === linha['local_id'],
        )
        if (indice >= 0) linhasDasEtapas[indice] = { ...linhasDasEtapas[indice], ...linha }
        else linhasDasEtapas.push(linha)
      }
      pedidos.push(
        `etapas ${String(linhas[0]?.['sequencia_id'])}: ${linhas
          .map((linha) => String(linha['local_id']))
          .join(', ')}`,
      )
      return rota.fulfill({ status: 201, json: [] })
    }
    if (pedido.method() === 'DELETE') {
      const indice = linhasDasEtapas.findIndex(
        (etapa) => etapa['sequencia_id'] === sequenciaId && etapa['local_id'] === localId,
      )
      if (indice >= 0) linhasDasEtapas.splice(indice, 1)
      if (!linhasDasEtapas.some((etapa) => etapa['sequencia_id'] === sequenciaId)) {
        const vazia = linhasDasSequencias.findIndex((linha) => linha['id'] === sequenciaId)
        if (vazia >= 0) linhasDasSequencias.splice(vazia, 1)
      }
      pedidos.push(`tirar etapa ${String(sequenciaId)}: ${String(localId)}`)
      return rota.fulfill({ status: 204 })
    }
    return rota.fulfill({ status: 404, json: { message: 'não simulado' } })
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
    // Só o primeiro print (#93): o caminho e as medidas.
    const [primeiroPrint] = linhasDosPrints
      .filter((print) => print['local_id'] === local['id'])
      .sort((a, b) => Number(a['ordem']) - Number(b['ordem']))
    return rota.fulfill({
      json: {
        local: {
          nome: local['nome'],
          regiao: local['regiao'],
          itens: local['itens'],
          x: local['x'],
          y: local['y'],
          tipo: { nome: tipo?.nome, cor: tipo?.cor, icone: tipo?.icone },
          print: primeiroPrint
            ? {
                caminho: primeiroPrint['caminho'],
                largura: primeiroPrint['largura'],
                altura: primeiroPrint['altura'],
              }
            : null,
        },
      },
    })
  })

  return {
    criados,
    alterados,
    exclusao,
    pedidos,
    linhasDosPrints,
    arquivos,
    arquivosDasSugestoes,
    estadoDaLive,
    encontrados,
    pautas,
    linhasDasSugestoes,
    linhasDosPrintsSugeridos,
    linhasDasSequencias,
    linhasDasEtapas,
  }
}

export async function tocarNoMeioDoMapa(page: Page) {
  const caixa = await page.getByRole('region', { name: 'Mapa', exact: true }).boundingBox()
  if (!caixa) throw new Error('mapa sem tamanho')
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
}
