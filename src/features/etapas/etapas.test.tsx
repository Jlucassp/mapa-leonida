import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { EtapaDoLocal, Sequencia } from '../../lib/etapas'
import type { ClienteSupabase } from '../../lib/supabase'
import { camposDoLocal } from '../../lib/validacao'
import type { Categoria, Local } from '../locais/api'
import { CartaoDoLocal } from '../locais/CartaoDoLocal'
import { FormularioLocal } from '../locais/FormularioLocal'
import { importarSequencias, salvarEtapasDoLocal } from './api'

// TC-36 e TC-37 de docs/06-testes.md (#95, US-27): as faixas das etapas no cartão, o campo
// "Etapas" do formulário e a gravação (com um cliente falso). As contas estão em
// src/lib/etapas.test.ts (TU-23).

const CATEGORIAS: Categoria[] = [
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'biblioteca',
    owner_id: 'u1',
    nome: 'Biblioteca',
    categoria_id: 'outro',
    classe_id: null,
    regiao: null,
    itens: [],
    detalhes: null,
    pauta: null,
    status: 'confirmado',
    coletado: false,
    x: 0.4,
    y: 0.4,
    area: null,
    caracteristicas: [],
    criado_em: '2026-12-01T00:00:00Z',
    atualizado_em: '2026-12-01T00:00:00Z',
    ...campos,
  }
}

const NOMES = new Map([
  ['casa', 'Casa do Jason'],
  ['biblioteca', 'Biblioteca'],
  ['farol', 'Farol'],
])
const SEQUENCIAS: Sequencia[] = [
  { id: 's-letal', nome: 'Letal por Natureza', locais: ['casa', 'biblioteca', 'farol'] },
  { id: 's-farol', nome: 'Missão do farol', locais: ['farol'] },
]

const LETAL: EtapaDoLocal = {
  sequenciaId: 's-letal',
  nome: 'Letal por Natureza',
  posicao: 2,
  total: 3,
  anterior: { id: 'casa', nome: 'Casa do Jason' },
  proxima: { id: 'farol', nome: 'Farol' },
}
const SOZINHA: EtapaDoLocal = {
  sequenciaId: 's-farol',
  nome: 'Missão do farol',
  posicao: 1,
  total: 1,
  anterior: null,
  proxima: null,
}

type PropsDoCartao = ComponentProps<typeof CartaoDoLocal>

function propsDoCartao(troca: Partial<PropsDoCartao> = {}): PropsDoCartao {
  return {
    local: local(),
    papel: 'visitante',
    categoria: CATEGORIAS[0],
    prints: { lista: [], carregando: false, erro: false, aoTentarDeNovo: vi.fn() },
    marcandoColetado: false,
    aviso: null,
    pedidoDeFoco: {},
    aoMarcarColetado: vi.fn(),
    aoFechar: vi.fn(),
    aoEditar: vi.fn(),
    aoMudarPosicao: vi.fn(),
    aoEditarArea: vi.fn(),
    aoExcluir: vi.fn(),
    aoSugerirMudanca: vi.fn(),
    aoRelatarProblema: vi.fn(),
    ...troca,
  }
}

describe('faixas das etapas no cartão (TC-36)', () => {
  it('uma faixa por sequência, "Nome · N de M", com ‹ e › que levam à etapa vizinha', async () => {
    const aoIrParaEtapa = vi.fn()
    render(<CartaoDoLocal {...propsDoCartao({ etapas: [LETAL, SOZINHA], aoIrParaEtapa })} />)
    const faixas = within(screen.getByRole('list', { name: 'Etapas' })).getAllByRole('listitem')

    expect(faixas.map((faixa) => faixa.textContent)).toEqual([
      'Letal por Natureza · 2 de 3',
      'Missão do farol · 1 de 1',
    ])
    const [anterior, proxima] = within(faixas[0] as HTMLElement).getAllByRole('button')
    expect(anterior).toHaveAccessibleName('Etapa anterior de “Letal por Natureza”: Casa do Jason')
    expect(proxima).toHaveAccessibleName('Próxima etapa de “Letal por Natureza”: Farol')
    expect(proxima).toHaveAttribute('title', 'Próxima etapa de “Letal por Natureza”: Farol')

    await userEvent.click(proxima as HTMLElement)
    expect(aoIrParaEtapa).toHaveBeenLastCalledWith('farol', 'etapa-proxima-s-letal')
    await userEvent.click(anterior as HTMLElement)
    expect(aoIrParaEtapa).toHaveBeenLastCalledWith('casa', 'etapa-anterior-s-letal')
  })

  it('no começo e no fim, o botão fica apagado (com o foco) e não leva a nada', async () => {
    const aoIrParaEtapa = vi.fn()
    render(<CartaoDoLocal {...propsDoCartao({ etapas: [SOZINHA], aoIrParaEtapa })} />)
    const anterior = screen.getByRole('button', { name: 'Etapa anterior de “Missão do farol”' })
    const proxima = screen.getByRole('button', { name: 'Próxima etapa de “Missão do farol”' })

    expect(anterior).toHaveAttribute('aria-disabled', 'true')
    expect(proxima).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(proxima)
    expect(proxima).toHaveFocus()
    expect(aoIrParaEtapa).not.toHaveBeenCalled()
  })

  it('a posição é anunciada ao passar de etapa; sem sequências, nada de faixa', () => {
    const { rerender } = render(<CartaoDoLocal {...propsDoCartao({ etapas: [LETAL] })} />)
    expect(screen.getByText('Letal por Natureza').parentElement).toHaveAttribute(
      'aria-live',
      'polite',
    )

    rerender(<CartaoDoLocal {...propsDoCartao({ etapas: [] })} />)
    expect(screen.queryByRole('list', { name: 'Etapas' })).not.toBeInTheDocument()
  })

  it('vindo de uma etapa, o foco fica no ‹ ou › dela no cartão novo; senão, no cartão', () => {
    const props = propsDoCartao({ etapas: [LETAL] })
    const { rerender } = render(<CartaoDoLocal {...props} />)
    expect(screen.getByRole('article', { name: 'Biblioteca' })).toHaveFocus()

    rerender(
      <CartaoDoLocal
        {...props}
        local={local({ id: 'farol', nome: 'Farol' })}
        etapas={[{ ...LETAL, posicao: 3, anterior: LETAL.proxima, proxima: null }]}
        pedidoDeFoco={{ foco: 'etapa-proxima-s-letal' }}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Próxima etapa de “Letal por Natureza”' }),
    ).toHaveFocus()

    rerender(
      <CartaoDoLocal
        {...props}
        local={local({ id: 'casa', nome: 'Casa do Jason' })}
        pedidoDeFoco={{ foco: 'etapa-anterior-s-outra' }} // sem esse botão: o cartão
      />,
    )
    expect(screen.getByRole('article', { name: 'Casa do Jason' })).toHaveFocus()
  })

  it('as faixas ficam fora da parte que rola, antes dos botões', () => {
    render(<CartaoDoLocal {...propsDoCartao({ etapas: [LETAL] })} />)
    const faixas = screen.getByRole('list', { name: 'Etapas' })

    expect(faixas.parentElement).toBe(screen.getByRole('article'))
    expect(
      faixas.compareDocumentPosition(screen.getByRole('contentinfo')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

function abrirFormulario({
  modo = 'admin' as 'admin' | 'sugestao',
  semSequencias = false, // o banco ainda não devolveu (ou falhou)
  editando = null as Local | null,
} = {}) {
  const aoSalvar = vi.fn(() => Promise.resolve<string | null>(null))
  render(
    <FormularioLocal
      titulo="Local"
      modo={modo}
      inicial={
        editando
          ? camposDoLocal(editando, new Map(), [{ nome: 'Letal por Natureza', posicao: '2' }])
          : undefined
      }
      categorias={CATEGORIAS}
      classes={[]}
      regioes={[]}
      sequencias={semSequencias ? undefined : SEQUENCIAS}
      nomesDosLocais={NOMES}
      localId={editando?.id ?? null}
      aoSalvar={aoSalvar}
      aoCancelar={vi.fn()}
    />,
  )
  return { janela: screen.getByRole('dialog', { name: 'Local' }), aoSalvar }
}

describe('campo "Etapas" do formulário (TC-37)', () => {
  it('local novo: "+ Pôr numa sequência", a existente com as posições e a nova com a nota', async () => {
    const { janela, aoSalvar } = abrirFormulario()
    const campo = within(janela).getByRole('group', { name: 'Etapas' })
    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Farol velho')

    await userEvent.click(within(campo).getByRole('button', { name: '+ Pôr numa sequência' }))
    const sequencia = within(campo).getByLabelText('Sequência')
    expect(sequencia).toHaveFocus()
    const lista = document.getElementById(sequencia.getAttribute('list') ?? '')
    expect(
      [...(lista?.querySelectorAll('option') ?? [])].map((opcao) => opcao.getAttribute('value')),
    ).toEqual(['Letal por Natureza', 'Missão do farol'])

    await userEvent.type(sequencia, 'letal por natureza')
    const posicao = within(campo).getByLabelText('Posição')
    expect(
      within(posicao)
        .getAllByRole('option')
        .map((opcao) => opcao.textContent),
    ).toEqual([
      'Etapa 1, antes de “Casa do Jason”',
      'Etapa 2, antes de “Biblioteca”',
      'Etapa 3, antes de “Farol”',
      'Etapa 4, no fim',
    ])
    expect(posicao).toHaveValue('')
    await userEvent.selectOptions(posicao, '2')

    await userEvent.click(within(campo).getByRole('button', { name: '+ Pôr numa sequência' }))
    const [, nova] = within(campo).getAllByLabelText('Sequência')
    await userEvent.type(nova as HTMLElement, 'Missão nova')
    expect(nova).toHaveAccessibleDescription('Sequência nova: criada ao salvar.')
    expect(within(campo).getAllByLabelText('Posição')[1]).toHaveDisplayValue('Etapa 1')

    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))
    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        etapas: [
          { nome: 'letal por natureza', posicao: '2' },
          { nome: 'Missão nova', posicao: '' },
        ],
      }),
      expect.anything(),
      expect.any(Function),
    )
  })

  it('Editar abre com as sequências do local (sem ele nas posições); trocar o nome volta para "no fim"', async () => {
    const { janela } = abrirFormulario({ editando: local() })
    const campo = within(janela).getByRole('group', { name: 'Etapas' })
    const sequencia = within(campo).getByLabelText('Sequência')
    const posicao = within(campo).getByLabelText('Posição')

    expect(sequencia).toHaveValue('Letal por Natureza')
    expect(posicao).toHaveValue('2')
    expect(
      within(posicao)
        .getAllByRole('option')
        .map((opcao) => opcao.textContent),
    ).toEqual(['Etapa 1, antes de “Casa do Jason”', 'Etapa 2, antes de “Farol”', 'Etapa 3, no fim'])

    await userEvent.clear(sequencia)
    await userEvent.type(sequencia, 'Missão do farol')
    expect(posicao).toHaveValue('')
  })

  it('a mesma sequência duas vezes ou sem nome: erro na linha, e não salva', async () => {
    const { janela, aoSalvar } = abrirFormulario({ editando: local() })
    const campo = within(janela).getByRole('group', { name: 'Etapas' })

    await userEvent.click(within(campo).getByRole('button', { name: '+ Pôr numa sequência' }))
    await userEvent.type(
      within(campo).getAllByLabelText('Sequência')[1] as HTMLElement,
      ' LETAL por natureza',
    )
    await userEvent.click(within(campo).getByRole('button', { name: '+ Pôr numa sequência' }))
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    const [, repetida, vazia] = within(campo).getAllByLabelText('Sequência')
    expect(repetida).toHaveAttribute('aria-invalid', 'true')
    expect(repetida).toHaveAccessibleDescription('O local já está nesta sequência.')
    expect(vazia).toHaveAccessibleDescription('Dê o nome da sequência.')
    expect(aoSalvar).not.toHaveBeenCalled()
  })

  it('"Tirar" tira o local da sequência (e salva sem ela)', async () => {
    const { janela, aoSalvar } = abrirFormulario({ editando: local() })
    const campo = within(janela).getByRole('group', { name: 'Etapas' })

    await userEvent.click(
      within(campo).getByRole('button', { name: 'Tirar de “Letal por Natureza”' }),
    )
    expect(within(campo).queryByLabelText('Sequência')).not.toBeInTheDocument()
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ etapas: [] }),
      expect.anything(),
      expect.any(Function),
    )
  })

  it('sem as sequências do banco, ou na sugestão, o campo não aparece e as etapas ficam como estão', async () => {
    const semBanco = abrirFormulario({ semSequencias: true, editando: local() })
    expect(within(semBanco.janela).queryByRole('group', { name: 'Etapas' })).not.toBeInTheDocument()
    await userEvent.click(within(semBanco.janela).getByRole('button', { name: 'Salvar' }))
    expect(semBanco.aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ etapas: undefined }),
      expect.anything(),
      expect.any(Function),
    )
    cleanup()

    const sugestao = abrirFormulario({ modo: 'sugestao' })
    expect(within(sugestao.janela).queryByRole('group', { name: 'Etapas' })).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Gravação, com um cliente falso que anota os pedidos
// ---------------------------------------------------------------------------

type Passo = [string, ...unknown[]]
type Pedido = { tabela: string; passos: Passo[] }
type Resposta = { data?: unknown; error?: unknown }

/** Cliente falso: cada `from()` anota os passos; a resposta vem de `responder`. */
function clienteFalso(responder: (pedido: Pedido) => Resposta = () => ({})) {
  const pedidos: Pedido[] = []
  const from = (tabela: string) => {
    const pedido: Pedido = { tabela, passos: [] }
    pedidos.push(pedido)
    const consulta: Record<string, unknown> = {}
    for (const metodo of [
      'select',
      'insert',
      'upsert',
      'delete',
      'eq',
      'order',
      'range',
      'single',
    ]) {
      consulta[metodo] = (...argumentos: unknown[]) => {
        pedido.passos.push([metodo, ...argumentos])
        return consulta
      }
    }
    consulta['then'] = (pronto: (valor: Resposta) => unknown, falha: (erro: unknown) => unknown) =>
      Promise.resolve({ data: null, error: null, ...responder(pedido) }).then(pronto, falha)
    return consulta
  }
  return { cliente: { from } as unknown as ClienteSupabase, pedidos }
}

const primeiro = (pedido: Pedido) => pedido.passos[0]?.[0]

/** Os pedidos de escrita, em texto: "upsert etapas s-letal: casa, posto…". */
function escritas(pedidos: readonly Pedido[]): string[] {
  return pedidos.flatMap((pedido) => {
    const [metodo, corpo] = pedido.passos[0] ?? []
    if (metodo === 'insert') return [`criar ${pedido.tabela} ${JSON.stringify(corpo)}`]
    if (metodo === 'upsert') {
      const linhas = corpo as { sequencia_id: string; local_id: string; ordem: number }[]
      return [
        `ordem ${linhas[0]?.sequencia_id}: ${linhas.map((linha) => `${linha.ordem}=${linha.local_id}`).join(' ')}`,
      ]
    }
    if (metodo === 'delete') {
      const filtros = pedido.passos.filter(([passo]) => passo === 'eq').map(([, , valor]) => valor)
      return [`tirar ${pedido.tabela} ${filtros.join(' ')}`]
    }
    return []
  })
}

describe('salvarEtapasDoLocal (TC-37)', () => {
  it('põe no meio da sequência que existe (regrava a ordem inteira) e cria a nova', async () => {
    const { cliente, pedidos } = clienteFalso((pedido) =>
      pedido.tabela === 'sequencias' && primeiro(pedido) === 'insert'
        ? { data: { id: 's-nova' } }
        : {},
    )

    await salvarEtapasDoLocal(
      cliente,
      'posto',
      [
        { nome: 'letal por natureza', posicao: 2 },
        { nome: 'Missão nova', posicao: null },
      ],
      SEQUENCIAS,
    )

    expect(escritas(pedidos)).toEqual([
      'ordem s-letal: 0=casa 1=posto 2=biblioteca 3=farol',
      'criar sequencias {"nome":"Missão nova"}',
      'ordem s-nova: 0=posto',
    ])
    const upsert = pedidos.find((pedido) => primeiro(pedido) === 'upsert')
    expect(upsert?.passos[0]?.[2]).toEqual({ onConflict: 'sequencia_id,local_id' })
  })

  it('sem mudança, não grava nada; fora do pedido, tira a etapa', async () => {
    const { cliente, pedidos } = clienteFalso()

    await salvarEtapasDoLocal(
      cliente,
      'farol',
      [{ nome: 'Letal por Natureza', posicao: null }],
      SEQUENCIAS,
    )

    expect(escritas(pedidos)).toEqual(['tirar etapas s-farol farol'])
  })

  it('mudar de lugar na mesma sequência regrava a ordem', async () => {
    const { cliente, pedidos } = clienteFalso()

    await salvarEtapasDoLocal(
      cliente,
      'farol',
      [
        { nome: 'Letal por Natureza', posicao: 1 },
        { nome: 'Missão do farol', posicao: null },
      ],
      SEQUENCIAS,
    )

    expect(escritas(pedidos)).toEqual(['ordem s-letal: 0=farol 1=casa 2=biblioteca'])
  })

  it('o nome que outra aba já criou (o banco recusa o repetido): usa a de lá', async () => {
    const { cliente, pedidos } = clienteFalso((pedido) => {
      if (pedido.tabela === 'sequencias' && primeiro(pedido) === 'insert') {
        return { error: { code: '23505', message: 'repetido' } }
      }
      if (pedido.tabela === 'sequencias') return { data: [{ id: 's-outra', nome: 'Nova' }] }
      if (pedido.tabela === 'etapas' && primeiro(pedido) === 'select') {
        return { data: [{ local_id: 'casa' }] }
      }
      return {}
    })

    await salvarEtapasDoLocal(cliente, 'posto', [{ nome: ' nova ', posicao: null }], [])

    expect(escritas(pedidos)).toEqual([
      'criar sequencias {"nome":" nova "}',
      'ordem s-outra: 0=casa 1=posto',
    ])
  })

  it('se o banco recusar, avisa (quem chamou diz que as etapas não foram salvas)', async () => {
    const erro = { code: '42501', message: 'sem permissão' }
    const { cliente } = clienteFalso(() => ({ error: erro }))

    await expect(
      salvarEtapasDoLocal(
        cliente,
        'posto',
        [{ nome: 'Letal por Natureza', posicao: null }],
        SEQUENCIAS,
      ),
    ).rejects.toBe(erro)
  })
})

describe('importarSequencias (TC-37)', () => {
  it('a que existe ganha no fim os locais que não tem; a que não existe é criada', async () => {
    const { cliente, pedidos } = clienteFalso((pedido) => {
      if (pedido.tabela === 'sequencias' && primeiro(pedido) === 'insert') {
        return { data: { id: 's-nova' } }
      }
      if (pedido.tabela === 'sequencias') {
        return { data: [{ id: 's-letal', nome: 'Letal por Natureza' }] }
      }
      if (pedido.tabela === 'etapas' && primeiro(pedido) === 'select') {
        return {
          data: [
            { sequencia_id: 's-letal', local_id: 'casa', ordem: 0 },
            { sequencia_id: 's-letal', local_id: 'biblioteca', ordem: 1 },
          ],
        }
      }
      return {}
    })

    await importarSequencias(cliente, [
      { nome: 'LETAL POR NATUREZA', locais: ['farol', 'casa'] },
      { nome: 'Missão nova', locais: ['novo-1', 'novo-2'] },
      { nome: 'Letal por Natureza', locais: ['casa'] }, // nada de novo: não grava
    ])

    expect(escritas(pedidos)).toEqual([
      'ordem s-letal: 0=casa 1=biblioteca 2=farol',
      'criar sequencias {"nome":"Missão nova"}',
      'ordem s-nova: 0=novo-1 1=novo-2',
    ])
  })

  it('sem sequências no arquivo, não pede nada', async () => {
    const { cliente, pedidos } = clienteFalso()

    await importarSequencias(cliente, [])

    expect(pedidos).toEqual([])
  })
})
