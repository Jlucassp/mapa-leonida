import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Categoria, Local } from './api'
import { regioesUsadas } from './consultas'
import { DetalheLocal } from './DetalheLocal'
import { FormularioLocal } from './FormularioLocal'
import { PainelLocais } from './PainelLocais'
import { corSegura, svgDoIcone } from './pino'

// TC-01 e TC-02 de docs/06-testes.md (US-04), mais o painel e o detalhe.

const CATEGORIAS: Categoria[] = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'crosshair', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'car', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]
const POR_CATEGORIA = new Map(CATEGORIAS.map((categoria) => [categoria.id, categoria]))

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'u1',
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola'],
    detalhes: 'Entrar pelo portão dos fundos',
    pauta: null,
    status: 'confirmado',
    coletado: false,
    x: 0.42,
    y: 0.67,
    criado_em: '2026-12-01T00:00:00Z',
    atualizado_em: '2026-12-01T00:00:00Z',
    ...campos,
  }
}

function abrirFormulario(aoSalvar = vi.fn(() => Promise.resolve<string | null>(null))) {
  const aoCancelar = vi.fn()
  render(
    <FormularioLocal
      categorias={CATEGORIAS}
      regioes={['Port Gellhorn', 'Vice City']}
      aoSalvar={aoSalvar}
      aoCancelar={aoCancelar}
    />,
  )
  return { janela: screen.getByRole('dialog', { name: 'Novo local' }), aoSalvar, aoCancelar }
}

describe('FormularioLocal', () => {
  it('abre com o foco no nome e os tipos do banco', async () => {
    const { janela } = abrirFormulario()

    expect(janela).toHaveAttribute('open')
    await vi.waitFor(() => expect(within(janela).getByLabelText('Nome do local')).toHaveFocus())
    expect(
      within(within(janela).getByLabelText('Tipo'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Armas', 'Veículos', 'Outros'])
    expect(within(janela).getByLabelText('Tipo')).toHaveValue('outro')
  })

  it('TC-01: sem nome não salva e mostra o erro no campo', async () => {
    const { janela, aoSalvar } = abrirFormulario()

    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    const nome = within(janela).getByLabelText('Nome do local')
    expect(nome).toHaveAttribute('aria-invalid', 'true')
    expect(nome).toHaveAccessibleDescription('Dê um nome ao local.')
    expect(aoSalvar).not.toHaveBeenCalled()
  })

  it('TC-02: a região sugere as regiões já usadas', () => {
    const { janela } = abrirFormulario()
    const regiao = within(janela).getByLabelText('Região')
    const lista = document.getElementById(regiao.getAttribute('list') ?? '')

    expect(
      [...(lista?.querySelectorAll('option') ?? [])].map((opcao) => opcao.getAttribute('value')),
    ).toEqual(['Port Gellhorn', 'Vice City'])
  })

  it('salva os campos arrumados: itens um por linha, sem espaços sobrando', async () => {
    const { janela, aoSalvar } = abrirFormulario()

    await userEvent.type(within(janela).getByLabelText('Nome do local'), '  Galpão do porto ')
    await userEvent.selectOptions(within(janela).getByLabelText('Tipo'), 'arma')
    await userEvent.type(within(janela).getByLabelText('Região'), 'Vice City')
    await userEvent.type(
      within(janela).getByLabelText('O que tem aqui (um item por linha)'),
      'Colete{enter}{enter} Pistola ',
    )
    await userEvent.selectOptions(within(janela).getByLabelText('Situação'), 'a_confirmar')
    await userEvent.click(within(janela).getByLabelText('Já peguei'))
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith({
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      regiao: 'Vice City',
      itens: ['Colete', 'Pistola'],
      detalhes: '',
      pauta: '',
      status: 'a_confirmar',
      coletado: true,
    })
  })

  it('se não salvar, avisa e mantém o que foi digitado (RNF-09)', async () => {
    const aoSalvar = vi.fn(() => Promise.resolve<string | null>('Não deu para salvar agora.'))
    const { janela } = abrirFormulario(aoSalvar)

    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Galpão do porto')
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(await within(janela).findByRole('alert')).toHaveTextContent('Não deu para salvar agora.')
    expect(within(janela).getByLabelText('Nome do local')).toHaveValue('Galpão do porto')
    expect(janela).toHaveAttribute('open')
  })

  it('Cancelar fecha sem salvar', async () => {
    const { janela, aoSalvar, aoCancelar } = abrirFormulario()

    await userEvent.click(within(janela).getByRole('button', { name: 'Cancelar' }))

    expect(aoCancelar).toHaveBeenCalled()
    expect(aoSalvar).not.toHaveBeenCalled()
  })
})

describe('PainelLocais', () => {
  const basico = {
    logado: true,
    carregando: false,
    erro: false,
    locais: [],
    categorias: POR_CATEGORIA,
    selecionado: undefined,
    aoVoltar: vi.fn(),
    aoTentarDeNovo: vi.fn(),
  }

  it.each([
    [{ logado: false }, 'Entre para ver e salvar seus locais.'],
    [{ carregando: true }, 'Carregando seus locais…'],
    [{}, 'Nenhum local ainda. Use + Novo local e toque no mapa.'],
    [{ locais: [local()] }, '1 local no mapa.'],
    [{ locais: [local(), local({ id: 'l2' })] }, '2 locais no mapa.'],
  ])('estado %o', (estado, texto) => {
    render(<PainelLocais {...basico} {...estado} />)

    expect(screen.getByRole('complementary', { name: 'Locais' })).toHaveTextContent(texto)
  })

  it('erro ao carregar oferece tentar de novo', async () => {
    const aoTentarDeNovo = vi.fn()
    render(<PainelLocais {...basico} erro aoTentarDeNovo={aoTentarDeNovo} />)

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(aoTentarDeNovo).toHaveBeenCalled()
  })
})

describe('DetalheLocal', () => {
  it('mostra nome, tipo, região, situação, itens e como chegar', () => {
    render(<DetalheLocal local={local()} categoria={CATEGORIAS[0]} aoVoltar={vi.fn()} />)
    const detalhe = screen.getByRole('article', { name: 'Galpão do porto' })

    expect(within(detalhe).getByRole('list', { name: 'Sobre o local' })).toHaveTextContent(
      'ArmasVice CityConfirmado',
    )
    expect(within(detalhe).getByText('Colete')).toBeVisible()
    expect(within(detalhe).getByText('Entrar pelo portão dos fundos')).toBeVisible()
    expect(within(detalhe).queryByText('Ideia de vídeo')).not.toBeInTheDocument()
  })

  it('sem itens: "Nada anotado ainda."; texto com tags aparece como texto', () => {
    render(
      <DetalheLocal
        local={local({ itens: [], nome: '<b>Não é negrito</b>', status: 'a_confirmar' })}
        categoria={undefined}
        aoVoltar={vi.fn()}
      />,
    )

    expect(screen.getByText('Nada anotado ainda.')).toBeVisible()
    expect(screen.getByRole('heading', { name: '<b>Não é negrito</b>' })).toBeVisible()
    expect(screen.getByText('A confirmar')).toBeVisible()
  })
})

describe('regioesUsadas', () => {
  it('sem repetir, sem vazias, em ordem alfabética', () => {
    const lista = [
      local({ regiao: 'Vice City' }),
      local({ regiao: ' Port Gellhorn ' }),
      local({ regiao: 'Vice City' }),
      local({ regiao: null }),
      local({ regiao: '  ' }),
    ]

    expect(regioesUsadas(lista)).toEqual(['Port Gellhorn', 'Vice City'])
  })
})

describe('pino', () => {
  it('só aceita cor no formato #rrggbb', () => {
    expect(corSegura('#e4572e')).toBe('#e4572e')
    expect(corSegura('red;background:url(x)')).toBe('#6b7280')
    expect(corSegura(undefined)).toBe('#6b7280')
  })

  it('ícone desconhecido vira o círculo de "Outros"', () => {
    expect(svgDoIcone('nave')).toBe(svgDoIcone('circle'))
    expect(svgDoIcone('car')).toContain('<path')
  })
})
