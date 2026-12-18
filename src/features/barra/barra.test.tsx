import type { User } from '@supabase/supabase-js'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, type ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Papel } from '../conta/papel'
import { ContextoSessao, type Sessao } from '../conta/sessao'
import { useImportarLocais } from '../dados/consultas'
import { useMostrarNaLive, useNovaChaveDaLive, useSobreposicao } from '../obs/consultas'
import { useSugestoes } from '../sugestoes/consultas'
import { BarraLateral, ID_DA_BARRA } from './BarraLateral'
import { ICONE_DA_CATEGORIA, ICONES_DA_BARRA, iconeDaCategoria } from './iconesDaBarra'
import { IconeDaBarra } from './IconeDaBarra'
import { RodapeDaBarra } from './RodapeDaBarra'

// TU-20, TC-30 e TC-31 de docs/06-testes.md (US-23): os ícones da coluna, a barra lateral (abre,
// esconde, vira gaveta no celular) e o menu do rodapé. Os dados das janelas que o menu abre são
// trocados por falsos: o que elas fazem está em obs.test.tsx e dados.test.tsx.

vi.mock('../sugestoes/consultas', () => ({ useSugestoes: vi.fn() }))
vi.mock('../obs/consultas', () => ({
  useSobreposicao: vi.fn(),
  useNovaChaveDaLive: vi.fn(),
  useMostrarNaLive: vi.fn(),
}))
vi.mock('../dados/consultas', () => ({ exportarLocais: vi.fn(), useImportarLocais: vi.fn() }))

beforeEach(() => {
  vi.mocked(useSugestoes).mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useSugestoes>)
  vi.mocked(useSobreposicao).mockReturnValue({
    data: undefined,
    isPending: true,
    isError: false,
  } as unknown as ReturnType<typeof useSobreposicao>)
  vi.mocked(useNovaChaveDaLive).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useNovaChaveDaLive>)
  vi.mocked(useMostrarNaLive).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useMostrarNaLive>)
  vi.mocked(useImportarLocais).mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useImportarLocais>)
})

describe('ícones da coluna (TU-20)', () => {
  it('cada categoria do jogo tem o seu ícone (os desenhos do João)', () => {
    expect(ICONE_DA_CATEGORIA).toEqual({
      pessoal: 'seta',
      missao: 'mapa',
      roubo: 'saco',
      atividade: 'haltere',
      exploracao: 'lupa',
      colecionavel: 'estrela',
      arma: 'pistola',
      veiculo: 'carro',
      servico: 'camisa',
      comida: 'talheres',
      outro: 'pontos',
    })
  })

  it('uma categoria nova (sem desenho ainda) usa os três pontinhos', () => {
    expect(iconeDaCategoria('pesca')).toBe('pontos')
    expect(iconeDaCategoria('roubo')).toBe('saco')
  })

  it('a seta, desenhada na #81, agora é a da categoria Pessoal (#93)', () => {
    expect(ICONES_DA_BARRA.seta.caminhos.length).toBeGreaterThan(0)
    expect(iconeDaCategoria('pessoal')).toBe('seta')
  })

  it('o ícone é só desenho: escondido do leitor de tela, sem foco e pintado com a cor do texto', () => {
    const { container } = render(<IconeDaBarra nome="saco" />)
    const svg = container.querySelector('svg')

    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('focusable', 'false')
    expect(svg).toHaveAttribute('fill', 'currentColor')
    expect(svg).not.toHaveAttribute('style')
    expect(container.querySelectorAll('path')).toHaveLength(ICONES_DA_BARRA.saco.caminhos.length)
  })
})

describe('BarraLateral (TC-30)', () => {
  const basico: ComponentProps<typeof BarraLateral> = {
    visivel: true,
    ehCelular: false,
    refDoEsconder: createRef(),
    aoEsconder: vi.fn(),
    children: <p>miolo</p>,
    rodape: <p>rodapé</p>,
  }

  it('tem o título do site, o botão de esconder (que diz o que controla), o miolo e o rodapé', async () => {
    const aoEsconder = vi.fn()
    render(<BarraLateral {...basico} aoEsconder={aoEsconder} />)
    const barra = screen.getByRole('complementary', { name: 'Locais' })

    expect(barra).toHaveAttribute('id', ID_DA_BARRA)
    expect(within(barra).getByRole('heading', { level: 1 })).toHaveTextContent('Mapa de Leonida')
    const esconder = within(barra).getByRole('button', { name: 'Esconder a barra lateral' })
    expect(esconder).toHaveAttribute('aria-expanded', 'true')
    expect(esconder).toHaveAttribute('aria-controls', ID_DA_BARRA)
    expect(within(barra).getByText('miolo')).toBeVisible()
    expect(within(barra).getByText('rodapé')).toBeVisible()

    await userEvent.click(esconder)
    expect(aoEsconder).toHaveBeenCalledTimes(1)
  })

  it('escondida, sai da tela e do Tab', () => {
    render(<BarraLateral {...basico} visivel={false} />)

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(document.getElementById(ID_DA_BARRA)).toHaveAttribute('hidden')
  })

  it('no computador, os créditos ficam só no mapa; o Esc não esconde a barra', async () => {
    const aoEsconder = vi.fn()
    render(<BarraLateral {...basico} aoEsconder={aoEsconder} />)

    expect(screen.queryByText(/gtadb\.org/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Esconder a barra lateral' }))
    aoEsconder.mockClear()
    screen.getByRole('button', { name: 'Esconder a barra lateral' }).focus()
    await userEvent.keyboard('{Escape}')
    expect(aoEsconder).not.toHaveBeenCalled()
  })

  it('no celular (gaveta), os créditos do mapa vêm junto e o Esc fecha', async () => {
    const aoEsconder = vi.fn()
    render(<BarraLateral {...basico} ehCelular aoEsconder={aoEsconder} />)

    expect(screen.getByRole('link', { name: 'gtadb.org' })).toBeVisible()
    screen.getByRole('button', { name: 'Esconder a barra lateral' }).focus()
    await userEvent.keyboard('{Escape}')
    expect(aoEsconder).toHaveBeenCalledTimes(1)
  })

  it('no celular, o Esc que uma janela aberta ou o campo de busca já usou não fecha a gaveta', async () => {
    const aoEsconder = vi.fn()
    render(
      <BarraLateral
        {...basico}
        ehCelular
        aoEsconder={aoEsconder}
        rodape={
          <input
            aria-label="Buscar"
            onKeyDown={(evento) => {
              if (evento.key === 'Escape') evento.preventDefault()
            }}
          />
        }
      />,
    )

    screen.getByRole('textbox', { name: 'Buscar' }).focus()
    await userEvent.keyboard('{Escape}')
    expect(aoEsconder).not.toHaveBeenCalled()
  })
})

function sessao(papel: Papel, campos: Partial<Sessao> = {}): Sessao {
  const logado = papel !== 'visitante'
  return {
    disponivel: true,
    carregando: false,
    usuario: logado ? ({ id: 'u1' } as User) : null,
    erroDoLink: null,
    enviarLink: vi.fn(() => Promise.resolve(null)),
    entrarComGithub: vi.fn(() => Promise.resolve(null)),
    sair: vi.fn(() => Promise.resolve(null)),
    esquecerErroDoLink: vi.fn(),
    ...campos,
  }
}

function renderizarRodape(papel: Papel, campos: Partial<Sessao> = {}) {
  const valor = sessao(papel, campos)
  render(
    <ContextoSessao.Provider value={valor}>
      <RodapeDaBarra
        papel={papel}
        locais={[]}
        categorias={new Map()}
        classes={new Map()}
        aoAjustar={vi.fn()}
      />
    </ContextoSessao.Provider>,
  )
  return valor
}

describe('RodapeDaBarra e o menu (TC-31)', () => {
  it('sem login: o convite e "Entrar", sem menu', () => {
    renderizarRodape('visitante')

    expect(screen.getByText('Entre para marcar o que já encontrou e sugerir locais.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()
  })

  it('conferindo a sessão: só guarda o lugar do botão', () => {
    renderizarRodape('visitante', { carregando: true })

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByText(/Entre para marcar/)).not.toBeInTheDocument()
  })

  it('usuário: "Ver suas sugestões" e o menu só com "Sair"', async () => {
    const valor = renderizarRodape('usuario')

    expect(screen.getByRole('button', { name: 'Ver suas sugestões' })).toBeVisible()
    const menu = screen.getByRole('button', { name: 'Menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()

    await userEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    const lista = document.getElementById(menu.getAttribute('aria-controls') ?? '')
    expect(lista).not.toBeNull()
    expect(
      within(lista as HTMLElement)
        .getAllByRole('button')
        .map((botao) => botao.textContent),
    ).toEqual(['Sair'])

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect(valor.sair).toHaveBeenCalled()
  })

  it('admin: o menu tem "Na live (OBS)", "Exportar e importar" e "Sair"; o Tab segue do botão para a lista', async () => {
    renderizarRodape('admin')

    expect(screen.getByRole('button', { name: 'Ver sugestões (0 aguardando)' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
    await userEvent.tab()

    expect(screen.getByRole('button', { name: 'Na live (OBS)' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Exportar e importar' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Sair' })).toHaveFocus()
  })

  it('Esc fecha o menu e devolve o foco ao botão "Menu"; um toque fora também fecha', async () => {
    renderizarRodape('admin')
    const menu = screen.getByRole('button', { name: 'Menu' })

    await userEvent.click(menu)
    await userEvent.tab()
    await userEvent.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()

    await userEvent.click(menu)
    await userEvent.click(document.body)
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('"Na live (OBS)" e "Exportar e importar" abrem a janela; ao fechar, o foco volta ao "Menu"', async () => {
    renderizarRodape('admin')
    const menu = screen.getByRole('button', { name: 'Menu' })

    await userEvent.click(menu)
    await userEvent.click(screen.getByRole('button', { name: 'Na live (OBS)' }))
    const live = screen.getByRole('dialog', { name: 'Na live (OBS)' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(within(live).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menu).toHaveFocus()

    await userEvent.click(menu)
    await userEvent.click(screen.getByRole('button', { name: 'Exportar e importar' }))
    const dados = screen.getByRole('dialog', { name: 'Exportar e importar' })
    // O jsdom não transforma o Esc em "cancel" na janela: dispara direto, como o navegador faz.
    act(() => {
      dados.dispatchEvent(new Event('cancel', { cancelable: true }))
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menu).toHaveFocus()
  })
})
