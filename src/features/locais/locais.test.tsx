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
import { DetalheLocal } from './DetalheLocal'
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
// (US-21) e TC-27 a TC-29 (US-23) de docs/06-testes.md, mais o painel.

const CATEGORIAS: Categoria[] = [
  { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 1 },
  { id: 'veiculo', nome: 'Veículos', cor: '#2a7de1', icone: 'carro', ordem: 2 },
  { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 8 },
]
const POR_CATEGORIA = new Map(CATEGORIAS.map((categoria) => [categoria.id, categoria]))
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

type PropsDoDetalhe = ComponentProps<typeof DetalheLocal>

/** O detalhe com ações de mentira; `troca` muda só o que o teste precisa. */
function propsDoDetalhe(troca: Partial<PropsDoDetalhe> = {}): PropsDoDetalhe {
  return {
    local: local(),
    papel: 'admin',
    categoria: CATEGORIAS[0],
    prints: SEM_PRINTS,
    mudandoPosicao: false,
    marcandoColetado: false,
    aviso: null,
    aoMarcarColetado: vi.fn(),
    aoVoltar: vi.fn(),
    aoEditar: vi.fn(),
    aoMudarPosicao: vi.fn(),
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
      within(janela).getByLabelText('O que tem aqui (um item por linha)'),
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
    expect(within(janela).getByLabelText('O que tem aqui (um item por linha)')).toHaveValue(
      'Colete\nPistola',
    )
    expect(within(janela).getByLabelText('Como chegar / como pegar')).toHaveValue(
      'Entrar pelo portão dos fundos',
    )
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
    selecionado: undefined,
    prints: SEM_PRINTS,
    mudandoPosicao: false,
    marcandoColetado: false,
    aviso: null,
    filtros: SEM_FILTROS,
    aoMudarFiltros: vi.fn(),
    vista: VISTA_INICIAL,
    aoMudarVista: vi.fn(),
    aoSelecionar: vi.fn(),
    aoMarcarColetado: vi.fn(),
    aoVoltar: vi.fn(),
    aoEditar: vi.fn(),
    aoMudarPosicao: vi.fn(),
    aoExcluir: vi.fn(),
    aoSugerirMudanca: vi.fn(),
    aoRelatarProblema: vi.fn(),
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

  it('depois de excluir, a lista avisa (status)', () => {
    render(
      <PainelLocais
        {...basico}
        locais={[local()]}
        aviso={{ texto: '“Mirante” foi excluído.', erro: false }}
      />,
    )

    expect(screen.getByText('“Mirante” foi excluído.')).toHaveAttribute('role', 'status')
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

  it('#75, #79: a lista e o detalhe mostram o pino do local: o da classe, o da mãe ou o da categoria', async () => {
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
    const { rerender } = render(<Painel {...props} />)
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

    rerender(<Painel {...props} selecionado={meditar} />)
    const etiquetas = screen.getByRole('list', { name: 'Sobre o local' })
    expect(etiquetas.querySelector('img')).toHaveAttribute(
      'src',
      urlDoIcone('meditacao', '#0e9b9b'),
    )
    expect(etiquetas.querySelector('img')).toHaveAttribute('alt', '')
  })

  it('TC-19: o detalhe mostra a classe (com a mãe) numa etiqueta, logo depois da categoria', () => {
    render(
      <PainelLocais
        {...basico}
        locais={[local({ categoria_id: 'veiculo', classe_id: 'coupe' })]}
        selecionado={local({ categoria_id: 'veiculo', classe_id: 'coupe' })}
      />,
    )

    expect(screen.getByRole('list', { name: 'Sobre o local' })).toHaveTextContent(
      'VeículosCarros › CoupésVice CityConfirmado',
    )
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

describe('DetalheLocal', () => {
  it('mostra nome, tipo, região, situação, itens e como chegar', () => {
    render(<DetalheLocal {...propsDoDetalhe()} />)
    const detalhe = screen.getByRole('article', { name: 'Galpão do porto' })

    expect(within(detalhe).getByRole('list', { name: 'Sobre o local' })).toHaveTextContent(
      'ArmasVice CityConfirmado',
    )
    expect(within(detalhe).getByText('Colete')).toBeVisible()
    expect(within(detalhe).getByText('Entrar pelo portão dos fundos')).toBeVisible()
    expect(within(detalhe).queryByText('Ideia de vídeo')).not.toBeInTheDocument()
  })

  it('TC-03: sem itens, "Nada anotado ainda."; texto com tags aparece como texto', () => {
    render(
      <DetalheLocal
        {...propsDoDetalhe({
          local: local({ itens: [], nome: '<b>Não é negrito</b>', status: 'a_confirmar' }),
          categoria: undefined,
        })}
      />,
    )

    expect(screen.getByText('Nada anotado ainda.')).toBeVisible()
    expect(screen.getByRole('heading', { name: '<b>Não é negrito</b>' })).toBeVisible()
    expect(screen.getByText('A confirmar')).toBeVisible()
  })

  it('ao abrir (e ao trocar de local), o foco vai para o detalhe', () => {
    const { rerender } = render(<DetalheLocal {...propsDoDetalhe()} />)
    expect(screen.getByRole('article', { name: 'Galpão do porto' })).toHaveFocus()

    screen.getByRole('button', { name: '← Voltar' }).focus()
    rerender(<DetalheLocal {...propsDoDetalhe({ local: local({ id: 'l2', nome: 'Mirante' }) })} />)
    expect(screen.getByRole('article', { name: 'Mirante' })).toHaveFocus()
  })

  it('TC-09: Editar e Mudar posição chamam as ações; ligado, Mudar posição fica pressionado', async () => {
    const props = propsDoDetalhe()
    const { rerender } = render(<DetalheLocal {...props} />)

    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(props.aoEditar).toHaveBeenCalled()

    const mudar = screen.getByRole('button', { name: 'Mudar posição' })
    expect(mudar).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(mudar)
    expect(props.aoMudarPosicao).toHaveBeenCalled()

    rerender(<DetalheLocal {...props} mudandoPosicao />)
    expect(screen.getByRole('button', { name: 'Mudar posição' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('TC-10: sem posição, avisa e oferece "Posicionar no mapa" no lugar de "Mudar posição"', async () => {
    const props = propsDoDetalhe({ local: local({ x: null, y: null }) })
    render(<DetalheLocal {...props} />)

    expect(screen.getByText('Este local ainda não tem posição no mapa.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mudar posição' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Posicionar no mapa' }))
    expect(props.aoMudarPosicao).toHaveBeenCalled()
  })

  it('TC-25: o usuário padrão não vê Editar nem Excluir; vê Sugerir mudança e Relatar problema', async () => {
    const props = propsDoDetalhe({ papel: 'usuario' })
    render(<DetalheLocal {...props} acaoDaLive={<button type="button">Pôr na live</button>} />)

    for (const nome of ['Editar', 'Mudar posição', 'Excluir', 'Pôr na live']) {
      expect(screen.queryByRole('button', { name: nome })).not.toBeInTheDocument()
    }
    expect(screen.getByRole('checkbox', { name: 'Já peguei' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Sugerir mudança' }))
    expect(props.aoSugerirMudanca).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Relatar problema' }))
    expect(props.aoRelatarProblema).toHaveBeenCalled()
  })

  it('TC-25: sem login, só vê o local (sem "Já peguei" nem ações) e o convite para entrar', () => {
    render(<DetalheLocal {...propsDoDetalhe({ papel: 'visitante' })} />)

    expect(screen.getByRole('article', { name: 'Galpão do porto' })).toBeVisible()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar|Sugerir|Relatar|Excluir/ })).toBeNull()
    expect(screen.getByText('Entre para marcar o que já pegou e sugerir mudanças.')).toBeVisible()
  })

  it('o admin não vê os botões de sugerir (ele muda direto)', () => {
    render(<DetalheLocal {...propsDoDetalhe()} />)

    expect(screen.queryByRole('button', { name: 'Sugerir mudança' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Relatar problema' })).not.toBeInTheDocument()
  })

  it('com posição, não mostra o aviso de "sem posição"', () => {
    render(<DetalheLocal {...propsDoDetalhe()} />)

    expect(screen.queryByText(/ainda não tem posição/)).not.toBeInTheDocument()
  })

  it('TC-04: a caixa "Já peguei" mostra o estado e salva na hora (marcar e desmarcar)', async () => {
    const props = propsDoDetalhe()
    const { rerender } = render(<DetalheLocal {...props} />)
    const caixa = screen.getByRole('checkbox', { name: 'Já peguei' })

    expect(caixa).not.toBeChecked()
    await userEvent.click(caixa)
    expect(props.aoMarcarColetado).toHaveBeenLastCalledWith(true)

    rerender(<DetalheLocal {...props} local={local({ coletado: true })} />)
    expect(screen.getByRole('checkbox', { name: 'Já peguei' })).toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Já peguei' }))
    expect(props.aoMarcarColetado).toHaveBeenLastCalledWith(false)
  })

  it('TC-04: enquanto salva, outro clique espera (e a caixa continua com o foco)', async () => {
    const props = propsDoDetalhe({ marcandoColetado: true })
    render(<DetalheLocal {...props} />)
    const caixa = screen.getByRole('checkbox', { name: 'Já peguei' })

    await userEvent.click(caixa)

    expect(caixa).toHaveAttribute('aria-disabled', 'true')
    expect(caixa).toHaveFocus()
    expect(caixa).not.toBeChecked()
    expect(props.aoMarcarColetado).not.toHaveBeenCalled()
  })

  it('a ação da live (US-17) entra entre "Mudar posição" e "Excluir"', () => {
    render(
      <DetalheLocal
        {...propsDoDetalhe()}
        acaoDaLive={<button type="button">Mostrar na live</button>}
      />,
    )

    expect(screen.getAllByRole('button').map((botao) => botao.textContent)).toEqual(
      expect.arrayContaining(['Mudar posição', 'Mostrar na live', 'Excluir']),
    )
    const nomes = screen.getAllByRole('button').map((botao) => botao.textContent)
    expect(nomes.indexOf('Mostrar na live')).toBe(nomes.indexOf('Mudar posição') + 1)
    expect(nomes.indexOf('Excluir')).toBe(nomes.indexOf('Mostrar na live') + 1)
  })

  it('Excluir chama a ação (a confirmação é de quem abriu)', async () => {
    const props = propsDoDetalhe()
    render(<DetalheLocal {...props} />)

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))

    expect(props.aoExcluir).toHaveBeenCalled()
  })

  it('avisa o resultado de mudar a posição: sucesso como status, erro como alerta', () => {
    const props = propsDoDetalhe({ aviso: { texto: 'Posição atualizada.', erro: false } })
    const { rerender } = render(<DetalheLocal {...props} />)
    expect(screen.getByRole('status')).toHaveTextContent('Posição atualizada.')

    rerender(<DetalheLocal {...props} aviso={{ texto: 'Não deu para mudar.', erro: true }} />)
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

  it('TC-08: tocar no pino, Enter ou Espaço abrem o detalhe do local', () => {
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

  it('cada ícone das categorias e das classes do banco tem desenho próprio (#70 a #79)', () => {
    const tipos = ['target', 'saco-de-dinheiro', 'flag', 'lupa', 'star', 'pistola', 'carro']
    const outros = ['shopping-bag', 'talheres', 'carro-lilas', 'exclamacao', 'cofre']
    const classes = ['cards', 'meditacao', 'laboratorio', 'livro', 'ahol', 'saque', 'salto']
    const desenhos = [...tipos, ...outros, ...classes, 'scoop', 'musica', 'cabide'].map(svgDoIcone)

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
  ])('#75, #77: %s é um ícone solto, pintado de %s e com o contorno preto', (icone, cor) => {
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
