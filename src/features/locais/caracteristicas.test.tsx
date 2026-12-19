import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Caracteristica } from '../../lib/caracteristicas'
import type { Classe } from '../../lib/classes'
import { camposDoLocal, type CamposDoFormulario } from '../../lib/validacao'
import type { Categoria, Local } from './api'
import { CartaoDoLocal } from './CartaoDoLocal'
import { FormularioLocal } from './FormularioLocal'
import { urlDoIcone } from './pino'

// TC-38 (o cartão) e TC-39 (o campo do formulário) de docs/06-testes.md: as características
// dos locais (#97).

const CATEGORIAS: Categoria[] = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 7 },
  { id: 'servico', nome: 'Estilo', cor: '#d6406f', icone: 'shopping-bag', ordem: 9 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 11 },
]

function classe(
  id: string,
  categoria_id: string,
  nome: string,
  ordem: number,
  icone: string | null,
  pai_id: string | null = null,
): Classe {
  return { id, categoria_id, grupo: null, nome, ordem, icone, pai_id }
}

const CLASSES: Classe[] = [
  classe('loja-de-armas-regular', 'arma', 'Regular', 1, 'loja-de-armas-r', 'lojas-de-armas'),
  classe('lojas-de-armas', 'arma', 'Lojas de armas', 5, 'loja-de-armas'),
  classe('armas', 'arma', 'Armas', 1, null),
  classe('calcados', 'servico', 'Calçados', 4, 'tenis'),
  classe('casual-e-urbano', 'servico', 'Casual e urbano', 1, 'camiseta'),
]

const CARACTERISTICAS: Caracteristica[] = [
  { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
  {
    titulo: 'Destaques',
    tipo: 'etiquetas',
    etiquetas: [
      { nome: 'Camisas', icone: 'camiseta' },
      { nome: 'Bonés', icone: null },
      { nome: 'Outros', icone: 'shopping-bag' },
    ],
  },
]

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'u1',
    nome: 'Loja da praia',
    categoria_id: 'servico',
    classe_id: null,
    regiao: 'Vice Beach',
    itens: ['Camisa havaiana'],
    detalhes: 'Perto do píer',
    pauta: 'Vídeo das lojas',
    status: 'confirmado',
    coletado: false,
    x: 0.42,
    y: 0.67,
    area: null,
    caracteristicas: CARACTERISTICAS,
    criado_em: '2026-12-01T00:00:00Z',
    atualizado_em: '2026-12-01T00:00:00Z',
    ...campos,
  }
}

function mostrarCartao(doLocal: Local, coresDosIcones?: ReadonlyMap<string, string>) {
  render(
    <CartaoDoLocal
      local={doLocal}
      papel="admin"
      categoria={CATEGORIAS[1]}
      prints={{ lista: [], carregando: false, erro: false, aoTentarDeNovo: vi.fn() }}
      marcandoColetado={false}
      aviso={null}
      pedidoDeFoco={{}}
      {...(coresDosIcones ? { coresDosIcones } : {})}
      aoMarcarColetado={vi.fn()}
      aoFechar={vi.fn()}
      aoEditar={vi.fn()}
      aoMudarPosicao={vi.fn()}
      aoEditarArea={vi.fn()}
      aoExcluir={vi.fn()}
      aoSugerirMudanca={vi.fn()}
      aoRelatarProblema={vi.fn()}
    />,
  )
  return screen.getByRole('article', { name: doLocal.nome })
}

describe('as características no cartão (TC-38)', () => {
  it('cada linha com o título e o valor: um texto ou etiquetas, com o ícone se tiver', () => {
    const cartao = mostrarCartao(local(), new Map([['camiseta', '#d6406f']]))
    const titulos = within(cartao).getAllByRole('term')
    const valores = within(cartao).getAllByRole('definition')

    // O título vai como foi escrito (as maiúsculas são do CSS, e o leitor de tela lê normal).
    expect(titulos.map((titulo) => titulo.textContent)).toEqual(['Estilo', 'Destaques'])
    expect(valores[0]).toHaveTextContent('Lembrancinhas')
    const etiquetas = within(valores[1] as HTMLElement).getAllByRole('listitem')
    expect(etiquetas.map((etiqueta) => etiqueta.textContent)).toEqual([
      'Camisas',
      'Bonés',
      'Outros',
    ])
    // O ícone é enfeite (o nome vem ao lado): `alt` vazio, a imagem `data:` do mini pino.
    const icone = etiquetas[0]?.querySelector('img')
    expect(icone).toHaveAttribute('alt', '')
    expect(icone).toHaveAttribute('src', urlDoIcone('camiseta', '#d6406f'))
    expect(etiquetas[1]?.querySelector('img')).toBeNull()
    // Sem a cor de quem usa o ícone, o círculo fica cinza.
    expect(etiquetas[2]?.querySelector('img')).toHaveAttribute(
      'src',
      urlDoIcone('shopping-bag', undefined),
    )
  })

  it('depois dos itens e da descrição, antes da pauta', () => {
    const cartao = mostrarCartao(local())
    const ordem = [
      within(cartao).getByRole('list', { name: 'Itens' }),
      within(cartao).getByText('Perto do píer'),
      within(cartao).getAllByRole('term')[0] as HTMLElement,
      within(cartao).getByText('Vídeo das lojas'),
    ]

    for (const [indice, elemento] of ordem.slice(1).entries()) {
      const anterior = ordem[indice] as HTMLElement
      expect(anterior.compareDocumentPosition(elemento) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    }
  })

  it('sem características (ou fora do formato), nada; texto do usuário é sempre texto', () => {
    const vazio = mostrarCartao(local({ caracteristicas: [] }))
    expect(within(vazio).queryByRole('term')).toBeNull()
    cleanup()

    const estranho = mostrarCartao(
      local({
        nome: 'Outro',
        caracteristicas: [
          'solta',
          { titulo: '<b>Estilo</b>', tipo: 'texto', texto: '<img src=x onerror=alert(1)>' },
        ],
      }),
    )
    expect(within(estranho).getByRole('term')).toHaveTextContent('<b>Estilo</b>')
    expect(within(estranho).getByRole('definition')).toHaveTextContent(
      '<img src=x onerror=alert(1)>',
    )
    expect(estranho.querySelector('b')).toBeNull()
  })
})

function abrirFormulario({ inicial }: { inicial?: CamposDoFormulario } = {}) {
  const aoSalvar = vi.fn(() => Promise.resolve<string | null>(null))
  render(
    <FormularioLocal
      titulo="Novo local"
      inicial={inicial}
      categorias={CATEGORIAS}
      classes={CLASSES}
      regioes={[]}
      titulosDasCaracteristicas={['Destaques', 'Estilo', 'Iscas']}
      aoSalvar={aoSalvar}
      aoCancelar={vi.fn()}
    />,
  )
  const janela = screen.getByRole('dialog', { name: 'Novo local' })
  const campo = within(janela).getByRole('group', { name: 'Características' })
  return { janela, campo, aoSalvar }
}

describe('o campo "Características" do formulário (TC-39)', () => {
  it('"+ Adicionar característica": título (com os já usados), tipo e texto', async () => {
    const { janela, campo, aoSalvar } = abrirFormulario()

    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Loja da praia')
    await userEvent.click(within(campo).getByRole('button', { name: '+ Adicionar característica' }))
    const titulo = within(campo).getByLabelText('Título')
    const sugestoes = document.getElementById(titulo.getAttribute('list') ?? '')
    expect([...(sugestoes?.querySelectorAll('option') ?? [])].map((opcao) => opcao.value)).toEqual([
      'Destaques',
      'Estilo',
      'Iscas',
    ])
    expect(within(campo).getByLabelText('Tipo')).toHaveValue('texto')

    await userEvent.type(titulo, ' Estilo ')
    await userEvent.type(within(campo).getByLabelText('Texto'), 'Lembrancinhas')
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        caracteristicas: [{ titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' }],
      }),
      expect.anything(),
      expect.any(Function),
    )
  })

  it('Etiquetas: começa com uma; cada uma com o nome e um ícone do app, com a prévia', async () => {
    const { janela, campo, aoSalvar } = abrirFormulario()

    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Loja da praia')
    await userEvent.click(within(campo).getByRole('button', { name: '+ Adicionar característica' }))
    await userEvent.type(within(campo).getByLabelText('Título'), 'Destaques')
    await userEvent.selectOptions(within(campo).getByLabelText('Tipo'), 'etiquetas')

    expect(within(campo).queryByLabelText('Texto')).toBeNull()
    expect(within(campo).getAllByLabelText('Etiqueta')).toHaveLength(1)
    const icone = within(campo).getByLabelText('Ícone')
    // Os ícones que o app tem, cada um uma vez, na ordem da barra, com o nome de quem usa.
    expect([...icone.querySelectorAll('option')].map((opcao) => opcao.textContent)).toEqual([
      'Sem ícone',
      'Armas',
      'Armas › Lojas de armas',
      'Armas › Lojas de armas › Regular',
      'Estilo',
      'Estilo › Casual e urbano',
      'Estilo › Calçados',
      'Outros',
    ])

    await userEvent.type(within(campo).getByLabelText('Etiqueta'), 'Camisas')
    await userEvent.selectOptions(icone, 'camiseta')
    const linha = within(campo).getByLabelText('Etiqueta').closest('li') as HTMLElement
    expect(linha.querySelector('img')).toHaveAttribute('src', urlDoIcone('camiseta', '#d6406f'))

    await userEvent.click(within(campo).getByRole('button', { name: '+ Etiqueta' }))
    await userEvent.type(within(campo).getAllByLabelText('Etiqueta')[1] as HTMLElement, 'Bonés')
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        caracteristicas: [
          {
            titulo: 'Destaques',
            tipo: 'etiquetas',
            etiquetas: [
              { nome: 'Camisas', icone: 'camiseta' },
              { nome: 'Bonés', icone: null },
            ],
          },
        ],
      }),
      expect.anything(),
      expect.any(Function),
    )
  })

  it('sem título, sem texto ou com etiqueta sem nome: erro na linha, não salva', async () => {
    const { janela, campo, aoSalvar } = abrirFormulario()

    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Loja da praia')
    await userEvent.click(within(campo).getByRole('button', { name: '+ Adicionar característica' }))
    await userEvent.click(within(campo).getByRole('button', { name: '+ Adicionar característica' }))
    await userEvent.selectOptions(
      within(campo).getAllByLabelText('Tipo')[1] as HTMLElement,
      'etiquetas',
    )
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).not.toHaveBeenCalled()
    const [titulo] = within(campo).getAllByLabelText('Título')
    expect(titulo).toHaveAttribute('aria-invalid', 'true')
    expect(titulo).toHaveAccessibleDescription('Dê um título.')
    expect(within(campo).getByLabelText('Texto')).toHaveAccessibleDescription('Escreva o texto.')
    expect(within(campo).getByLabelText('Etiqueta')).toHaveAccessibleDescription(
      'Dê o nome da etiqueta.',
    )
  })

  it('Editar abre com as do local; trocar o tipo guarda o outro valor; "Tirar"', async () => {
    const { campo, aoSalvar, janela } = abrirFormulario({
      inicial: camposDoLocal({ ...local(), coletado: false }),
    })

    expect(
      within(campo)
        .getAllByLabelText('Título')
        .map((titulo) => (titulo as HTMLInputElement).value),
    ).toEqual(['Estilo', 'Destaques'])
    expect(within(campo).getAllByLabelText('Etiqueta')).toHaveLength(3)

    // Estilo vira etiquetas e volta: o texto continua lá.
    const [tipoDoEstilo] = within(campo).getAllByLabelText('Tipo')
    await userEvent.selectOptions(tipoDoEstilo as HTMLElement, 'etiquetas')
    await userEvent.selectOptions(tipoDoEstilo as HTMLElement, 'texto')
    expect(within(campo).getByLabelText('Texto')).toHaveValue('Lembrancinhas')

    await userEvent.click(within(campo).getByRole('button', { name: 'Tirar a etiqueta “Bonés”' }))
    await userEvent.click(within(campo).getByRole('button', { name: 'Tirar “Estilo”' }))
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        caracteristicas: [
          {
            titulo: 'Destaques',
            tipo: 'etiquetas',
            etiquetas: [
              { nome: 'Camisas', icone: 'camiseta' },
              { nome: 'Outros', icone: 'shopping-bag' },
            ],
          },
        ],
      }),
      expect.anything(),
      expect.any(Function),
    )
  })

  it('até 10 características e 10 etiquetas: depois, o "+" some', async () => {
    const muitas: Caracteristica[] = Array.from({ length: 10 }, (_, indice) => ({
      titulo: `T${indice}`,
      tipo: 'etiquetas',
      etiquetas: Array.from({ length: indice === 0 ? 10 : 1 }, (__, posicao) => ({
        nome: `E${posicao}`,
        icone: null,
      })),
    }))
    const { campo } = abrirFormulario({
      inicial: camposDoLocal({ ...local({ caracteristicas: muitas }), coletado: false }),
    })

    expect(within(campo).queryByRole('button', { name: '+ Adicionar característica' })).toBeNull()
    expect(within(campo).getAllByRole('button', { name: '+ Etiqueta' })).toHaveLength(9)
  })
})
