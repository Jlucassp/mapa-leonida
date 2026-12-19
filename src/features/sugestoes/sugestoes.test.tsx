import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Classe } from '../../lib/classes'
import { CAMPOS_VAZIOS, esquemaFormularioLocal } from '../../lib/validacao'
import type { ClienteSupabase } from '../../lib/supabase'
import type { Categoria, Local } from '../locais/api'
import type { PrintPronto } from '../prints/comprimir'
import { concluirAprovacao, enviarSugestao, recusarSugestao } from './api'
import {
  useAprovarSugestao,
  usePrintsSugeridos,
  useRecusarSugestao,
  useResolverProblema,
} from './consultas'
import {
  camposDaSugestao,
  camposEmTexto,
  dadosDaSugestao,
  diferencas,
  lerDados,
  nomeDaSugestao,
  rotuloDaSituacao,
  type DadosSugeridos,
  type Sugestao,
} from './dados'
import { JanelaDeSugestoes } from './JanelaDeSugestoes'
import { JanelaRelatarProblema } from './JanelaRelatarProblema'

// TU-16 a TU-18 e TC-22 a TC-24 de docs/06-testes.md (US-22): as sugestões. O que o banco
// deixa cada um fazer tem os testes de política em supabase/tests/11_admin_e_sugestoes.sql.

vi.mock('./consultas', () => ({
  usePrintsSugeridos: vi.fn(),
  useAprovarSugestao: vi.fn(),
  useRecusarSugestao: vi.fn(),
  useResolverProblema: vi.fn(),
}))

const CATEGORIAS = new Map<string, Categoria>([
  ['arma', { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 1 }],
  ['veiculo', { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'carro', ordem: 2 }],
])
const CLASSES = new Map<string, Classe>([
  [
    'carros',
    {
      id: 'carros',
      categoria_id: 'veiculo',
      grupo: null,
      nome: 'Carros',
      ordem: 1,
      icone: null,
      pai_id: null,
    },
  ],
  [
    'coupe',
    {
      id: 'coupe',
      categoria_id: 'veiculo',
      grupo: null,
      nome: 'Coupés',
      ordem: 1,
      icone: null,
      pai_id: 'carros',
    },
  ],
])

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'admin',
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    classe_id: null,
    regiao: 'Vice City',
    itens: ['Colete'],
    detalhes: null,
    status: 'confirmado',
    x: 0.42,
    y: 0.67,
    area: null,
    caracteristicas: [],
    criado_em: '2026-12-01T00:00:00Z',
    atualizado_em: '2026-12-01T00:00:00Z',
    pauta: null,
    coletado: false,
    ...campos,
  }
}

const DADOS: DadosSugeridos = {
  nome: 'Galpão do porto',
  categoria_id: 'arma',
  classe_id: null,
  regiao: 'Vice City',
  itens: ['Colete', 'Pistola'],
  detalhes: null,
  status: 'confirmado',
}

function sugestao(campos: Partial<Sugestao> = {}): Sugestao {
  return {
    id: 's1',
    autor_id: 'u1',
    tipo: 'mudanca',
    local_id: 'l1',
    dados: DADOS,
    texto: null,
    situacao: 'aguardando',
    criado_em: '2026-12-15T12:00:00Z',
    atualizado_em: '2026-12-15T12:00:00Z',
    ...campos,
  }
}

describe('dados da sugestão (TU-16)', () => {
  const doFormulario = esquemaFormularioLocal.parse({
    ...CAMPOS_VAZIOS,
    nome: 'Garagem',
    pauta: 'Só do admin',
    coletado: true,
  })

  it('local novo leva o ponto; mudança não mexe na posição; a pauta e o "Já peguei" não vão', () => {
    expect(dadosDaSugestao(doFormulario, { x: 0.1, y: 0.2 })).toEqual({
      nome: 'Garagem',
      categoria_id: 'outro',
      classe_id: null,
      regiao: null,
      itens: [],
      detalhes: null,
      caracteristicas: [],
      status: 'confirmado',
      x: 0.1,
      y: 0.2,
    })
    expect(dadosDaSugestao(doFormulario, null)).toMatchObject({ x: null, y: null })
    expect(dadosDaSugestao(doFormulario)).not.toHaveProperty('x')
    expect(dadosDaSugestao(doFormulario)).not.toHaveProperty('pauta')
    expect(dadosDaSugestao(doFormulario)).not.toHaveProperty('coletado')
  })

  it('lê de volta o que o app mandou; outro formato vira null', () => {
    expect(lerDados({ dados: DADOS })).toEqual(DADOS)
    expect(lerDados({ dados: { nome: 'Sem o resto' } })).toBeNull()
    expect(lerDados({ dados: null })).toBeNull()
    expect(lerDados({ dados: { ...DADOS, status: 'talvez' } })).toBeNull()
  })

  it('"Ajustar" abre o formulário com a sugestão (subclasse no campo dela), sem pauta', () => {
    expect(
      camposDaSugestao({ ...DADOS, categoria_id: 'veiculo', classe_id: 'coupe' }, CLASSES),
    ).toMatchObject({
      nome: 'Galpão do porto',
      classe_id: 'carros',
      subclasse_id: 'coupe',
      itens: 'Colete\nPistola',
      pauta: '',
      coletado: false,
    })
  })

  it('o nome na lista: o do local novo, ou o do local de agora', () => {
    const locais = new Map([['l1', local({ nome: 'Nome de agora' })]])

    expect(nomeDaSugestao(sugestao({ tipo: 'novo', local_id: null }), locais)).toBe(
      'Galpão do porto',
    )
    expect(nomeDaSugestao(sugestao(), locais)).toBe('Nome de agora')
    expect(nomeDaSugestao(sugestao({ local_id: 'sumiu' }), locais)).toBe(
      'Local que não existe mais',
    )
    expect(rotuloDaSituacao({ situacao: 'aguardando' })).toBe('Aguardando')
    expect(rotuloDaSituacao({ situacao: 'aprovada' })).toBe('Aprovada')
    expect(rotuloDaSituacao({ situacao: 'resolvida' })).toBe('Resolvido')
  })

  it('TU-17: o antes e o depois marcam só o que muda, com os nomes (não os ids)', () => {
    const mudanca = { ...DADOS, categoria_id: 'veiculo', classe_id: 'coupe', regiao: null }
    const resultado = diferencas(local(), mudanca, { categorias: CATEGORIAS, classes: CLASSES })

    expect(resultado.filter((campo) => campo.mudou)).toEqual([
      { campo: 'Categoria', antes: 'Armas', depois: 'Veículos', mudou: true },
      { campo: 'Classe', antes: '—', depois: 'Carros › Coupés', mudou: true },
      { campo: 'Região', antes: 'Vice City', depois: '—', mudou: true },
      { campo: 'Itens', antes: 'Colete', depois: 'Colete\nPistola', mudou: true },
    ])
    expect(resultado.find((campo) => campo.campo === 'Nome')).toMatchObject({ mudou: false })
  })

  it('#97: as características vão na sugestão e entram no antes e depois, uma por linha', () => {
    const caracteristicas = [
      { titulo: 'Estilo', tipo: 'texto' as const, texto: 'Militar' },
      {
        titulo: 'Destaques',
        tipo: 'etiquetas' as const,
        etiquetas: [
          { nome: 'Coletes', icone: 'cabide' },
          { nome: 'Bonés', icone: null },
        ],
      },
    ]
    const comElas = { ...DADOS, caracteristicas }
    const doLocal = local({ caracteristicas: caracteristicas.slice(0, 1) })

    expect(lerDados({ dados: comElas })).toEqual(comElas)
    // Fora do formato: a linha sai, a sugestão fica.
    expect(
      lerDados({ dados: { ...DADOS, caracteristicas: [{ titulo: '', tipo: 'texto' }] } }),
    ).toEqual({ ...DADOS, caracteristicas: [] })
    expect(
      diferencas(doLocal, comElas, { categorias: CATEGORIAS, classes: CLASSES }).find(
        (campo) => campo.campo === 'Características',
      ),
    ).toEqual({
      campo: 'Características',
      antes: 'Estilo: Militar',
      depois: 'Estilo: Militar\nDestaques: Coletes, Bonés',
      mudou: true,
    })
    expect(
      camposEmTexto(DADOS, { categorias: CATEGORIAS, classes: CLASSES }).find(
        (campo) => campo.campo === 'Características',
      )?.valor,
    ).toBe('—')
  })

  it('#97: a sugestão de antes das características não mexe nas do local', () => {
    const doLocal = local({
      caracteristicas: [{ titulo: 'Estilo', tipo: 'texto', texto: 'Militar' }],
    })

    expect(lerDados({ dados: DADOS })).not.toHaveProperty('caracteristicas')
    expect(
      diferencas(doLocal, DADOS, { categorias: CATEGORIAS, classes: CLASSES }).find(
        (campo) => campo.campo === 'Características',
      ),
    ).toMatchObject({ antes: 'Estilo: Militar', depois: 'Estilo: Militar', mudou: false })
    // "Ajustar": ficam as do local; a sugestão que traz as dela, as dela.
    expect(camposDaSugestao(DADOS, CLASSES, doLocal.caracteristicas).caracteristicas).toEqual([
      { titulo: 'Estilo', tipo: 'texto', texto: 'Militar', etiquetas: [] },
    ])
    expect(
      camposDaSugestao({ ...DADOS, caracteristicas: [] }, CLASSES, doLocal.caracteristicas)
        .caracteristicas,
    ).toEqual([])
  })
})

type Resposta = { data?: unknown; error?: unknown }
type Operacao = { metodo: string; args: unknown[] }

/**
 * Cliente falso: cada consulta anota "tabela metodo.metodo" e responde com o que `responder`
 * devolver; o Storage anota os envios, os downloads e as remoções.
 */
function clienteFalso(
  responder: (tabela: string, operacoes: Operacao[]) => Resposta = () => ({}),
  { falharEnvioEm = '' } = {},
) {
  const chamadas: string[] = []
  const linhas: { tabela: string; linha: unknown }[] = []
  function from(tabela: string) {
    const operacoes: Operacao[] = []
    const consulta: Record<string, unknown> = {}
    for (const metodo of [
      'select',
      'insert',
      'update',
      'delete',
      'eq',
      'order',
      'limit',
      'single',
    ]) {
      consulta[metodo] = (...args: unknown[]) => {
        operacoes.push({ metodo, args })
        if (metodo === 'insert') linhas.push({ tabela, linha: args[0] })
        return consulta
      }
    }
    consulta.then = (aoResolver: (resposta: Resposta) => unknown) => {
      chamadas.push(`${tabela} ${operacoes.map((operacao) => operacao.metodo).join('.')}`)
      return Promise.resolve({ data: null, error: null, ...responder(tabela, operacoes) }).then(
        aoResolver,
      )
    }
    return consulta
  }
  const storage = {
    from: (bucket: string) => ({
      upload: (caminho: string) => {
        chamadas.push(`enviar ${bucket}/${caminho}`)
        const falhou = falharEnvioEm !== '' && caminho.includes(falharEnvioEm)
        return Promise.resolve({ error: falhou ? new Error('rede') : null })
      },
      download: (caminho: string) => {
        chamadas.push(`baixar ${bucket}/${caminho}`)
        return Promise.resolve({
          data: new Blob([new Uint8Array(10)], { type: 'image/webp' }),
          error: null,
        })
      },
      remove: (caminhos: string[]) => {
        chamadas.push(`apagar ${bucket}/${caminhos.join(', ')}`)
        return Promise.resolve({ error: null })
      },
    }),
  }
  return { cliente: { from, storage } as unknown as ClienteSupabase, chamadas, linhas }
}

const UUID = '[0-9a-f-]{36}'

function pronto(nome: string): PrintPronto {
  return {
    id: `id-${nome}`,
    nome,
    blob: new Blob([new Uint8Array(10)], { type: 'image/webp' }),
    tipo: 'image/webp',
    largura: 1920,
    altura: 1080,
    previa: `blob:${nome}`,
  }
}

describe('enviarSugestao (TU-18)', () => {
  it('primeiro a sugestão, depois cada print na pasta do autor e da sugestão', async () => {
    const { cliente, chamadas, linhas } = clienteFalso((tabela) =>
      tabela === 'sugestoes' ? { data: sugestao({ id: 's9', autor_id: 'u1' }) } : {},
    )

    const resultado = await enviarSugestao(
      cliente,
      { tipo: 'mudanca', local_id: 'l1', dados: DADOS },
      [pronto('a'), pronto('b')],
    )

    expect(resultado.falhasDosPrints).toBe(0)
    expect(linhas[0]).toEqual({
      tabela: 'sugestoes',
      linha: { tipo: 'mudanca', local_id: 'l1', dados: DADOS },
    })
    expect(chamadas[0]).toBe('sugestoes insert.select.single')
    expect(chamadas[1]).toMatch(new RegExp(`^enviar sugestoes/u1/s9/${UUID}\\.webp$`))
    expect(chamadas[2]).toBe('prints_sugeridos insert')
    expect(linhas[2]).toMatchObject({ tabela: 'prints_sugeridos', linha: { ordem: 1 } })
  })

  it('problema leva só o texto; print que falha conta, mas a sugestão fica', async () => {
    const { cliente, linhas } = clienteFalso((tabela) =>
      tabela === 'sugestoes' ? { data: sugestao({ tipo: 'problema' }) } : {},
    )
    await enviarSugestao(cliente, { tipo: 'problema', local_id: 'l1', texto: 'Pino errado' })
    expect(linhas[0]?.linha).toEqual({ tipo: 'problema', local_id: 'l1', texto: 'Pino errado' })

    const comFalha = clienteFalso(
      (tabela) => (tabela === 'sugestoes' ? { data: sugestao({ id: 's2' }) } : {}),
      { falharEnvioEm: 's2' },
    )
    const resultado = await enviarSugestao(comFalha.cliente, { tipo: 'novo', dados: DADOS }, [
      pronto('a'),
    ])
    expect(resultado.falhasDosPrints).toBe(1)
  })
})

describe('concluirAprovacao e recusarSugestao (TU-18)', () => {
  const PRINTS = [
    { id: 'p1', caminho: 'u1/s1/um.webp', largura: 1920, altura: 1080, ordem: 0 },
    { id: 'p2', caminho: 'u1/s1/dois.png', largura: 800, altura: 600, ordem: 1 },
  ]
  const responder = (tabela: string, operacoes: Operacao[]): Resposta => {
    const metodos = operacoes.map((operacao) => operacao.metodo)
    if (tabela === 'prints_sugeridos' && metodos[0] === 'select') return { data: PRINTS }
    if (tabela === 'prints' && metodos[0] === 'select') return { data: [{ ordem: 4 }] }
    return {}
  }

  it('aprova, passa os prints para a pasta do dono do local (depois dos que ele tem) e limpa a sugestão', async () => {
    const { cliente, chamadas, linhas } = clienteFalso(responder)

    const resultado = await concluirAprovacao(
      cliente,
      { id: 's1' },
      { id: 'l1', owner_id: 'admin' },
    )

    expect(resultado).toEqual({ falhasDosPrints: 0 })
    expect(chamadas.slice(0, 3)).toEqual([
      'sugestoes update.eq',
      'prints_sugeridos select.eq.order',
      'prints select.eq.order.limit',
    ])
    expect(chamadas.slice(3, 8)).toEqual([
      'baixar sugestoes/u1/s1/um.webp',
      expect.stringMatching(new RegExp(`^enviar prints/admin/l1/${UUID}\\.webp$`)),
      'prints insert',
      'apagar sugestoes/u1/s1/um.webp',
      'prints_sugeridos delete.eq',
    ])
    expect(chamadas[9]).toMatch(new RegExp(`^enviar prints/admin/l1/${UUID}\\.png$`))
    expect(linhas.map((item) => item.linha)).toEqual([
      expect.objectContaining({ local_id: 'l1', owner_id: 'admin', ordem: 5, largura: 1920 }),
      expect.objectContaining({ local_id: 'l1', owner_id: 'admin', ordem: 6, largura: 800 }),
    ])
  })

  it('um print que falha fica na sugestão e conta como falha', async () => {
    const { cliente, chamadas } = clienteFalso(responder, { falharEnvioEm: '.png' })

    const resultado = await concluirAprovacao(
      cliente,
      { id: 's1' },
      { id: 'l1', owner_id: 'admin' },
    )

    expect(resultado).toEqual({ falhasDosPrints: 1 })
    expect(chamadas).not.toContain('apagar sugestoes/u1/s1/dois.png')
  })

  it('recusar apaga os arquivos e depois a sugestão; se os arquivos não saem, a sugestão fica', async () => {
    const { cliente, chamadas } = clienteFalso(responder)
    await recusarSugestao(cliente, { id: 's1' })
    expect(chamadas).toEqual([
      'prints_sugeridos select.eq',
      'apagar sugestoes/u1/s1/um.webp, u1/s1/dois.png',
      'sugestoes delete.eq',
    ])

    const semInternet = clienteFalso((tabela, operacoes) =>
      tabela === 'prints_sugeridos'
        ? { data: PRINTS }
        : operacoes[0]?.metodo === 'delete'
          ? { error: new Error('rede') }
          : {},
    )
    await expect(recusarSugestao(semInternet.cliente, { id: 's1' })).rejects.toThrow('rede')
  })
})

describe('JanelaRelatarProblema (TC-22)', () => {
  it('vazio não manda; com texto, manda sem os espaços das pontas', async () => {
    const aoEnviar = vi.fn(() => Promise.resolve<string | null>(null))
    render(<JanelaRelatarProblema nomeDoLocal="Mirante" aoEnviar={aoEnviar} aoCancelar={vi.fn()} />)
    const janela = screen.getByRole('dialog', { name: 'Relatar problema' })
    const campo = within(janela).getByLabelText('O que está errado?')

    expect(campo).toHaveFocus()
    expect(janela).toHaveTextContent('Em “Mirante”.')
    await userEvent.click(within(janela).getByRole('button', { name: 'Enviar' }))
    expect(within(janela).getByRole('alert')).toHaveTextContent('Escreva o que está errado.')
    expect(aoEnviar).not.toHaveBeenCalled()

    await userEvent.type(campo, '  O pino está no lago  ')
    await userEvent.click(within(janela).getByRole('button', { name: 'Enviar' }))
    expect(aoEnviar).toHaveBeenCalledWith('O pino está no lago')
  })

  it('se não foi, mostra a mensagem e o texto fica', async () => {
    const aoEnviar = vi.fn(() => Promise.resolve<string | null>('Sem internet.'))
    render(<JanelaRelatarProblema nomeDoLocal="Mirante" aoEnviar={aoEnviar} aoCancelar={vi.fn()} />)

    await userEvent.type(screen.getByLabelText('O que está errado?'), 'Pino errado')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem internet.')
    expect(screen.getByLabelText('O que está errado?')).toHaveValue('Pino errado')
  })
})

describe('JanelaDeSugestoes (TC-23, TC-24)', () => {
  const aprovarFalso = vi.fn()
  const recusarFalso = vi.fn()
  const resolverFalso = vi.fn()

  beforeEach(() => {
    aprovarFalso.mockReset()
    recusarFalso.mockReset()
    resolverFalso.mockReset()
    vi.mocked(usePrintsSugeridos).mockReturnValue({
      data: [],
    } as unknown as ReturnType<typeof usePrintsSugeridos>)
    vi.mocked(useAprovarSugestao).mockReturnValue({
      mutateAsync: aprovarFalso,
    } as unknown as ReturnType<typeof useAprovarSugestao>)
    vi.mocked(useRecusarSugestao).mockReturnValue({
      mutateAsync: recusarFalso,
    } as unknown as ReturnType<typeof useRecusarSugestao>)
    vi.mocked(useResolverProblema).mockReturnValue({
      mutateAsync: resolverFalso,
    } as unknown as ReturnType<typeof useResolverProblema>)
  })

  const LOCAIS = new Map([['l1', local()]])
  const LISTA = [
    sugestao(),
    sugestao({
      id: 's2',
      tipo: 'novo',
      local_id: null,
      dados: { ...DADOS, nome: 'Garagem', x: 0.3, y: 0.4 },
    }),
    sugestao({ id: 's3', tipo: 'problema', dados: null, texto: 'O pino está no lago' }),
    sugestao({ id: 's4', situacao: 'aprovada' }),
  ]

  function abrir(papel: 'admin' | 'usuario', sugestoes: Sugestao[] = LISTA) {
    const aoAjustar = vi.fn()
    render(
      <JanelaDeSugestoes
        papel={papel}
        sugestoes={sugestoes}
        carregando={false}
        erro={false}
        locais={LOCAIS}
        categorias={CATEGORIAS}
        classes={CLASSES}
        aoAjustar={aoAjustar}
        aoFechar={vi.fn()}
      />,
    )
    return { aoAjustar }
  }

  it('TC-23: o usuário vê as próprias sugestões e a situação de cada uma, sem decidir nada', () => {
    abrir('usuario')

    const lista = screen.getByRole('list', { name: 'Suas sugestões' })
    expect(
      within(lista)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Mudança: Galpão do portoAguardando · enviada em 15/12/2026',
      'Local novo: GaragemAguardando · enviada em 15/12/2026',
      'Problema: Galpão do portoAguardando · enviada em 15/12/2026',
      'Mudança: Galpão do portoAprovada · enviada em 15/12/2026',
    ])
    expect(screen.queryByRole('button', { name: /Aprovar|Recusar/ })).not.toBeInTheDocument()
  })

  it('TC-23: sem nenhuma, avisa', () => {
    abrir('usuario', [])

    expect(screen.getByText('Você ainda não mandou nenhuma sugestão.')).toBeVisible()
  })

  it('TC-24: o admin vê as que aguardam; a mudança mostra o antes e o depois do que muda', async () => {
    abrir('admin')

    expect(screen.getByRole('heading', { name: 'Aguardando (3)' })).toBeVisible()
    expect(screen.getByText('Já decididas (1)')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Mudança: Galpão do porto/ }))

    expect(screen.getByRole('heading', { name: 'Mudança: Galpão do porto' })).toHaveFocus()
    expect(screen.getByLabelText('Antes e depois')).toBeVisible()
    expect(screen.getByText('Itens (muda)')).toBeVisible()
    expect(screen.queryByText('Nome (muda)')).not.toBeInTheDocument()
    expect(
      screen.getByText('Colete Pistola', { normalizer: (texto) => texto.replace(/\s+/g, ' ') }),
    ).toBeVisible()
  })

  it('TC-24: Aprovar aplica, volta à lista e avisa', async () => {
    aprovarFalso.mockResolvedValue({ local: local(), falhasDosPrints: 0 })
    abrir('admin')

    await userEvent.click(screen.getByRole('button', { name: /Mudança: Galpão do porto/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Aprovar' }))

    expect(aprovarFalso).toHaveBeenCalledWith({ sugestao: LISTA[0], dados: DADOS })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Aprovada: “Galpão do porto” está no mapa.',
    )
  })

  it('TC-24: Ajustar e aprovar abre o formulário (quem abriu cuida)', async () => {
    const { aoAjustar } = abrir('admin')

    await userEvent.click(screen.getByRole('button', { name: /Local novo: Garagem/ }))
    expect(screen.getByLabelText('O que veio na sugestão')).toHaveTextContent(
      'PosiçãoNo ponto escolhido no mapa',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Ajustar e aprovar' }))

    expect(aoAjustar).toHaveBeenCalledWith(LISTA[1])
  })

  it('TC-24: Recusar pede confirmação e apaga', async () => {
    recusarFalso.mockResolvedValue(undefined)
    abrir('admin')

    await userEvent.click(screen.getByRole('button', { name: /Local novo: Garagem/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Recusar' }))
    expect(screen.getByText(/Recusar apaga a sugestão e os prints dela/)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Recusar e apagar' }))

    expect(recusarFalso).toHaveBeenCalledWith(LISTA[1])
    expect(await screen.findByRole('status')).toHaveTextContent('Sugestão recusada e apagada.')
  })

  it('TC-24: o problema mostra o relato e é marcado como resolvido; erro fica na revisão', async () => {
    resolverFalso.mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce(undefined)
    abrir('admin')

    await userEvent.click(screen.getByRole('button', { name: /Problema: Galpão do porto/ }))
    expect(screen.getByText('O pino está no lago')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Aprovar' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Marcar como resolvido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não deu agora. Confira a internet e tente de novo.',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Marcar como resolvido' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Problema marcado como resolvido.')
  })

  it('dados num formato que o app não lê: só dá para recusar', async () => {
    abrir('admin', [sugestao({ dados: { nome: 'quebrado' } })])

    await userEvent.click(screen.getByRole('button', { name: /Mudança/ }))

    expect(screen.getByRole('alert')).toHaveTextContent('Só dá para recusar.')
    expect(screen.queryByRole('button', { name: 'Aprovar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeVisible()
  })
})
