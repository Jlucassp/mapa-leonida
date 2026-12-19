import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LocalNaLive, RespostaDaLive } from '../../lib/live'
import type { Local } from '../locais/api'
import { urlDoIcone } from '../locais/pino'
import { BotaoDaLive } from './BotaoDaLive'
import { useMostrarNaLive, useNovaChaveDaLive, useSobreposicao } from './consultas'
import { PaginaDaSobreposicao } from './PaginaDaSobreposicao'
import { JanelaDaLive } from './JanelaDaLive'

// TC-17 e TC-18 de docs/06-testes.md (US-17): "Na live (OBS)" e "Mostrar na live" no app, e a
// página da sobreposição. O banco (a tabela, a RLS e a função) tem os testes dele em
// supabase/tests/04_live.sql; o caminho inteiro, no E2E-15.

vi.mock('./consultas', () => ({
  useSobreposicao: vi.fn(),
  useNovaChaveDaLive: vi.fn(),
  useMostrarNaLive: vi.fn(),
}))

const CHAVE = '0b6c1b9e-8f7a-4c2d-9e3f-5a6b7c8d9e0f'
const OUTRA_CHAVE = '1c7d2caf-9a8b-4d3e-8f40-6b7c8d9e0f1a'

type Opcoes = { onSuccess?: () => void; onError?: () => void }
type Linha = { chave: string; local_id: string | null } | null

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'u1',
    nome: 'Mirante',
    categoria_id: 'outro',
    classe_id: null,
    regiao: 'Norte',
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

/** As consultas da live, falsas: a linha do banco e o resultado das mudanças. */
function simular({
  linha = null as Linha,
  carregando = false,
  erroAoCarregar = false,
  criando = false,
  mudando = false,
  falhar = false,
} = {}) {
  const refetch = vi.fn()
  const responder = (_valor: unknown, opcoes?: Opcoes) => {
    if (falhar) opcoes?.onError?.()
    else opcoes?.onSuccess?.()
  }
  const novaChave = vi.fn(responder)
  const mostrar = vi.fn(responder)
  vi.mocked(useSobreposicao).mockReturnValue({
    data: carregando || erroAoCarregar ? undefined : linha,
    isPending: carregando,
    isError: erroAoCarregar,
    refetch,
  } as unknown as ReturnType<typeof useSobreposicao>)
  vi.mocked(useNovaChaveDaLive).mockReturnValue({
    mutate: novaChave,
    isPending: criando,
  } as unknown as ReturnType<typeof useNovaChaveDaLive>)
  vi.mocked(useMostrarNaLive).mockReturnValue({
    mutate: mostrar,
    isPending: mudando,
  } as unknown as ReturnType<typeof useMostrarNaLive>)
  return { refetch, novaChave, mostrar }
}

const MIRANTE = local()
const POSTO = local({ id: 'l2', nome: 'Posto da praia' })

describe('JanelaDaLive (TC-17)', () => {
  function secao() {
    return screen.getByRole('dialog', { name: 'Na live (OBS)' })
  }

  it('sem link: explica e cria; o resultado aparece como status', async () => {
    const { novaChave } = simular()
    render(<JanelaDaLive locais={[MIRANTE]} aoFechar={vi.fn()} />)

    expect(secao()).toHaveTextContent('Mostre um local na sua live')
    expect(screen.queryByLabelText('Link para o OBS')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Criar link para o OBS' }))

    expect(novaChave).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Link criado.')
  })

  it('erro ao criar vira alerta; enquanto cria, outro clique espera', async () => {
    simular({ falhar: true })
    const { rerender } = render(<JanelaDaLive locais={[MIRANTE]} aoFechar={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Criar link para o OBS' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Não deu para criar o link agora.')

    const { novaChave } = simular({ criando: true })
    rerender(<JanelaDaLive locais={[MIRANTE]} aoFechar={vi.fn()} />)
    const botao = screen.getByRole('button', { name: 'Criando…' })
    expect(botao).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(botao)
    expect(novaChave).not.toHaveBeenCalled()
  })

  it('com o link e nada na live: o link para o OBS, sem "Tirar da live"', () => {
    simular({ linha: { chave: CHAVE, local_id: null } })
    render(<JanelaDaLive locais={[MIRANTE]} aoFechar={vi.fn()} />)

    expect(secao()).toHaveTextContent('Nenhum local na live.')
    expect(screen.getByLabelText('Link para o OBS')).toHaveValue(
      `${window.location.origin}/obs.html#chave=${CHAVE}`,
    )
    expect(screen.getByLabelText('Link para o OBS')).toHaveAttribute('readonly')
    expect(screen.queryByRole('button', { name: 'Tirar da live' })).not.toBeInTheDocument()
    expect(secao()).toHaveTextContent('Fontes → + → Navegador')
  })

  it('diz qual local está na live e tira da live', async () => {
    const { mostrar } = simular({ linha: { chave: CHAVE, local_id: 'l2' } })
    render(<JanelaDaLive locais={[MIRANTE, POSTO]} aoFechar={vi.fn()} />)

    expect(secao()).toHaveTextContent('Na live agora: Posto da praia.')
    await userEvent.click(screen.getByRole('button', { name: 'Tirar da live' }))

    expect(mostrar).toHaveBeenCalledWith(null, expect.anything())
    expect(screen.getByRole('status')).toHaveTextContent('“Posto da praia” saiu da live.')
  })

  it('copiar põe o link na área de transferência', async () => {
    const usuario = userEvent.setup()
    simular({ linha: { chave: CHAVE, local_id: null } })
    render(<JanelaDaLive locais={[]} aoFechar={vi.fn()} />)

    await usuario.click(screen.getByRole('button', { name: 'Copiar link' }))

    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}/obs.html#chave=${CHAVE}`,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Link copiado.')
  })

  it('sem poder copiar: seleciona o link e diz para usar Ctrl+C', async () => {
    const usuario = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('sem permissão'))
    simular({ linha: { chave: CHAVE, local_id: null } })
    render(<JanelaDaLive locais={[]} aoFechar={vi.fn()} />)

    await usuario.click(screen.getByRole('button', { name: 'Copiar link' }))

    const campo = screen.getByLabelText<HTMLInputElement>('Link para o OBS')
    expect(screen.getByRole('alert')).toHaveTextContent('use Ctrl+C')
    expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, campo.value.length])
  })

  it('trocar o link avisa que o antigo parou de funcionar', async () => {
    const { novaChave } = simular({ linha: { chave: CHAVE, local_id: 'l1' } })
    render(<JanelaDaLive locais={[MIRANTE]} aoFechar={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Trocar link' }))

    expect(novaChave).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Link trocado: o antigo parou de funcionar. Cole o novo no OBS.',
    )
  })

  it('erro ao carregar oferece tentar de novo; carregando, não mostra nada', async () => {
    const { refetch } = simular({ erroAoCarregar: true })
    const { rerender } = render(<JanelaDaLive locais={[]} aoFechar={vi.fn()} />)
    expect(secao()).toHaveTextContent('Não deu para carregar o link da live.')
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(refetch).toHaveBeenCalled()

    simular({ carregando: true })
    rerender(<JanelaDaLive locais={[]} aoFechar={vi.fn()} />)
    // Só o "Fechar" da janela.
    expect(
      within(secao())
        .getAllByRole('button')
        .map((botao) => botao.textContent),
    ).toEqual([''])
    expect(within(secao()).getByRole('button')).toHaveAccessibleName('Fechar')
  })

  it('#81: abre como janela, pelo menu da barra; "Fechar" e o Esc fecham', async () => {
    simular()
    const aoFechar = vi.fn()
    render(<JanelaDaLive locais={[]} aoFechar={aoFechar} />)

    secao().dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(aoFechar).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(aoFechar).toHaveBeenCalledTimes(2)
  })
})

describe('BotaoDaLive (TC-17)', () => {
  it('sem o link, não aparece', () => {
    simular()
    const { container } = render(<BotaoDaLive local={MIRANTE} aoAvisar={vi.fn()} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('põe o local na live (pressionado = na live) e avisa', async () => {
    const aoAvisar = vi.fn()
    const { mostrar } = simular({ linha: { chave: CHAVE, local_id: 'l2' } })
    render(<BotaoDaLive local={MIRANTE} aoAvisar={aoAvisar} />)
    const botao = screen.getByRole('button', { name: 'Mostrar na live' })

    expect(botao).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(botao)

    expect(mostrar).toHaveBeenCalledWith('l1', expect.anything())
    expect(aoAvisar).toHaveBeenNthCalledWith(1, null)
    expect(aoAvisar).toHaveBeenLastCalledWith({
      texto: 'Na live: o OBS mostra “Mirante” em até 5 segundos.',
      erro: false,
    })
  })

  it('já na live: tirar; erro vira alerta', async () => {
    const aoAvisar = vi.fn()
    const { mostrar } = simular({ linha: { chave: CHAVE, local_id: 'l1' }, falhar: true })
    render(<BotaoDaLive local={MIRANTE} aoAvisar={aoAvisar} />)
    const botao = screen.getByRole('button', { name: 'Mostrar na live' })

    expect(botao).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(botao)

    expect(mostrar).toHaveBeenCalledWith(null, expect.anything())
    expect(aoAvisar).toHaveBeenLastCalledWith({
      texto: 'Não deu para mudar a live agora. Confira a internet e tente de novo.',
      erro: true,
    })
  })

  it('enquanto muda, outro clique espera', async () => {
    const { mostrar } = simular({ linha: { chave: CHAVE, local_id: null }, mudando: true })
    render(<BotaoDaLive local={MIRANTE} aoAvisar={vi.fn()} />)
    const botao = screen.getByRole('button', { name: 'Mostrar na live' })

    expect(botao).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(botao)
    expect(mostrar).not.toHaveBeenCalled()
  })
})

describe('PaginaDaSobreposicao (TC-18)', () => {
  const NA_LIVE: LocalNaLive = {
    nome: 'Galpão do porto',
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola', 'Munição', 'Kit médico', 'Granada', 'Faca', 'Rádio'],
    x: 0.55,
    y: 0.6,
    tipo: { nome: 'Armas', cor: '#e4572e', icone: 'pistola' },
  }
  const resposta = (campos: Partial<LocalNaLive> = {}): RespostaDaLive => ({
    tipo: 'local',
    local: { ...NA_LIVE, ...campos },
  })

  function irPara(fragmento: string) {
    window.history.replaceState(null, '', `/obs.html${fragmento}`)
  }

  /** Deixa as promessas já resolvidas chegarem à tela. */
  async function esperarResposta() {
    await act(async () => {})
  }

  beforeEach(() => {
    vi.useFakeTimers()
    irPara(`#chave=${CHAVE}`)
  })

  afterEach(() => {
    vi.useRealTimers()
    irPara('')
  })

  it('mostra o local da live: tipo · região, nome, até 5 etiquetas, o mapinha e os créditos', async () => {
    const buscar = vi.fn(() => Promise.resolve(resposta()))
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()

    expect(buscar).toHaveBeenCalledWith(CHAVE)
    const cartao = screen.getByRole('article', { name: 'Galpão do porto' })
    expect(within(cartao).getByRole('heading', { level: 1 })).toHaveTextContent('Galpão do porto')
    expect(cartao).toHaveTextContent('Armas · Vice City')
    // #75: o pino do tipo em miniatura ao lado do nome do tipo, no lugar da bolinha de cor.
    const icone = within(cartao).getByText('Armas · Vice City').parentElement?.querySelector('img')
    expect(icone).toHaveAttribute('src', urlDoIcone('pistola', '#e4572e'))
    expect(icone).toHaveAttribute('alt', '')
    expect(
      within(within(cartao).getByRole('list', { name: 'Itens' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Colete', 'Pistola', 'Munição', 'Kit médico', 'Granada', 'e mais 2'])
    expect(cartao.querySelector('.leaflet-container')).not.toBeNull()
    expect(within(cartao).getByRole('link', { name: 'CC BY 4.0' })).toBeInTheDocument()
  })

  it('sem posição: sem mapinha e sem créditos (não há blocos); sem região, só o tipo', async () => {
    const buscar = vi.fn(() =>
      Promise.resolve(resposta({ x: null, y: null, regiao: null, itens: [] })),
    )
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()

    const cartao = screen.getByRole('article', { name: 'Galpão do porto' })
    expect(cartao.querySelector('.leaflet-container')).toBeNull()
    expect(within(cartao).queryByRole('link')).not.toBeInTheDocument()
    expect(within(cartao).queryByRole('list')).not.toBeInTheDocument()
    expect(cartao).toHaveTextContent(/^ArmasGalpão do porto$/)
  })

  it('o texto do local é texto, não HTML', async () => {
    const nome = '<img src=x onerror=alert(1)>'
    const buscar = vi.fn(() => Promise.resolve(resposta({ nome, itens: ['<b>negrito</b>'] })))
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(nome)
    expect(screen.getByText('<b>negrito</b>')).toBeInTheDocument()
    expect(document.querySelector('img[src="x"], b')).toBeNull()
  })

  describe('com o primeiro print (#93)', () => {
    const PRINT = { caminho: 'u1/l1/capa.webp', largura: 600, altura: 900 }
    const URL_DO_PRINT = 'https://supabase.exemplo/sign/capa.webp?token=t'

    it('aparece inteiro à direita, do tamanho certo, e cabem 3 etiquetas', async () => {
      const buscar = vi.fn(() => Promise.resolve(resposta({ print: PRINT })))
      const assinar = vi.fn(() => Promise.resolve(URL_DO_PRINT))
      render(<PaginaDaSobreposicao buscar={buscar} assinar={assinar} />)
      await esperarResposta()
      await esperarResposta()

      const cartao = screen.getByRole('article', { name: 'Galpão do porto' })
      expect(assinar).toHaveBeenCalledWith(PRINT.caminho)
      const imagem = cartao.querySelector('img[src^="https://supabase"]')
      expect(imagem).toHaveAttribute('src', URL_DO_PRINT)
      expect(imagem).toHaveAttribute('alt', '') // o nome já está no cartão
      // A caixa do print é inteira (capa em pé: 109 × 164), reservada pelo CSSOM.
      expect(imagem?.parentElement).toHaveStyle({ width: '109px', height: '164px' })
      expect(
        within(within(cartao).getByRole('list', { name: 'Itens' }))
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(['Colete', 'Pistola', 'Munição', 'e mais 4'])
    })

    it('pede a URL uma vez por print, não a cada pergunta, e pede de novo se o print muda', async () => {
      const buscar = vi
        .fn<(chave: string) => Promise<RespostaDaLive>>()
        .mockResolvedValueOnce(resposta({ print: PRINT }))
        .mockResolvedValueOnce(resposta({ print: PRINT }))
        .mockResolvedValue(resposta({ print: { ...PRINT, caminho: 'u1/l1/outro.webp' } }))
      const assinar = vi.fn((caminho: string) => Promise.resolve(`${URL_DO_PRINT}&${caminho}`))
      render(<PaginaDaSobreposicao buscar={buscar} assinar={assinar} />)
      await esperarResposta()

      await act(() => vi.advanceTimersByTimeAsync(5000))
      expect(assinar).toHaveBeenCalledTimes(1)

      await act(() => vi.advanceTimersByTimeAsync(5000))
      expect(assinar).toHaveBeenCalledTimes(2)
      expect(assinar).toHaveBeenLastCalledWith('u1/l1/outro.webp')
      expect(document.querySelector('img[src$="outro.webp"]')).not.toBeNull()
    })

    it('se a URL não vem, o espaço fica reservado e tenta de novo depois', async () => {
      const buscar = vi.fn(() => Promise.resolve(resposta({ print: PRINT })))
      const assinar = vi
        .fn<(caminho: string) => Promise<string>>()
        .mockRejectedValueOnce(new Error('sem internet'))
        .mockResolvedValue(URL_DO_PRINT)
      render(<PaginaDaSobreposicao buscar={buscar} assinar={assinar} />)
      await esperarResposta()
      await esperarResposta()

      expect(document.querySelector(`img[src="${URL_DO_PRINT}"]`)).toBeNull()

      await act(() => vi.advanceTimersByTimeAsync(30_000))
      expect(assinar).toHaveBeenCalledTimes(2)
      expect(document.querySelector(`img[src="${URL_DO_PRINT}"]`)).not.toBeNull()
    })

    it('sem como pedir a URL (ou local sem print), fica como antes: sem print e 5 etiquetas', async () => {
      const buscar = vi.fn(() => Promise.resolve(resposta({ print: PRINT })))
      render(<PaginaDaSobreposicao buscar={buscar} />)
      await esperarResposta()

      const cartao = screen.getByRole('article', { name: 'Galpão do porto' })
      expect(cartao.querySelector('img[src^="https://supabase"]')).toBeNull()
      expect(within(cartao).getAllByRole('listitem')).toHaveLength(6)
    })
  })

  it('pergunta de novo a cada intervalo: troca de local, aguenta um erro e some sem local', async () => {
    const buscar = vi
      .fn<(chave: string) => Promise<RespostaDaLive>>()
      .mockResolvedValueOnce(resposta())
      .mockRejectedValueOnce(new Error('sem internet'))
      .mockResolvedValueOnce(resposta({ nome: 'Mirante' }))
      .mockResolvedValue({ tipo: 'vazio' })
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Galpão do porto')

    // A pergunta seguinte falha: fica o que estava (na live, melhor que um aviso de erro).
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(buscar).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Galpão do porto')

    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mirante')

    // Nada na live: a página fica vazia (transparente no OBS).
    await act(() => vi.advanceTimersByTimeAsync(5000))
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByRole('main')).toBeEmptyDOMElement()
  })

  it('outro link na mesma fonte (o fragmento mudou): pergunta com a chave nova', async () => {
    const buscar = vi.fn(() => Promise.resolve(resposta()))
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()

    act(() => {
      irPara(`#chave=${OUTRA_CHAVE}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await esperarResposta()

    expect(buscar).toHaveBeenLastCalledWith(OUTRA_CHAVE)
  })

  it('fechada (a fonte saiu do OBS), para de perguntar', async () => {
    const buscar = vi.fn(() => Promise.resolve(resposta()))
    const { unmount } = render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()
    unmount()

    await vi.advanceTimersByTimeAsync(20_000)
    expect(buscar).toHaveBeenCalledTimes(1)
  })

  it('link trocado no app: avisa e diz onde pegar o novo', async () => {
    const buscar = vi.fn(() => Promise.resolve<RespostaDaLive>({ tipo: 'link-invalido' }))
    render(<PaginaDaSobreposicao buscar={buscar} />)
    await esperarResposta()

    expect(screen.getByRole('alert')).toHaveTextContent('Este link não vale mais: ele foi trocado.')
  })

  it('sem chave no link (ou uma que não é uuid), avisa e não pergunta', () => {
    const buscar = vi.fn(() => Promise.resolve(resposta()))
    irPara('#chave=nao-e-chave')
    render(<PaginaDaSobreposicao buscar={buscar} />)

    expect(screen.getByRole('alert')).toHaveTextContent('Falta a chave no link.')
    expect(buscar).not.toHaveBeenCalled()
  })

  it('sem as chaves do Supabase no build, avisa', () => {
    render(<PaginaDaSobreposicao buscar={null} />)

    expect(screen.getByRole('alert')).toHaveTextContent('sem a ligação com o banco')
  })
})
