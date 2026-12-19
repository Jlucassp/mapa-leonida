import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState, type ComponentProps } from 'react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SEM_FILTROS, type Filtros } from '../../lib/busca'
import type { Classe } from '../../lib/classes'
import { camposDoLocal, type CamposDoFormulario } from '../../lib/validacao'
import { VISTA_INICIAL, type Vista } from '../barra/vista'
import { MapaLeonida } from '../mapa/MapaLeonida'
import type { Categoria, Local } from './api'
import { CamadaPinos } from './CamadaPinos'
import { ConfirmarExclusao } from './ConfirmarExclusao'
import { juntarLocais, regioesUsadas, trocarNaLista } from './consultas'
import { CartaoDoLocal } from './CartaoDoLocal'
import { FormularioLocal } from './FormularioLocal'
import { ListaDeLocais } from './ListaDeLocais'
import { PainelLocais } from './PainelLocais'
import { Progresso } from './Progresso'
import {
  classesDoPino,
  corSegura,
  focarLocal,
  ehIconeSolto,
  iconeDoLocal,
  iconeDoPino,
  pintarPino,
  rotuloDoPino,
  svgDoIcone,
  svgDoMiniPino,
  urlDoIcone,
} from './pino'

// TC-01 e TC-02 (US-04), TC-03 e TC-08 (US-05), TC-09 (US-06), TC-05 (US-07), TC-10
// (US-08), TC-04 (US-10), TC-14 (US-11), TC-15 (US-12), TC-16 (US-13), TC-19 (US-18), TC-21
// (US-21), TC-27 a TC-29 (US-23) e TC-32 (US-24) de docs/06-testes.md, mais o painel.

const CATEGORIAS: Categoria[] = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'carro', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]
const POR_CATEGORIA = new Map(CATEGORIAS.map((categoria) => [categoria.id, categoria]))

// As gangues de Operações ilegais (#89): cada uma com o desenho dela no octógono da máscara.
const GANGUES = [
  'kingfishers',
  'kolt-e-associados',
  'm7',
  'la-polilla-negra',
  'capitulo-final',
  'san4san',
  'ptt-youngins',
  'irmaos-guardia',
]
// Os desenhos da #97 e a cor de cada um: Atividades, Lojas de armas, Comidas e Bebidas e Estilo.
const DA_97: [string, string][] = [
  ['peixe', '#9eb6f4'],
  ['golfe', '#9eb6f4'],
  ['halter', '#92a2dc'],
  ['loja-de-armas', '#fedfda'],
  ['loja-de-armas-r', '#fedfda'],
  ['loja-de-armas-p', '#fedfda'],
  ['cesta', '#d9e6f9'],
  ['hamburguer', '#d9e6f9'],
  ['garfo-e-faca', '#bec9db'],
  ['garrafa', '#d9e6f9'],
  ['taca', '#bec9db'],
  ['food-truck', '#f9f9f9'],
  ['camiseta', '#ffdad5'],
  ['camisa-havaiana', '#debfbc'],
  ['camiseta-rasgada', '#ffdad5'],
  ['tenis', '#debfbc'],
  ['tesoura', '#debfbc'],
  ['tatuagem', '#dfbfbd'],
]
// Algumas das classes de veículos da migração, fora de ordem de propósito.
function classe(
  id: string,
  nome: string,
  ordem: number,
  pai_id: string | null = null,
  categoria_id = 'veiculo',
): Classe {
  return { id, categoria_id, grupo: null, nome, ordem, icone: null, pai_id }
}
const CLASSES: Classe[] = [
  classe('retro', 'Retrôs', 25, 'distintos'),
  classe('coupe', 'Coupés', 1, 'carros'),
  classe('distintos', 'Distintos', 6),
  classe('sedan', 'Sedans', 5, 'carros'),
  classe('aeronave', 'Aeronaves', 4),
  classe('carros', 'Carros', 1),
  classe('caminhao', 'Caminhões', 1, 'veiculos-de-servico'),
  classe('veiculos-de-servico', 'Serviço', 5),
]
const POR_CLASSE = new Map(CLASSES.map((classe) => [classe.id, classe]))
const SEM_PRINTS = { lista: [], carregando: false, erro: false, aoTentarDeNovo: vi.fn() }

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'u1',
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    classe_id: null,
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola'],
    detalhes: 'Entrar pelo portão dos fundos',
    pauta: null,
    status: 'confirmado',
    coletado: false,
    x: 0.42,
    y: 0.67,
    area: null,
    caracteristicas: [],
    criado_em: '2026-12-01T00:00:00Z',
    atualizado_em: '2026-12-01T00:00:00Z',
    ...campos,
  }
}

function abrirFormulario(
  aoSalvar = vi.fn(() => Promise.resolve<string | null>(null)),
  { titulo = 'Novo local', inicial }: { titulo?: string; inicial?: CamposDoFormulario } = {},
) {
  const aoCancelar = vi.fn()
  render(
    <FormularioLocal
      titulo={titulo}
      inicial={inicial}
      categorias={CATEGORIAS}
      classes={CLASSES}
      regioes={['Port Gellhorn', 'Vice City']}
      aoSalvar={aoSalvar}
      aoCancelar={aoCancelar}
    />,
  )
  return { janela: screen.getByRole('dialog', { name: titulo }), aoSalvar, aoCancelar }
}

type PropsDoCartao = ComponentProps<typeof CartaoDoLocal>

/** O cartão com ações de mentira; `troca` muda só o que o teste precisa. */
function propsDoCartao(troca: Partial<PropsDoCartao> = {}): PropsDoCartao {
  return {
    local: local(),
    papel: 'admin',
    categoria: CATEGORIAS[0],
    prints: SEM_PRINTS,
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

describe('FormularioLocal', () => {
  it('abre com o foco no nome e as categorias do banco', async () => {
    const { janela } = abrirFormulario()

    expect(janela).toHaveAttribute('open')
    await vi.waitFor(() => expect(within(janela).getByLabelText('Nome do local')).toHaveFocus())
    expect(
      within(within(janela).getByLabelText('Categoria'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Armas', 'Veículos', 'Outros'])
    expect(within(janela).getByLabelText('Categoria')).toHaveValue('outro')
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
    await userEvent.selectOptions(within(janela).getByLabelText('Categoria'), 'arma')
    await userEvent.type(within(janela).getByLabelText('Região'), 'Vice City')
    await userEvent.type(
      within(janela).getByLabelText('Itens (um por linha)'),
      'Colete{enter}{enter} Pistola ',
    )
    await userEvent.selectOptions(within(janela).getByLabelText('Situação'), 'a_confirmar')
    await userEvent.click(within(janela).getByLabelText('Já peguei'))
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      {
        nome: 'Galpão do porto',
        categoria_id: 'arma',
        classe_id: '',
        subclasse_id: '',
        regiao: 'Vice City',
        itens: ['Colete', 'Pistola'],
        detalhes: '',
        caracteristicas: [],
        pauta: '',
        status: 'a_confirmar',
        coletado: true,
      },
      { novos: [], removidos: [] }, // sem prints escolhidos
      expect.any(Function),
    )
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

  it('TC-09: Editar abre preenchido com o local e salva o que mudou', async () => {
    const { janela, aoSalvar } = abrirFormulario(undefined, {
      titulo: 'Editar local',
      inicial: camposDoLocal(local({ pauta: 'Guia do porto', status: 'a_confirmar' })),
    })

    expect(within(janela).getByLabelText('Nome do local')).toHaveValue('Galpão do porto')
    expect(within(janela).getByLabelText('Categoria')).toHaveValue('arma')
    expect(within(janela).getByLabelText('Região')).toHaveValue('Vice City')
    expect(within(janela).getByLabelText('Itens (um por linha)')).toHaveValue('Colete\nPistola')
    expect(within(janela).getByLabelText('Descrição')).toHaveValue('Entrar pelo portão dos fundos')
    expect(within(janela).getByLabelText('Ideia de vídeo (pauta)')).toHaveValue('Guia do porto')
    expect(within(janela).getByLabelText('Situação')).toHaveValue('a_confirmar')
    expect(within(janela).getByLabelText('Já peguei')).not.toBeChecked()

    const nome = within(janela).getByLabelText('Nome do local')
    await userEvent.clear(nome)
    await userEvent.type(nome, 'Galpão 7')
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ nome: 'Galpão 7', itens: ['Colete', 'Pistola'] }),
      { novos: [], removidos: [] },
      expect.any(Function),
    )
  })

  it('TC-19: o campo Classe só aparece para uma categoria com classes, só as de cima, e salva a escolhida', async () => {
    const { janela, aoSalvar } = abrirFormulario()

    expect(within(janela).queryByLabelText('Classe')).not.toBeInTheDocument()
    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Hangar')
    await userEvent.selectOptions(within(janela).getByLabelText('Categoria'), 'veiculo')

    const classe = within(janela).getByLabelText('Classe')
    expect(classe).toHaveValue('')
    expect(
      within(classe)
        .getAllByRole('option')
        .map((opcao) => opcao.textContent),
    ).toEqual(['Sem classe', 'Carros', 'Aeronaves', 'Serviço', 'Distintos'])
    expect(within(janela).queryByLabelText('Subclasse')).not.toBeInTheDocument()

    await userEvent.selectOptions(classe, 'aeronave')
    expect(within(janela).queryByLabelText('Subclasse')).not.toBeInTheDocument()
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ categoria_id: 'veiculo', classe_id: 'aeronave', subclasse_id: '' }),
      { novos: [], removidos: [] },
      expect.any(Function),
    )
  })

  it('TC-21: classe com subclasses mostra o campo Subclasse, com as dela, e salva a escolhida', async () => {
    const { janela, aoSalvar } = abrirFormulario()

    await userEvent.type(within(janela).getByLabelText('Nome do local'), 'Garagem do Jason')
    await userEvent.selectOptions(within(janela).getByLabelText('Categoria'), 'veiculo')
    await userEvent.selectOptions(within(janela).getByLabelText('Classe'), 'carros')

    const subclasse = within(janela).getByLabelText('Subclasse')
    expect(subclasse).toHaveValue('')
    expect(
      within(subclasse)
        .getAllByRole('option')
        .map((opcao) => opcao.textContent),
    ).toEqual(['Sem subclasse', 'Coupés', 'Sedans'])

    await userEvent.selectOptions(subclasse, 'coupe')
    // Trocar a classe tira a subclasse; voltar mostra o campo vazio.
    await userEvent.selectOptions(within(janela).getByLabelText('Classe'), 'distintos')
    expect(within(janela).getByLabelText('Subclasse')).toHaveValue('')
    await userEvent.selectOptions(within(janela).getByLabelText('Classe'), 'carros')
    expect(within(janela).getByLabelText('Subclasse')).toHaveValue('')
    await userEvent.selectOptions(within(janela).getByLabelText('Subclasse'), 'sedan')
    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        categoria_id: 'veiculo',
        classe_id: 'carros',
        subclasse_id: 'sedan',
      }),
      { novos: [], removidos: [] },
      expect.any(Function),
    )
  })

  it('TC-21: Editar abre com a classe e a subclasse; trocar a categoria tira as duas', async () => {
    const { janela, aoSalvar } = abrirFormulario(undefined, {
      titulo: 'Editar local',
      inicial: camposDoLocal(local({ categoria_id: 'veiculo', classe_id: 'retro' }), POR_CLASSE),
    })

    expect(within(janela).getByLabelText('Classe')).toHaveValue('distintos')
    expect(within(janela).getByLabelText('Subclasse')).toHaveValue('retro')

    await userEvent.selectOptions(within(janela).getByLabelText('Categoria'), 'arma')
    expect(within(janela).queryByLabelText('Classe')).not.toBeInTheDocument()
    expect(within(janela).queryByLabelText('Subclasse')).not.toBeInTheDocument()
    await userEvent.selectOptions(within(janela).getByLabelText('Categoria'), 'veiculo')
    expect(within(janela).getByLabelText('Classe')).toHaveValue('')

    await userEvent.click(within(janela).getByRole('button', { name: 'Salvar' }))
    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ categoria_id: 'veiculo', classe_id: '', subclasse_id: '' }),
      { novos: [], removidos: [] },
      expect.any(Function),
    )
  })

  it('TC-26: na sugestão, sem pauta nem "Já peguei"; o botão é "Enviar sugestão" e a nota explica', async () => {
    const aoSalvar = vi.fn(() => Promise.resolve<string | null>(null))
    render(
      <FormularioLocal
        titulo="Sugerir mudança"
        modo="sugestao"
        textoDoBotao="Enviar sugestão"
        nota="A sugestão só aparece no mapa depois que o admin aprovar."
        inicial={camposDoLocal(local({ pauta: 'Só do admin', coletado: true }))}
        categorias={CATEGORIAS}
        classes={CLASSES}
        regioes={[]}
        aoSalvar={aoSalvar}
        aoCancelar={vi.fn()}
      />,
    )
    const janela = screen.getByRole('dialog', { name: 'Sugerir mudança' })

    expect(within(janela).queryByLabelText('Ideia de vídeo (pauta)')).not.toBeInTheDocument()
    expect(within(janela).queryByRole('checkbox', { name: 'Já peguei' })).not.toBeInTheDocument()
    expect(
      within(janela).getByText('A sugestão só aparece no mapa depois que o admin aprovar.'),
    ).toBeVisible()
    await userEvent.click(within(janela).getByRole('button', { name: 'Enviar sugestão' }))
    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ nome: 'Galpão do porto', itens: ['Colete', 'Pistola'] }),
      { novos: [], removidos: [] },
      expect.any(Function),
    )
  })

  it('Cancelar fecha sem salvar', async () => {
    const { janela, aoSalvar, aoCancelar } = abrirFormulario()

    await userEvent.click(within(janela).getByRole('button', { name: 'Cancelar' }))

    expect(aoCancelar).toHaveBeenCalled()
    expect(aoSalvar).not.toHaveBeenCalled()
  })
})

describe('PainelLocais', () => {
  const basico: ComponentProps<typeof PainelLocais> = {
    papel: 'admin',
    carregando: false,
    erro: false,
    locais: [],
    categorias: POR_CATEGORIA,
    classes: POR_CLASSE,
    filtros: SEM_FILTROS,
    aoMudarFiltros: vi.fn(),
    vista: VISTA_INICIAL,
    aoMudarVista: vi.fn(),
    aoSelecionar: vi.fn(),
    aoTentarDeNovo: vi.fn(),
  }

  it.each<[Partial<ComponentProps<typeof PainelLocais>>, string]>([
    [{ carregando: true }, 'Carregando os locais…'],
    [{}, 'Nenhum local ainda. Use + Novo local e toque no mapa.'],
    [{ papel: 'usuario' }, 'Nenhum local ainda. Use Sugerir local novo e toque no mapa.'],
    [{ papel: 'visitante' }, 'Nenhum local ainda.'],
  ])('estado %o', (estado, texto) => {
    const { container } = render(<PainelLocais {...basico} {...estado} />)

    expect(container).toHaveTextContent(texto)
  })

  /** O painel com a busca, os filtros e a vista de verdade (estado), como na tela. */
  function Painel(props: Partial<ComponentProps<typeof PainelLocais>>) {
    const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
    const [vista, setVista] = useState<Vista>(VISTA_INICIAL)
    return (
      <PainelLocais
        {...basico}
        {...props}
        filtros={filtros}
        aoMudarFiltros={setFiltros}
        vista={vista}
        aoMudarVista={setVista}
      />
    )
  }

  const coluna = () => screen.getByRole('navigation', { name: 'Categorias' })
  const tituloDaVista = () => screen.getByRole('heading', { level: 2 })

  it('TC-10: "Sem posição no mapa (n)" leva aos sem posição, em ordem; "voltar" devolve o foco', async () => {
    const aoSelecionar = vi.fn()
    render(
      <Painel
        aoSelecionar={aoSelecionar}
        locais={[
          local(),
          local({ id: 's1', nome: 'Rádio pirata', x: null, y: null, itens: [] }),
          local({
            id: 's2',
            nome: 'Ilha do farol',
            x: null,
            y: null,
            regiao: null,
            categoria_id: 'veiculo',
            coletado: true,
          }),
        ]}
      />,
    )

    const botao = screen.getByRole('button', { name: /Sem posição no mapa \(2\)/ })
    await userEvent.click(botao)

    expect(tituloDaVista()).toHaveTextContent('Sem posição no mapa')
    expect(tituloDaVista()).toHaveFocus()
    expect(screen.queryByRole('navigation', { name: 'Categorias' })).not.toBeInTheDocument()
    const secao = screen.getByRole('region', { name: 'Sem posição no mapa (2)' })
    expect(
      within(secao)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Ilha do farolVeículos · já peguei2 itens', 'Rádio pirataVice City0 itens'])
    await userEvent.click(within(secao).getByRole('button', { name: /Rádio pirata/ }))
    expect(aoSelecionar).toHaveBeenCalledWith('s1')

    await userEvent.click(screen.getByRole('button', { name: 'Voltar para Categorias' }))
    expect(coluna()).toBeVisible()
    expect(screen.getByRole('button', { name: /Sem posição no mapa \(2\)/ })).toHaveFocus()
  })

  it('sem nenhum local sem posição, o atalho "Sem posição no mapa" não aparece', () => {
    render(<Painel locais={[local()]} />)

    expect(screen.queryByRole('button', { name: /Sem posição/ })).not.toBeInTheDocument()
  })

  const TRES = [
    local({ id: 'a', nome: 'Posto da praia', itens: [], regiao: 'Port Gellhorn' }),
    local({ id: 'b', nome: 'Galpão do porto', itens: ['Pístola', 'Colete'] }),
    local({ id: 'c', nome: 'Mirante', itens: [], regiao: 'Norte' }),
  ]

  it('TC-14: buscar sem acento mostra os resultados em ordem e diz quantos achou; Esc no campo apaga', async () => {
    const aoSelecionar = vi.fn()
    render(<Painel locais={TRES} aoSelecionar={aoSelecionar} />)
    const busca = screen.getByRole('searchbox', { name: 'Buscar' })

    await userEvent.type(busca, 'o')
    const lista = screen.getByRole('region', { name: '3 locais no mapa' })
    expect(
      within(lista)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual([
      'Galpão do portoVice City2 itens',
      'MiranteNorte0 itens',
      'Posto da praiaPort Gellhorn0 itens',
    ])
    // Com busca, a lista toma o lugar da coluna de ícones.
    expect(screen.queryByRole('navigation', { name: 'Categorias' })).not.toBeInTheDocument()
    await userEvent.click(within(lista).getByRole('button', { name: /Mirante/ }))
    expect(aoSelecionar).toHaveBeenCalledWith('c')

    await userEvent.clear(busca)
    await userEvent.type(busca, 'pistola')
    expect(screen.getByText('1 local encontrado.')).toHaveAttribute('role', 'status')
    expect(
      within(screen.getByRole('region', { name: '1 local no mapa' })).getByRole('button'),
    ).toHaveTextContent('Galpão do porto')

    await userEvent.keyboard('{Escape}')
    expect(busca).toHaveValue('')
    expect(coluna()).toBeVisible()
  })

  it('TC-14: nada encontrado → "Nada com essa busca." e "Limpar busca" (o foco volta à busca)', async () => {
    render(<Painel locais={TRES} />)
    const busca = screen.getByRole('searchbox', { name: 'Buscar' })

    await userEvent.type(busca, 'helicóptero')
    expect(screen.getByText('Nada com essa busca.')).toBeVisible()
    expect(screen.queryByRole('region', { name: /no mapa/ })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }))
    expect(busca).toHaveValue('')
    expect(busca).toHaveFocus()
  })

  const QUATRO = [
    local({ id: 'a', nome: 'Galpão do porto', categoria_id: 'arma', regiao: 'Vice City' }),
    local({ id: 'b', nome: 'Posto da praia', categoria_id: 'veiculo', coletado: true }),
    local({ id: 'c', nome: 'Garagem', categoria_id: 'veiculo', regiao: 'Norte' }),
    local({ id: 'd', nome: 'Rádio pirata', categoria_id: 'outro', x: null, y: null }),
  ]
  const nomesNaLista = () =>
    screen
      .queryAllByRole('region', { name: /no mapa/ })
      .flatMap((regiao) => within(regiao).getAllByRole('button'))
      .map((item) => item.querySelector('strong')?.textContent)

  it('TC-15: "Só o que ainda não encontrei" esconde os encontrados (na busca e nas contagens)', async () => {
    render(<Painel locais={QUATRO} />)

    await userEvent.click(screen.getByRole('checkbox', { name: 'Só o que ainda não encontrei' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'a')

    expect(nomesNaLista()).toEqual(['Rádio pirata', 'Galpão do porto', 'Garagem'])
  })

  it('TC-15: filtros e busca combinam; sem resultado, "Limpar busca e filtros" volta tudo', async () => {
    render(<Painel locais={QUATRO} />)

    await userEvent.click(within(coluna()).getByRole('button', { name: 'Veículos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Esconder todos' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'norte')

    expect(screen.getByText('Nada com esses filtros.')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca e filtros' }))

    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Esconder todos' })).toBeVisible()
  })

  it('TC-27: a coluna tem um ícone por categoria, na ordem, com o nome no rótulo; abre a primeira', async () => {
    render(<Painel locais={QUATRO} />)

    const botoes = within(coluna()).getAllByRole('button')
    expect(botoes.map((botao) => botao.getAttribute('aria-label'))).toEqual([
      'Armas',
      'Veículos',
      'Outros',
    ])
    for (const botao of botoes) {
      expect(botao.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    expect(botoes[0]).toHaveAttribute('aria-current', 'true')
    expect(tituloDaVista()).toHaveTextContent('Armas')

    await userEvent.click(within(coluna()).getByRole('button', { name: 'Veículos' }))
    expect(botoes[0]).not.toHaveAttribute('aria-current')
    expect(botoes[1]).toHaveAttribute('aria-current', 'true')
    expect(tituloDaVista()).toHaveTextContent('Veículos')
  })

  it('TC-27: as classes da categoria em linhas, na ordem, com o ícone e quantos locais', async () => {
    render(
      <Painel
        locais={[
          ...QUATRO,
          local({ id: 'e', nome: 'Garagem do Jason', categoria_id: 'veiculo', classe_id: 'coupe' }),
          local({ id: 'f', nome: 'Hangar', categoria_id: 'veiculo', classe_id: 'aeronave' }),
        ]}
      />,
    )
    await userEvent.click(within(coluna()).getByRole('button', { name: 'Veículos' }))

    const linhas = screen.getAllByRole('listitem').filter((linha) => !coluna().contains(linha))
    expect(
      linhas.map((linha) => [
        within(linha).getAllByRole('button', { pressed: true })[0]?.textContent,
        within(linha).getByText(/ loca(l|is)$/).textContent,
      ]),
    ).toEqual([
      ['Sem classe', '2 locais'],
      ['Carros', '1 local'],
      ['Aeronaves', '1 local'],
      ['Serviço', '0 locais'],
      ['Distintos', '0 locais'],
    ])
    const carros = screen.getByRole('button', { name: 'Carros' })
    expect(carros.querySelector('img')).toHaveAttribute('src', urlDoIcone('carro', '#2a7de1'))
    expect(carros).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Ver as subclasses de Carros' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Ver os locais de Aeronaves' })).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Ver os locais de Veículos sem classe' }),
    ).toBeVisible()
  })

  it('TC-27: tocar na linha esconde e mostra a classe; a mãe leva as subclasses ("mixed" se só parte)', async () => {
    const aoMudarFiltros = vi.fn()
    function Espiao() {
      const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
      const [vista, setVista] = useState<Vista>({ tipo: 'categoria', categoriaId: 'veiculo' })
      return (
        <PainelLocais
          {...basico}
          locais={QUATRO}
          filtros={filtros}
          aoMudarFiltros={(novos) => {
            aoMudarFiltros(novos)
            setFiltros(novos)
          }}
          vista={vista}
          aoMudarVista={setVista}
        />
      )
    }
    render(<Espiao />)
    const carros = screen.getByRole('button', { name: 'Carros' })

    await userEvent.click(carros)
    expect(carros).toHaveAttribute('aria-pressed', 'false')
    expect([...(aoMudarFiltros.mock.lastCall?.[0] as Filtros).ocultos].sort()).toEqual([
      'classe:carros',
      'classe:coupe',
      'classe:sedan',
    ])

    // Dentro de Carros, mostrar só os Coupés: a mãe fica "em parte".
    await userEvent.click(screen.getByRole('button', { name: 'Ver as subclasses de Carros' }))
    expect(tituloDaVista()).toHaveTextContent('Carros')
    expect(tituloDaVista()).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Coupés' }))
    expect(screen.getByRole('button', { name: 'Coupés' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Sedans' })).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(screen.getByRole('button', { name: 'Voltar para Veículos' }))
    expect(screen.getByRole('button', { name: 'Ver as subclasses de Carros' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Carros' })).toHaveAttribute('aria-pressed', 'mixed')

    // "Mostrar todos" (algo escondido) mostra a categoria inteira.
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar todos' }))
    expect(screen.getByRole('button', { name: 'Carros' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Esconder todos' }))
    expect([...(aoMudarFiltros.mock.lastCall?.[0] as Filtros).ocultos]).toHaveLength(9)
  })

  it('TC-27: o "›" de uma classe sem subclasses abre os locais dela; a de outra categoria não entra', async () => {
    const aoSelecionar = vi.fn()
    render(
      <Painel
        aoSelecionar={aoSelecionar}
        locais={[
          local({ id: 'a', nome: 'Hangar sul', categoria_id: 'veiculo', classe_id: 'aeronave' }),
          local({
            id: 'b',
            nome: 'Hangar norte',
            categoria_id: 'veiculo',
            classe_id: 'aeronave',
            x: null,
            y: null,
          }),
          local({ id: 'c', nome: 'Garagem', categoria_id: 'veiculo', classe_id: 'coupe' }),
        ]}
      />,
    )
    await userEvent.click(within(coluna()).getByRole('button', { name: 'Veículos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ver os locais de Aeronaves' }))

    expect(tituloDaVista()).toHaveTextContent('Aeronaves')
    expect(screen.getByRole('region', { name: 'Sem posição no mapa (1)' })).toHaveTextContent(
      'Hangar norte',
    )
    expect(screen.getByRole('region', { name: '1 local no mapa' })).toHaveTextContent('Hangar sul')
    expect(screen.queryByText('Garagem')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Hangar sul/ }))
    expect(aoSelecionar).toHaveBeenCalledWith('a')

    await userEvent.click(screen.getByRole('button', { name: 'Voltar para Veículos' }))
    expect(screen.getByRole('button', { name: 'Ver os locais de Aeronaves' })).toHaveFocus()
  })

  it('TC-28: títulos de seção pelo grupo da classe (Roubos › "Alvos", "Locais de entrega")', async () => {
    const roubo: Categoria = { id: 'roubo', nome: 'Roubos', cor: '#2e9e5b', icone: 'x', ordem: 0 }
    const deRoubo = (id: string, nome: string, ordem: number, grupo: string | null) =>
      ({ ...classe(id, nome, ordem, null, 'roubo'), grupo }) as Classe
    const classes = new Map(
      [
        deRoubo('cofre', 'Cofres', 1, null),
        deRoubo('assalto-a-banco', 'Assaltos a banco', 2, 'Alvos'),
        deRoubo('assalto', 'Assaltos', 3, 'Alvos'),
        deRoubo('receptador', 'Receptadores', 4, 'Locais de entrega'),
        classe('receptador-randy', 'Randy', 1, 'receptador', 'roubo'),
      ].map((item) => [item.id, item]),
    )
    render(
      <Painel
        locais={[local({ categoria_id: 'roubo', classe_id: 'cofre' })]}
        categorias={new Map([[roubo.id, roubo], ...POR_CATEGORIA])}
        classes={classes}
      />,
    )

    expect(tituloDaVista()).toHaveTextContent('Roubos')
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((titulo) => titulo.textContent),
    ).toEqual(['Alvos', 'Locais de entrega'])
    const nomes = (lista: HTMLElement | undefined) =>
      within(lista ?? document.createElement('ul'))
        .getAllByRole('button', { pressed: true })
        .map((botao) => botao.textContent)
    const [semTitulo, alvos, entrega] = screen
      .getAllByRole('list')
      .filter((lista) => !coluna().contains(lista))
    expect(nomes(semTitulo)).toEqual(['Cofres'])
    expect(nomes(alvos)).toEqual(['Assaltos a banco', 'Assaltos'])
    expect(nomes(entrega)).toEqual(['Receptadores'])

    await userEvent.click(screen.getByRole('button', { name: 'Ver as subclasses de Receptadores' }))
    expect(screen.getByRole('button', { name: 'Randy' })).toBeVisible()
  })

  it('TC-29: a barrinha colorida marca as categorias com algum pino à mostra', async () => {
    render(<Painel locais={QUATRO} />)
    const barrinha = (nome: string) =>
      within(coluna()).getByRole('button', { name: nome }).parentElement?.querySelector('rect')

    expect(barrinha('Armas')).toHaveAttribute('fill', '#e4572e')
    expect(barrinha('Veículos')).toHaveAttribute('fill', '#2a7de1')
    // Outros só tem um local sem posição: nada no mapa.
    expect(barrinha('Outros')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Esconder todos' }))
    expect(barrinha('Armas')).toBeNull()
    expect(barrinha('Veículos')).not.toBeNull()
  })

  it('TC-19: a lista mostra o nome da classe; a busca acha pela classe e pela classe-mãe', async () => {
    render(
      <Painel
        locais={[
          ...TRES,
          local({ id: 'd', nome: 'Garagem', categoria_id: 'veiculo', classe_id: 'coupe' }),
          local({ id: 'e', nome: 'Ferro-velho', categoria_id: 'veiculo', classe_id: 'retro' }),
        ]}
      />,
    )

    const busca = screen.getByRole('searchbox', { name: 'Buscar' })
    await userEvent.type(busca, 'coupe')
    expect(screen.getByRole('status')).toHaveTextContent('1 local encontrado.')
    expect(screen.getByRole('button', { name: /Garagem/ })).toHaveTextContent(
      'GaragemVice City · Coupés2 itens',
    )

    await userEvent.clear(busca)
    await userEvent.type(busca, 'distintos')
    expect(screen.getByRole('button', { name: /Ferro-velho/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: /Garagem/ })).not.toBeInTheDocument()
  })

  it('#75, #79: a lista mostra o pino do local: o da classe, o da mãe ou o da categoria', async () => {
    const exploracao: Categoria = {
      id: 'exploracao',
      nome: 'Exploração',
      cor: '#0e9b9b',
      icone: 'lupa',
      ordem: 4,
    }
    const daExploracao = (id: string, icone: string | null, pai_id: string | null = null) =>
      ({ id, categoria_id: 'exploracao', grupo: null, nome: id, ordem: 1, icone, pai_id }) as Classe
    const extras = [
      daExploracao('meditacao', 'meditacao'),
      daExploracao('ahol-sniffs-glue', 'ahol'),
      daExploracao('ahol-pneus', null, 'ahol-sniffs-glue'),
    ]
    const meditar = local({
      id: 'm',
      nome: 'Pedra da meditação',
      categoria_id: 'exploracao',
      classe_id: 'meditacao',
    })
    const props = {
      locais: [
        meditar,
        local({ id: 'p', nome: 'Pneu', categoria_id: 'exploracao', classe_id: 'ahol-pneus' }),
        local({ id: 's', nome: 'Sem classe', categoria_id: 'exploracao' }),
        local({ id: 'g', nome: 'Garagem', categoria_id: 'veiculo' }),
      ],
      categorias: new Map([...POR_CATEGORIA, [exploracao.id, exploracao]]),
      classes: new Map([...POR_CLASSE, ...extras.map((item) => [item.id, item] as const)]),
    }
    render(<Painel {...props} />)
    // Todos são de Vice City: a busca lista os quatro.
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'vice')
    const iconeDoItem = (nome: RegExp) =>
      screen.getByRole('button', { name: nome }).querySelector('img')

    expect(iconeDoItem(/Pedra da meditação/)).toHaveAttribute(
      'src',
      urlDoIcone('meditacao', '#0e9b9b'),
    )
    expect(iconeDoItem(/Pneu/)).toHaveAttribute('src', urlDoIcone('ahol', '#0e9b9b'))
    expect(iconeDoItem(/Sem classe/)).toHaveAttribute('src', urlDoIcone('lupa', '#0e9b9b'))
    expect(iconeDoItem(/Garagem/)).toHaveAttribute('src', urlDoIcone('carro', '#2a7de1'))
  })

  it('TC-16: o progresso fica logo abaixo da busca e conta todos os locais, não só os filtrados', async () => {
    render(<Painel locais={QUATRO} />)
    const progresso = screen.getByRole('progressbar', {
      name: 'Encontrei 1 de 4 locais (25 %).',
    })

    expect(progresso).toHaveAttribute('value', '1')
    expect(progresso).toHaveAttribute('max', '4')
    const busca = screen.getByRole('searchbox', { name: 'Buscar' })
    expect(busca.compareDocumentPosition(progresso)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await userEvent.type(busca, 'norte')
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Encontrei 1 de 4 locais (25 %).')
  })

  it('TC-25: sem login, a busca e as classes aparecem, mas sem o progresso nem o "Só o que ainda não encontrei"', () => {
    render(<Painel papel="visitante" locais={QUATRO} />)

    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toBeVisible()
    expect(coluna()).toBeVisible()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('Só o que ainda não encontrei')).not.toBeInTheDocument()
  })

  it('sem nenhum local, não há busca', () => {
    render(<Painel locais={[]} />)

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('erro ao carregar oferece tentar de novo', async () => {
    const aoTentarDeNovo = vi.fn()
    render(<PainelLocais {...basico} erro aoTentarDeNovo={aoTentarDeNovo} />)

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(aoTentarDeNovo).toHaveBeenCalled()
  })
})

describe('CartaoDoLocal (TC-32)', () => {
  const acoes = () => screen.getByRole('group', { name: 'Ações do local' })
  const nomesDasAcoes = () =>
    within(acoes())
      .getAllByRole('button')
      .map((botao) => botao.getAttribute('aria-label'))

  it('mostra o nome, a classe (com a mãe) e o ícone, a categoria, a região, a situação e o texto', () => {
    const coupe = local({ categoria_id: 'veiculo', classe_id: 'coupe', pauta: 'Vídeo do porto' })
    render(
      <CartaoDoLocal
        {...propsDoCartao({
          local: coupe,
          categoria: CATEGORIAS[1],
          classe: POR_CLASSE.get('coupe'),
          mae: POR_CLASSE.get('carros'),
        })}
      />,
    )
    const cartao = screen.getByRole('article', { name: 'Galpão do porto' })

    expect(within(cartao).getByRole('heading', { level: 2 })).toHaveTextContent('Galpão do porto')
    const classeDoLocal = within(cartao).getByText('Carros › Coupés')
    expect(classeDoLocal.querySelector('img')).toHaveAttribute(
      'src',
      urlDoIcone('carro', '#2a7de1'),
    )
    expect(classeDoLocal.querySelector('img')).toHaveAttribute('alt', '')
    expect(within(cartao).getByText('Veículos · Vice City · Confirmado')).toBeVisible()
    expect(within(cartao).getByText('Colete')).toBeVisible()
    expect(within(cartao).getByText('Entrar pelo portão dos fundos')).toBeVisible()
    expect(within(cartao).getByRole('heading', { name: 'Ideia de vídeo' })).toBeVisible()
    expect(within(cartao).getByText('Vídeo do porto')).toBeVisible()
  })

  it('sem classe, a categoria fica no lugar dela (e não se repete); sem pauta, sem "Ideia de vídeo"', () => {
    render(<CartaoDoLocal {...propsDoCartao()} />)

    expect(screen.getByText('Armas')).toBeVisible()
    expect(screen.getByText('Vice City · Confirmado')).toBeVisible()
    expect(screen.queryByText('Ideia de vídeo')).not.toBeInTheDocument()
  })

  it('TC-03: os itens em etiquetas, os repetidos juntos ("×2"), e a descrição embaixo, sem títulos (#93)', () => {
    render(
      <CartaoDoLocal
        {...propsDoCartao({
          local: local({ itens: ['Cofre', 'Revólver', 'cofre '], detalhes: 'Capítulo 2' }),
        })}
      />,
    )
    const etiquetas = screen.getByRole('list', { name: 'Itens' })

    expect(
      within(etiquetas)
        .getAllByRole('listitem')
        .map((etiqueta) => etiqueta.textContent),
    ).toEqual(['Cofre ×2', 'Revólver'])
    expect(
      etiquetas.compareDocumentPosition(screen.getByText('Capítulo 2')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'O que tem aqui' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Como chegar/ })).not.toBeInTheDocument()
  })

  it('TC-03: sem itens nem descrição, nada no lugar; texto com tags aparece como texto', () => {
    render(
      <CartaoDoLocal
        {...propsDoCartao({
          local: local({
            itens: [],
            detalhes: null,
            nome: '<b>Não é negrito</b>',
            status: 'a_confirmar',
          }),
          categoria: undefined,
        })}
      />,
    )

    expect(screen.queryByRole('list', { name: 'Itens' })).not.toBeInTheDocument()
    expect(screen.queryByText('Nada anotado ainda.')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '<b>Não é negrito</b>' })).toBeVisible()
    expect(screen.getByText('Outros')).toBeVisible()
    expect(screen.getByText('Vice City · A confirmar')).toBeVisible()
  })

  it('o primeiro print fica no alto, antes do nome, e abre a tela cheia', async () => {
    const print = {
      id: 'p1',
      local_id: 'l1',
      owner_id: 'u1',
      caminho: 'u1/l1/p1.webp',
      largura: 1920,
      altura: 1080,
      ordem: 0,
      criado_em: '2026-12-01T00:00:00Z',
      url: 'https://supabase.exemplo/sign/p1.webp?token=t',
    }
    render(
      <CartaoDoLocal {...propsDoCartao({ prints: { ...SEM_PRINTS, lista: [print, print] } })} />,
    )
    const capa = screen.getByRole('button', { name: 'Abrir print 1 de 2' })

    expect(
      capa.compareDocumentPosition(screen.getByRole('heading', { level: 2 })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await userEvent.click(capa)
    expect(screen.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })).toBeVisible()
  })

  it('ao abrir, ao trocar de local e a cada novo pedido (tocar de novo no pino), o foco vem para o cartão', () => {
    const props = propsDoCartao()
    const { rerender } = render(<CartaoDoLocal {...props} />)
    expect(screen.getByRole('article', { name: 'Galpão do porto' })).toHaveFocus()

    screen.getByRole('button', { name: 'Editar' }).focus()
    rerender(<CartaoDoLocal {...props} local={local({ id: 'l2', nome: 'Mirante' })} />)
    expect(screen.getByRole('article', { name: 'Mirante' })).toHaveFocus()

    screen.getByRole('button', { name: 'Editar' }).focus()
    rerender(<CartaoDoLocal {...props} local={local({ id: 'l2', nome: 'Mirante' })} />)
    expect(screen.getByRole('button', { name: 'Editar' })).toHaveFocus()
    rerender(
      <CartaoDoLocal {...props} local={local({ id: 'l2', nome: 'Mirante' })} pedidoDeFoco={{}} />,
    )
    expect(screen.getByRole('article', { name: 'Mirante' })).toHaveFocus()
  })

  it('os botões pequenos só têm o ícone, com o nome no rótulo e no title; o X fecha', async () => {
    const props = propsDoCartao()
    render(<CartaoDoLocal {...props} />)

    for (const botao of screen.getAllByRole('button')) {
      const nome = botao.getAttribute('aria-label')
      expect(nome).toBeTruthy()
      expect(botao).toHaveAttribute('title', nome)
      expect(botao).toHaveTextContent('')
      expect(botao.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    // O X é o primeiro no Tab.
    expect(screen.getAllByRole('button')[0]).toHaveAccessibleName('Fechar')
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(props.aoFechar).toHaveBeenCalled()
  })

  it('TC-09: Editar e Mudar posição chamam as ações', async () => {
    const props = propsDoCartao()
    render(<CartaoDoLocal {...props} />)

    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(props.aoEditar).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Mudar posição' }))
    expect(props.aoMudarPosicao).toHaveBeenCalled()
  })

  it('TC-10: sem posição, avisa e oferece "Posicionar no mapa" no lugar de "Mudar posição"', async () => {
    const props = propsDoCartao({ local: local({ x: null, y: null }), noCanto: true })
    render(<CartaoDoLocal {...props} />)

    expect(screen.getByText('Este local ainda não tem posição no mapa.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mudar posição' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Posicionar no mapa' }))
    expect(props.aoMudarPosicao).toHaveBeenCalled()
  })

  it('TC-25: o usuário padrão não vê Editar nem Excluir; vê Sugerir mudança e Relatar problema', async () => {
    const props = propsDoCartao({ papel: 'usuario' })
    render(<CartaoDoLocal {...props} acaoDaLive={<button type="button">Pôr na live</button>} />)

    expect(nomesDasAcoes()).toEqual(['Sugerir mudança', 'Relatar problema'])
    expect(screen.queryByRole('button', { name: 'Pôr na live' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Encontrado' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Sugerir mudança' }))
    expect(props.aoSugerirMudanca).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Relatar problema' }))
    expect(props.aoRelatarProblema).toHaveBeenCalled()
  })

  it('TC-25: sem login, só vê o local (sem "Encontrado" nem ações) e o convite para entrar', () => {
    render(<CartaoDoLocal {...propsDoCartao({ papel: 'visitante' })} />)

    expect(screen.getByRole('article', { name: 'Galpão do porto' })).toBeVisible()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Ações do local' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeVisible()
    expect(
      screen.getByText('Entre para marcar o que já encontrou e sugerir mudanças.'),
    ).toBeVisible()
  })

  it('o admin vê Editar, Mudar posição, a área, a live e Excluir, nessa ordem (sem os de sugerir)', () => {
    render(
      <CartaoDoLocal
        {...propsDoCartao()}
        acaoDaLive={<button type="button" aria-label="Mostrar na live" />}
      />,
    )

    expect(nomesDasAcoes()).toEqual([
      'Editar',
      'Mudar posição',
      'Desenhar a área',
      'Mostrar na live',
      'Excluir',
    ])
  })

  it('US-25: "Desenhar a área" chama a ação; com área, vira "Mudar a área" e o cartão a descreve', async () => {
    const props = propsDoCartao()
    const { rerender } = render(<CartaoDoLocal {...props} />)

    expect(screen.queryByText(/^Área:/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Desenhar a área' }))
    expect(props.aoEditarArea).toHaveBeenCalled()

    rerender(
      <CartaoDoLocal {...props} local={local({ area: { tipo: 'circulo', raio: 250 / 18432 } })} />,
    )
    expect(screen.getByRole('button', { name: 'Mudar a área' })).toBeVisible()
    expect(screen.getByText('Área: círculo de 250 m em volta do pino.')).toBeVisible()

    const pontos = [
      [0.1, 0.1],
      [0.2, 0.1],
      [0.15, 0.2],
      [0.1, 0.2],
    ]
    rerender(<CartaoDoLocal {...props} local={local({ area: { tipo: 'regiao', pontos } })} />)
    expect(screen.getByText('Área: região de 4 pontos desenhada no mapa.')).toBeVisible()
  })

  it('US-25: sem posição, não há área para desenhar (nem para descrever)', () => {
    const area = { tipo: 'circulo', raio: 0.01 }
    render(<CartaoDoLocal {...propsDoCartao({ local: local({ x: null, y: null, area }) })} />)

    expect(screen.queryByRole('button', { name: /a área$/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Área:/)).not.toBeInTheDocument()
  })

  it('US-25: o usuário padrão vê a área descrita, mas não o botão', () => {
    const area = { tipo: 'circulo', raio: 0.1 }
    render(<CartaoDoLocal {...propsDoCartao({ papel: 'usuario', local: local({ area }) })} />)

    expect(screen.getByText('Área: círculo de 1,8 km em volta do pino.')).toBeVisible()
    expect(screen.queryByRole('button', { name: /a área$/ })).not.toBeInTheDocument()
  })

  it('com posição, não mostra o aviso de "sem posição"', () => {
    render(<CartaoDoLocal {...propsDoCartao()} />)

    expect(screen.queryByText(/ainda não tem posição/)).not.toBeInTheDocument()
  })

  it('TC-04: a caixa "Encontrado" mostra o estado e salva na hora (marcar e desmarcar)', async () => {
    const props = propsDoCartao()
    const { rerender } = render(<CartaoDoLocal {...props} />)
    const caixa = screen.getByRole('checkbox', { name: 'Encontrado' })

    expect(caixa).not.toBeChecked()
    await userEvent.click(caixa)
    expect(props.aoMarcarColetado).toHaveBeenLastCalledWith(true)

    rerender(<CartaoDoLocal {...props} local={local({ coletado: true })} />)
    expect(screen.getByRole('checkbox', { name: 'Encontrado' })).toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Encontrado' }))
    expect(props.aoMarcarColetado).toHaveBeenLastCalledWith(false)
  })

  it('TC-04: enquanto salva, outro clique espera (e a caixa continua com o foco)', async () => {
    const props = propsDoCartao({ marcandoColetado: true })
    render(<CartaoDoLocal {...props} />)
    const caixa = screen.getByRole('checkbox', { name: 'Encontrado' })

    await userEvent.click(caixa)

    expect(caixa).toHaveAttribute('aria-disabled', 'true')
    expect(caixa).toHaveFocus()
    expect(caixa).not.toBeChecked()
    expect(props.aoMarcarColetado).not.toHaveBeenCalled()
  })

  it('Excluir chama a ação (a confirmação é de quem abriu)', async () => {
    const props = propsDoCartao()
    render(<CartaoDoLocal {...props} />)

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))

    expect(props.aoExcluir).toHaveBeenCalled()
  })

  it('avisa o resultado de uma ação: sucesso como status, erro como alerta', () => {
    const props = propsDoCartao({ aviso: { texto: 'Posição atualizada.', erro: false } })
    const { rerender } = render(<CartaoDoLocal {...props} />)
    expect(screen.getByRole('status')).toHaveTextContent('Posição atualizada.')

    rerender(<CartaoDoLocal {...props} aviso={{ texto: 'Não deu para mudar.', erro: true }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Não deu para mudar.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('ConfirmarExclusao', () => {
  function abrirConfirmacao(aoConfirmar = vi.fn(() => Promise.resolve<string | null>(null))) {
    const aoCancelar = vi.fn()
    render(
      <ConfirmarExclusao
        nome="Galpão do porto"
        aoConfirmar={aoConfirmar}
        aoCancelar={aoCancelar}
      />,
    )
    const janela = screen.getByRole('dialog', { name: 'Excluir local?' })
    return { janela, aoConfirmar, aoCancelar }
  }

  it('TC-05: mostra o nome do local; o foco começa em Manter', () => {
    const { janela } = abrirConfirmacao()

    expect(janela).toHaveAttribute('open')
    expect(janela).toHaveAccessibleDescription(
      '“Galpão do porto” sai do mapa, com as anotações e os prints. Não dá para desfazer.',
    )
    expect(within(janela).getByRole('button', { name: 'Manter' })).toHaveFocus()
  })

  it('Manter fecha sem excluir', async () => {
    const { janela, aoConfirmar, aoCancelar } = abrirConfirmacao()

    await userEvent.click(within(janela).getByRole('button', { name: 'Manter' }))

    expect(aoCancelar).toHaveBeenCalled()
    expect(aoConfirmar).not.toHaveBeenCalled()
  })

  it('Excluir mostra "Excluindo…" e ignora cliques repetidos e o Manter até terminar', async () => {
    let terminar: (mensagem: string | null) => void = () => {}
    const aoConfirmar = vi.fn(() => new Promise<string | null>((resolver) => (terminar = resolver)))
    const { janela, aoCancelar } = abrirConfirmacao(aoConfirmar)

    await userEvent.click(within(janela).getByRole('button', { name: 'Excluir' }))
    const excluindo = within(janela).getByRole('button', { name: 'Excluindo…' })
    expect(excluindo).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(excluindo)
    await userEvent.click(within(janela).getByRole('button', { name: 'Manter' }))

    expect(aoConfirmar).toHaveBeenCalledTimes(1)
    expect(aoCancelar).not.toHaveBeenCalled()
    terminar(null)
  })

  it('se não excluir, avisa e deixa tentar de novo', async () => {
    const aoConfirmar = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce('Não deu para excluir agora.')
      .mockResolvedValueOnce(null)
    const { janela } = abrirConfirmacao(aoConfirmar)

    await userEvent.click(within(janela).getByRole('button', { name: 'Excluir' }))
    expect(await within(janela).findByRole('alert')).toHaveTextContent(
      'Não deu para excluir agora.',
    )

    await userEvent.click(within(janela).getByRole('button', { name: 'Excluir' }))
    expect(aoConfirmar).toHaveBeenCalledTimes(2)
  })
})

describe('CamadaPinos', () => {
  function desenharPinos(
    locais: Local[],
    selecionadoId: string | null = null,
    categorias: ReadonlyMap<string, Categoria> = POR_CATEGORIA,
    classes: ReadonlyMap<string, Classe> = POR_CLASSE,
  ) {
    const aoSelecionar = vi.fn()
    render(
      <MapaLeonida>
        <CamadaPinos
          locais={locais}
          categorias={categorias}
          classes={classes}
          selecionadoId={selecionadoId}
          aoSelecionar={aoSelecionar}
        />
      </MapaLeonida>,
    )
    return aoSelecionar
  }

  it('TC-08: um pino por local com posição, com o nome e o estado para leitores de tela', () => {
    desenharPinos(
      [
        local(),
        local({ id: 'l2', nome: 'Mirante', categoria_id: 'veiculo', coletado: true }),
        local({ id: 'l3', nome: 'Sem lugar', x: null, y: null }),
      ],
      'l1',
    )

    const galpao = screen.getByRole('button', { name: 'Galpão do porto' })
    const mirante = screen.getByRole('button', { name: 'Mirante (já peguei)' })
    expect(screen.queryByRole('button', { name: 'Sem lugar' })).not.toBeInTheDocument()

    // Aberto: por cima e com aria-current, sem mudar o desenho (#74).
    expect(galpao).toHaveClass('pino-local')
    expect(galpao).not.toHaveClass('pino-local--selecionado')
    expect(galpao).toHaveAttribute('aria-current', 'true')
    expect(galpao).toHaveAttribute('title', 'Galpão do porto')
    expect(mirante).toHaveClass('pino-local--coletado')
    expect(mirante).not.toHaveAttribute('aria-current')

    // A cor do tipo fica no elemento (o círculo herda), sem `style` no HTML do ícone (CSP).
    expect(galpao.style.getPropertyValue('--cor-do-tipo')).toBe('#e4572e')
    expect(mirante.style.getPropertyValue('--cor-do-tipo')).toBe('#2a7de1')
    expect(galpao.innerHTML).not.toContain('style')
  })

  it('#72: o pino usa o ícone da classe, quando ela tem um; senão, o do tipo', () => {
    const colecoes: Categoria = {
      id: 'colecionavel',
      nome: 'Coleções',
      cor: '#d9a106',
      icone: 'star',
      ordem: 4,
    }
    const cartas: Classe = {
      id: 'cartas-colecionaveis',
      categoria_id: 'colecionavel',
      grupo: null,
      nome: 'Cartas Colecionáveis',
      ordem: 9,
      icone: 'cards',
      pai_id: null,
    }
    desenharPinos(
      [
        local({
          id: 'l1',
          nome: 'Banca de cartas',
          categoria_id: 'colecionavel',
          classe_id: cartas.id,
        }),
        local({ id: 'l2', nome: 'Baú solto', categoria_id: 'colecionavel' }),
        local({ id: 'l3', nome: 'Garagem', categoria_id: 'veiculo', classe_id: 'coupe' }),
      ],
      null,
      new Map([...POR_CATEGORIA, [colecoes.id, colecoes]]),
      new Map([...POR_CLASSE, [cartas.id, cartas]]),
    )

    const banca = screen.getByRole('button', { name: 'Banca de cartas' })
    const desenho = (pino: HTMLElement) => pino.querySelector('svg')?.outerHTML
    // O DOM escreve as tags fechadas por extenso; o esperado passa pelo mesmo caminho.
    const esperado = (nome: string) => {
      const caixa = document.createElement('div')
      caixa.innerHTML = svgDoIcone(nome)
      return caixa.innerHTML
    }
    expect(desenho(banca)).toBe(esperado('cards'))
    expect(desenho(screen.getByRole('button', { name: 'Baú solto' }))).toBe(esperado('star'))
    // Coupés não tem ícone próprio: fica o carro de Veículos de destaque (#75).
    expect(desenho(screen.getByRole('button', { name: 'Garagem' }))).toBe(esperado('carro'))
    // As cartas são o pino inteiro, sem o círculo; os outros continuam no círculo.
    expect(banca.querySelector('.pino-local__circulo')).toBeNull()
    expect(banca.querySelector('.pino-local__solto')).not.toBeNull()
    expect(
      screen.getByRole('button', { name: 'Baú solto' }).querySelector('.pino-local__circulo'),
    ).not.toBeNull()
  })

  it('TC-08: tocar no pino, Enter ou Espaço abrem o cartão do local', () => {
    const aoSelecionar = desenharPinos([local(), local({ id: 'l2', nome: 'Mirante' })])

    fireEvent.click(screen.getByRole('button', { name: 'Mirante' }))
    expect(aoSelecionar).toHaveBeenLastCalledWith('l2')

    fireEvent.keyDown(screen.getByRole('button', { name: 'Galpão do porto' }), { key: 'Enter' })
    expect(aoSelecionar).toHaveBeenLastCalledWith('l1')

    fireEvent.keyDown(screen.getByRole('button', { name: 'Mirante' }), { key: ' ' })
    expect(aoSelecionar).toHaveBeenLastCalledWith('l2')

    fireEvent.keyDown(screen.getByRole('button', { name: 'Mirante' }), { key: 'a' })
    expect(aoSelecionar).toHaveBeenCalledTimes(3)
  })

  it('focarLocal devolve o foco ao pino do local', () => {
    desenharPinos([local(), local({ id: 'l2', nome: 'Mirante' })])

    focarLocal('l2')

    expect(screen.getByRole('button', { name: 'Mirante' })).toHaveFocus()
  })

  it('focarLocal acha o item da lista quando o local não tem pino', () => {
    render(
      <ListaDeLocais
        titulo="Sem posição no mapa (1)"
        locais={[local({ id: 's1', nome: 'Rádio pirata', x: null, y: null })]}
        categorias={POR_CATEGORIA}
        aoSelecionar={vi.fn()}
      />,
    )

    focarLocal('s1')

    expect(screen.getByRole('button', { name: /Rádio pirata/ })).toHaveFocus()
  })
})

describe('juntarLocais (#80)', () => {
  it('o "já peguei" vem da conta e a pauta, da tabela do admin (o que vier na linha não vale)', () => {
    const linhas = [local({ coletado: true, pauta: 'Velha' }), local({ id: 'l2' })]

    const juntos = juntarLocais(linhas, new Set(['l2']), new Map([['l1', 'Vídeo']]))

    expect(juntos.map((item) => [item.id, item.coletado, item.pauta])).toEqual([
      ['l1', false, 'Vídeo'],
      ['l2', true, null],
    ])
    expect(juntarLocais(linhas)[0]).toMatchObject({ coletado: false, pauta: null })
  })
})

describe('trocarNaLista', () => {
  it('troca só o local alterado e mantém a ordem', () => {
    const lista = [local(), local({ id: 'l2', nome: 'Mirante' })]

    const nova = trocarNaLista(lista, 'l2', { x: 0.1, y: 0.2 })

    expect(nova.map((item) => [item.id, item.nome, item.x, item.y])).toEqual([
      ['l1', 'Galpão do porto', 0.42, 0.67],
      ['l2', 'Mirante', 0.1, 0.2],
    ])
    expect(nova[0]).toBe(lista[0])
    expect(lista[1]?.x).toBe(0.42) // a lista antiga não muda (o cache volta para ela se der erro)
  })
})

describe('Progresso (TC-16)', () => {
  const varios = (total: number, coletados: number) =>
    Array.from({ length: total }, (_, indice) => ({ coletado: indice < coletados }))

  it.each([
    [12, 5, 'Encontrei 5 de 12 locais (41 %).'],
    [1, 0, 'Encontrei 0 de 1 local (0 %).'],
    [1, 1, 'Encontrei 1 de 1 local (100 %).'],
    [200, 199, 'Encontrei 199 de 200 locais (99 %).'], // só é 100 % quando pegou tudo
  ])('%i locais, %i pegos: "%s"', (total, coletados, texto) => {
    render(<Progresso locais={varios(total, coletados)} />)

    const barra = screen.getByRole('progressbar', { name: texto })
    expect(barra).toHaveAttribute('value', String(coletados))
    expect(barra).toHaveAttribute('max', String(total))
  })

  it('sem locais, não aparece', () => {
    const { container } = render(<Progresso locais={[]} />)

    expect(container).toBeEmptyDOMElement()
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

  it('pintarPino põe a cor pelo CSSOM, que a CSP permite, e só no formato #rrggbb', () => {
    const elemento = document.createElement('div')

    pintarPino(elemento, '#2a7de1')
    expect(elemento.style.getPropertyValue('--cor-do-tipo')).toBe('#2a7de1')
    pintarPino(elemento, 'red;background:url(x)')
    expect(elemento.style.getPropertyValue('--cor-do-tipo')).toBe('#6b7280')
    expect(String(iconeDoPino(CATEGORIAS[0]?.icone).options.html)).not.toContain('style')
    expect(String(iconeDoPino('cards').options.html)).not.toContain('style')
  })

  it('ícone desconhecido vira o círculo de "Outros"', () => {
    expect(svgDoIcone('nave')).toBe(svgDoIcone('circle'))
    expect(svgDoIcone('lupa')).toContain('<path')
    // Os de antes da #75 e da #79, que as migrações trocaram, também.
    for (const antigo of ['crosshair', 'car', 'banknote', 'paw', 'eye']) {
      expect(svgDoIcone(antigo)).toBe(svgDoIcone('circle'))
    }
  })

  it('cada ícone das categorias e das classes do banco tem desenho próprio (#70 a #97)', () => {
    const tipos = ['target', 'saco-de-dinheiro', 'flag', 'lupa', 'star', 'pistola', 'carro']
    const outros = ['shopping-bag', 'talheres', 'carro-lilas', 'exclamacao', 'cofre']
    const classes = ['cards', 'meditacao', 'laboratorio', 'livro', 'ahol', 'saque', 'salto']
    const da89 = ['ovo-de-pascoa', 'mascara', ...GANGUES, 'waink', 'basquete', 'flamingo']
    const da93 = ['seta', 'refugio', 'garagem']
    const desenhos = [
      ...tipos,
      ...outros,
      ...classes,
      ...['scoop', 'musica', 'cabide'],
      ...da89,
      ...da93,
      ...DA_97.map(([icone]) => icone),
    ].map(svgDoIcone)

    expect(new Set(desenhos).size).toBe(desenhos.length)
    expect(desenhos).not.toContain(svgDoIcone('circle'))
  })

  it.each([
    ['pistola', '#ffd464'],
    ['carro', '#ffbe46'],
    ['carro-lilas', '#d3acff'],
    ['exclamacao', '#ff6eb4'],
    ['cofre', '#ffffff'],
    ['meditacao', '#d3acff'],
    ['laboratorio', '#ad8dd9'],
    ['livro', '#bf9cef'],
    ['ahol', '#ffffff'],
    ['saque', '#ffd464'],
    ['salto', '#ffffff'],
    ['scoop', '#ffd464'],
    ['musica', '#ffffff'],
    ['cabide', '#ffffff'],
    ['ovo-de-pascoa', '#ff6eb4'],
    ['mascara', '#dfba5d'],
    ...GANGUES.map((gangue) => [gangue, '#dfba5d']),
    ['waink', '#ffffff'],
    ['basquete', '#f9f9f9'],
    ['flamingo', '#ff80b8'],
    ['refugio', '#22cbb5'],
    ['garagem', '#22cbb5'],
    ...DA_97,
  ])(
    '#75, #77, #89, #93, #97: %s é um ícone solto, pintado de %s e com o contorno preto',
    (icone, cor) => {
      const svg = svgDoIcone(icone)
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')

      expect(ehIconeSolto(icone)).toBe(true)
      expect(doc.querySelector('parsererror')).toBeNull()
      expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 96 96')
      expect(doc.querySelector(`[fill="${cor}"]`)).not.toBeNull()
      // O contorno: o traço preto (no desenho do jogo) ou o `stroke` preto (na exclamação).
      const preto = [...doc.querySelectorAll('path, g')].some(
        (parte) =>
          (parte.tagName === 'path' && !parte.hasAttribute('fill')) ||
          parte.getAttribute('stroke') === '#000',
      )
      expect(preto).toBe(true)
      expect(svg).not.toContain('style')
      expect(String(iconeDoPino(icone).options.html)).toContain('pino-local__solto')
    },
  )

  it('#97: Regular e Premium são a loja de armas com a letra num selo no canto de cima', () => {
    const loja = svgDoIcone('loja-de-armas')
    for (const icone of ['loja-de-armas-r', 'loja-de-armas-p']) {
      const svg = svgDoIcone(icone)
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const selo = doc.querySelector('circle')
      const letra = doc.querySelector('path[stroke="#000"]')

      // O mesmo desenho da loja, com o selo e a letra por cima (depois dele).
      expect(svg).toContain(loja.slice(loja.indexOf('<g'), loja.lastIndexOf('</svg>')))
      expect(selo?.getAttribute('fill')).toBe('#ffffff')
      expect(Number(selo?.getAttribute('cx'))).toBeGreaterThan(70)
      expect(Number(selo?.getAttribute('cy'))).toBeLessThan(26)
      expect(letra?.getAttribute('fill')).toBe('none')
      expect(doc.querySelector('text')).toBeNull() // traço, não fonte
    }
    expect(svgDoIcone('loja-de-armas')).not.toContain('<circle')
    expect(svgDoIcone('loja-de-armas-r')).not.toBe(svgDoIcone('loja-de-armas-p'))
  })

  it('#75: o mini pino é o desenho solto ou o círculo na cor do tipo, num SVG que vale sozinho', () => {
    const circulo = new DOMParser().parseFromString(
      svgDoMiniPino('talheres', '#9c6b30'),
      'image/svg+xml',
    )
    const fundo = circulo.querySelector('circle')

    expect(circulo.querySelector('parsererror')).toBeNull()
    expect(circulo.documentElement.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg')
    expect(fundo?.getAttribute('fill')).toBe('#9c6b30')
    expect(fundo?.getAttribute('stroke')).toBe('#fff')
    // Como imagem, o CSS do pino não chega: o traço branco do ícone vai em atributos.
    expect(circulo.querySelector('svg svg')?.getAttribute('stroke')).toBe('#fff')
    expect(svgDoMiniPino('talheres', 'red;background:url(x)')).toContain('fill="#6b7280"')
    expect(svgDoMiniPino('cofre', '#2f9e66')).toBe(svgDoIcone('cofre'))
    expect(svgDoMiniPino('cofre', '#2f9e66')).not.toContain('#2f9e66')
  })

  it('#75: urlDoIcone dá o mini pino como imagem data: (a CSP aceita), guardada por ícone e cor', () => {
    const url = urlDoIcone('flag', '#8e5bd6')

    expect(url.startsWith('data:image/svg+xml,')).toBe(true)
    expect(decodeURIComponent(url.slice('data:image/svg+xml,'.length))).toBe(
      svgDoMiniPino('flag', '#8e5bd6'),
    )
    expect(urlDoIcone('flag', '#8e5bd6')).toBe(url)
    expect(urlDoIcone('flag', '#4c51bf')).not.toBe(url)
    expect(url).not.toMatch(/[<>"# ]/)
  })

  it('#72: as cartas são um ícone solto, com as cores do desenho (atributos, sem style)', () => {
    const cartas = new DOMParser().parseFromString(svgDoIcone('cards'), 'image/svg+xml')
    const grupo = cartas.querySelector('g')

    expect(ehIconeSolto('cards')).toBe(true)
    expect(ehIconeSolto('star')).toBe(false)
    expect(ehIconeSolto(undefined)).toBe(false)
    expect(ehIconeSolto('constructor')).toBe(false)
    expect(cartas.documentElement.getAttribute('viewBox')).toBe('0 0 96 96')
    expect(cartas.querySelectorAll('rect')).toHaveLength(2)
    expect(grupo?.getAttribute('fill')).toBe('#ffd464')
    expect(grupo?.getAttribute('stroke')).toBe('#000')
    expect(svgDoIcone('cards')).not.toContain('style')
    expect(String(iconeDoPino('cards').options.html)).toContain('pino-local__solto')
    expect(String(iconeDoPino('star').options.html)).toContain('pino-local__circulo')
  })

  it('#72, #79: o ícone do local é o da classe; senão, o da mãe; senão, o da categoria', () => {
    const colecoes = { icone: 'star' }

    expect(iconeDoLocal({ icone: 'cards' }, colecoes)).toBe('cards')
    expect(iconeDoLocal({ icone: null }, colecoes)).toBe('star')
    expect(iconeDoLocal(undefined, colecoes)).toBe('star')
    expect(iconeDoLocal(undefined, undefined)).toBeUndefined()
    // Subclasse sem ícone herda o da mãe (as Cartas de Vice City Narcos, o das cartas).
    expect(iconeDoLocal({ icone: null }, colecoes, { icone: 'cards' })).toBe('cards')
    expect(iconeDoLocal({ icone: 'meditacao' }, colecoes, { icone: 'cards' })).toBe('meditacao')
    expect(iconeDoLocal({ icone: null }, colecoes, { icone: null })).toBe('star')
  })

  it('classes por estado: coletado esmaece (o aberto não muda o pino, #74)', () => {
    expect(classesDoPino()).toBe('pino-local')
    expect(classesDoPino({ coletado: true })).toBe('pino-local pino-local--coletado')
  })

  it('um ícone por tipo e estado, reaproveitado; alvo de toque de 44 px', () => {
    const arma = CATEGORIAS[0]?.icone
    const normal = iconeDoPino(arma)

    expect(iconeDoPino(arma)).toBe(normal)
    expect(iconeDoPino(arma, { coletado: true })).not.toBe(normal)
    expect(normal.options.iconSize).toEqual([44, 44])
    expect(normal.options.iconAnchor).toEqual([22, 22])
  })

  it('rótulo diz se já foi pego', () => {
    expect(rotuloDoPino({ nome: 'Galpão', coletado: false })).toBe('Galpão')
    expect(rotuloDoPino({ nome: 'Galpão', coletado: true })).toBe('Galpão (já peguei)')
  })
})
