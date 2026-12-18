import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClienteSupabase } from '../../lib/supabase'
import {
  enviarPrint,
  listarPrints,
  mensagemDosPrints,
  sincronizarPrints,
  type PrintComUrl,
} from './api'
import { FormularioLocal } from '../locais/FormularioLocal'
import { CampoDePrints } from './CampoDePrints'
import { ehCampoDeTexto, imagensColadas } from './colar'
import {
  comprimirPrint,
  extensaoDoTipo,
  LIMITES_DOS_PRINTS,
  medidasReduzidas,
  mensagemDeLimite,
  type PrintPronto,
} from './comprimir'
import { CapaDosPrints } from './CapaDosPrints'
import { usePrintsDoFormulario } from './usePrintsDoFormulario'

// TU-11, TC-11, TC-12, TC-34 (Ctrl+V, #93) e TC-35 (a capa em carrossel, #95) de docs/06-testes.md (US-09). O canvas de verdade (reduzir para
// 1920 px) é testado no navegador, no E2E-11: o jsdom não desenha imagens.

vi.mock('./comprimir', async (original) => ({
  ...(await original<typeof import('./comprimir')>()),
  comprimirPrint: vi.fn(),
}))
const comprimirFalso = vi.mocked(comprimirPrint)

function pronto(nome: string, bytes = 300_000): PrintPronto {
  return {
    id: `id-${nome}`,
    nome,
    blob: new Blob([new Uint8Array(bytes)], { type: 'image/webp' }),
    tipo: 'image/webp',
    largura: 1920,
    altura: 1080,
    previa: `blob:previa-${nome}`,
  }
}

function existente(numero: number): PrintComUrl {
  return {
    id: `p${numero}`,
    local_id: 'l1',
    owner_id: 'u1',
    caminho: `u1/l1/p${numero}.webp`,
    largura: 1920,
    altura: 1080,
    ordem: numero - 1,
    criado_em: '2026-12-01T00:00:00Z',
    url: `https://supabase.exemplo/sign/p${numero}.webp?token=t`,
  }
}

const arquivo = (nome: string) => new File(['x'], nome, { type: 'image/png' })

beforeEach(() => {
  comprimirFalso.mockReset()
  comprimirFalso.mockImplementation((arquivoEscolhido: File) =>
    Promise.resolve(pronto(arquivoEscolhido.name)),
  )
})

describe('medidasReduzidas (TU-11)', () => {
  it.each([
    [3840, 2160, 1920, 1080], // print 4K do PS5
    [1920, 1080, 1920, 1080], // já no tamanho: não mexe
    [1080, 2400, 864, 1920], // em pé: o lado maior é a altura
    [4000, 3000, 1920, 1440],
    [800, 600, 800, 600], // pequena: não aumenta
  ])('%i × %i → %i × %i', (largura, altura, esperadaLargura, esperadaAltura) => {
    expect(medidasReduzidas(largura, altura)).toEqual({
      largura: esperadaLargura,
      altura: esperadaAltura,
    })
  })

  it('extensão do arquivo segue o tipo (WebP, ou JPEG no Safari)', () => {
    expect(extensaoDoTipo('image/webp')).toBe('webp')
    expect(extensaoDoTipo('image/jpeg')).toBe('jpg')
  })
})

describe('mensagens', () => {
  it('limite de 10 por local', () => {
    expect(mensagemDeLimite(0)).toBe(
      'Este local já tem 10 prints, o máximo. Remova algum para pôr outro.',
    )
    expect(mensagemDeLimite(1)).toBe(
      'Cabe só mais 1 print neste local (o máximo é 10). Os outros ficaram de fora.',
    )
    expect(mensagemDeLimite(3)).toMatch(/^Cabem só mais 3 prints/)
  })

  it('resultado do envio: nada a dizer se deu tudo certo', () => {
    expect(mensagemDosPrints({ falhasAoEnviar: 0, falhasAoRemover: 0 })).toBeNull()
    expect(mensagemDosPrints({ falhasAoEnviar: 2, falhasAoRemover: 1 })).toBe(
      'O local foi salvo, mas 2 prints não foram enviados e 1 print não foi removido. Confira a internet e tente de novo em Editar.',
    )
  })
})

/** Cliente falso: só o que a API dos prints usa, anotando a ordem das chamadas. */
function clienteFalso({ recusarLinhas = 0, assinadas = true } = {}) {
  const chamadas: string[] = []
  const linhas: Record<string, unknown>[] = []
  let recusas = recusarLinhas
  const bucket = {
    upload: vi.fn((caminho: string, corpo: unknown, opcoes: { contentType: string }) => {
      chamadas.push(`enviar arquivo ${caminho} (${opcoes.contentType})`)
      expect(corpo).toBeInstanceOf(ArrayBuffer)
      return Promise.resolve({ data: { path: caminho }, error: null })
    }),
    remove: vi.fn((caminhos: string[]) => {
      chamadas.push(`apagar arquivo ${caminhos.join(', ')}`)
      return Promise.resolve({ data: [], error: null })
    }),
    createSignedUrls: vi.fn((caminhos: string[]) =>
      Promise.resolve({
        data: caminhos.map((caminho) => ({
          path: caminho,
          signedUrl: assinadas ? `https://assinada/${caminho}` : null,
          signedURL: null,
          error: null,
        })),
        error: null,
      }),
    ),
  }
  const from = (tabela: string) => ({
    insert: (linha: Record<string, unknown>) => ({
      select: () => ({
        single: () => {
          chamadas.push(`inserir ${tabela} ordem ${String(linha['ordem'])}`)
          if (recusas > 0) {
            recusas -= 1
            return Promise.resolve({ data: null, error: new Error('Limite de 10 prints') })
          }
          linhas.push(linha)
          return Promise.resolve({ data: { id: 'novo', ...linha }, error: null })
        },
      }),
    }),
    delete: () => ({
      eq: (_coluna: string, valor: string) => {
        chamadas.push(`apagar linha ${valor}`)
        return Promise.resolve({ error: null })
      },
    }),
    select: () => ({
      eq: () => ({
        order: () => ({
          order: () => Promise.resolve({ data: [existente(1), existente(2)], error: null }),
        }),
      }),
    }),
  })
  const cliente = { storage: { from: () => bucket }, from } as unknown as ClienteSupabase
  return { cliente, chamadas, linhas }
}

const LOCAL = { id: 'l1', owner_id: 'u1' }

describe('API dos prints', () => {
  it('enviar: arquivo na pasta do local, com o tipo; depois a linha com medidas e ordem', async () => {
    const { cliente, chamadas, linhas } = clienteFalso()

    await enviarPrint(cliente, LOCAL, pronto('a.png'), 3)

    expect(chamadas[0]).toMatch(/^enviar arquivo u1\/l1\/[0-9a-f-]{36}\.webp \(image\/webp\)$/)
    expect(chamadas[1]).toBe('inserir prints ordem 3')
    expect(linhas[0]).toMatchObject({ local_id: 'l1', largura: 1920, altura: 1080, ordem: 3 })
    expect(linhas[0]?.['caminho']).toMatch(/^u1\/l1\/.+\.webp$/)
  })

  it('linha recusada (11º print): apaga o arquivo enviado e avisa quem chamou', async () => {
    const { cliente, chamadas } = clienteFalso({ recusarLinhas: 1 })

    await expect(enviarPrint(cliente, LOCAL, pronto('a.png'), 10)).rejects.toThrow('Limite')
    expect(chamadas[2]).toMatch(/^apagar arquivo u1\/l1\/.+\.webp$/)
  })

  it('sincronizar: remove primeiro (abre vaga), depois envia, contando as falhas', async () => {
    const { cliente, chamadas } = clienteFalso({ recusarLinhas: 1 })
    const progresso: string[] = []

    const resultado = await sincronizarPrints(
      cliente,
      LOCAL,
      { novos: [pronto('a.png'), pronto('b.png')], removidos: [existente(1)] },
      5,
      (feitos, total) => progresso.push(`${feitos}/${total}`),
    )

    expect(chamadas.slice(0, 2)).toEqual(['apagar arquivo u1/l1/p1.webp', 'apagar linha p1'])
    expect(chamadas.filter((chamada) => chamada.startsWith('inserir'))).toEqual([
      'inserir prints ordem 5',
      'inserir prints ordem 6',
    ])
    expect(resultado).toEqual({ falhasAoEnviar: 1, falhasAoRemover: 0 })
    expect(progresso).toEqual(['0/3', '1/3', '2/3'])
  })

  it('listar: cada print com a URL assinada', async () => {
    const { cliente } = clienteFalso()

    const lista = await listarPrints(cliente, 'l1')

    expect(lista.map((print) => print.url)).toEqual([
      'https://assinada/u1/l1/p1.webp',
      'https://assinada/u1/l1/p2.webp',
    ])
  })
})

describe('CampoDePrints (TC-11)', () => {
  function Campo({ existentes = [] as PrintComUrl[], podeRemover = true }) {
    const prints = usePrintsDoFormulario(existentes)
    return (
      <CampoDePrints
        existentes={existentes}
        prints={prints}
        bloqueado={false}
        podeRemover={podeRemover}
      />
    )
  }

  it('escolhe vários de uma vez; "Tirar" desfaz um novo antes de salvar', async () => {
    render(<Campo />)

    await userEvent.upload(screen.getByLabelText('Escolher prints (pode escolher vários)'), [
      arquivo('a.png'),
      arquivo('b.png'),
    ])

    const lista = await screen.findByRole('list', { name: 'Prints do local' })
    expect(
      within(lista)
        .getAllByRole('img')
        .map((img) => img.getAttribute('src')),
    ).toEqual(['blob:previa-a.png', 'blob:previa-b.png'])
    expect(screen.getByText('2 de 10')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Tirar a.png' }))
    expect(screen.getByText('1 de 10')).toBeVisible()
  })

  it('acima de 10, avisa e só aceita o que cabe', async () => {
    const nove = Array.from({ length: 9 }, (_, indice) => existente(indice + 1))
    render(<Campo existentes={nove} />)

    await userEvent.upload(screen.getByLabelText('Escolher prints (pode escolher vários)'), [
      arquivo('a.png'),
      arquivo('b.png'),
      arquivo('c.png'),
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cabe só mais 1 print neste local (o máximo é 10). Os outros ficaram de fora.',
    )
    expect(comprimirFalso).toHaveBeenCalledTimes(1)
    expect(screen.getByText('10 de 10')).toBeVisible()
    expect(screen.getByLabelText('Escolher prints (pode escolher vários)')).toBeDisabled()
  })

  it('acima de 5 MB (mesmo reduzido) ou que não abre: avisa com o nome do arquivo', async () => {
    comprimirFalso.mockImplementation((escolhido: File) =>
      escolhido.name === 'grande.png'
        ? Promise.resolve(pronto('grande.png', LIMITES_DOS_PRINTS.bytes + 1))
        : Promise.reject(new Error('não é imagem')),
    )
    render(<Campo />)

    await userEvent.upload(screen.getByLabelText('Escolher prints (pode escolher vários)'), [
      arquivo('grande.png'),
      arquivo('foto.heic'),
    ])

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent(
      '“grande.png” passou de 5 MB mesmo depois de reduzido. Escolha uma imagem menor.',
    )
    expect(alerta).toHaveTextContent('Não deu para abrir “foto.heic”. Use JPG, PNG ou WebP.')
    expect(screen.getByText('0 de 10')).toBeVisible()
  })

  it('"Remover" marca um print que já existe para sair ao salvar ("Manter" desfaz)', async () => {
    render(<Campo existentes={[existente(1), existente(2)]} />)
    const remover = screen.getAllByRole('button', { name: 'Remover' })[0]
    if (!remover) throw new Error('sem botão')

    await userEvent.click(remover)

    expect(screen.getByRole('button', { name: 'Manter' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1 de 10')).toBeVisible()
  })

  it('#80: na sugestão, os prints que o local já tem aparecem, mas não dá para remover', () => {
    render(<Campo existentes={[existente(1), existente(2)]} podeRemover={false} />)

    expect(screen.getAllByRole('img')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Remover' })).not.toBeInTheDocument()
    expect(screen.getByText('2 de 10')).toBeVisible()
  })

  it('mudancas(): os novos e os que saem, prontos para o Salvar', async () => {
    const existentes = [existente(1), existente(2)]
    const { result } = renderHook(() => usePrintsDoFormulario(existentes))

    await act(() => result.current.escolher([arquivo('a.png')]))
    act(() => result.current.alternarRemocao('p2'))

    const mudancas = result.current.mudancas()
    expect(mudancas.novos.map((novo) => novo.nome)).toEqual(['a.png'])
    expect(mudancas.removidos.map((print) => print.id)).toEqual(['p2'])
  })
})

/** O que o Ctrl+V traz: arquivos e os tipos do que foi copiado. */
function areaDeTransferencia(arquivos: File[], tipos = ['Files']) {
  return { files: arquivos, types: tipos } as unknown as DataTransfer
}

describe('colar com Ctrl+V (TC-34, #93)', () => {
  it('só imagens JPG, PNG e WebP; o resto fica de fora', () => {
    const png = arquivo('a.png')
    const pdf = new File(['x'], 'b.pdf', { type: 'application/pdf' })
    const heic = new File(['x'], 'c.heic', { type: 'image/heic' })

    expect(imagensColadas(areaDeTransferencia([png, pdf, heic]), false)).toEqual([png])
    expect(imagensColadas(null, false)).toEqual([])
  })

  it('num campo de texto, se também veio texto, o texto ganha (vai para o campo)', () => {
    const png = arquivo('a.png')

    expect(imagensColadas(areaDeTransferencia([png], ['Files', 'text/plain']), true)).toEqual([])
    expect(imagensColadas(areaDeTransferencia([png], ['Files', 'text/plain']), false)).toEqual([
      png,
    ])
    expect(imagensColadas(areaDeTransferencia([png]), true)).toEqual([png])
  })

  it('campo de texto é o que recebe texto colado', () => {
    const campo = (tipo: string) => Object.assign(document.createElement('input'), { type: tipo })

    expect(ehCampoDeTexto(document.createElement('textarea'))).toBe(true)
    expect(ehCampoDeTexto(campo('text'))).toBe(true)
    expect(ehCampoDeTexto(campo('search'))).toBe(true)
    expect(ehCampoDeTexto(campo('checkbox'))).toBe(false)
    expect(ehCampoDeTexto(campo('file'))).toBe(false)
    expect(ehCampoDeTexto(document.createElement('select'))).toBe(false)
    expect(ehCampoDeTexto(document.createElement('dialog'))).toBe(false)
    expect(ehCampoDeTexto(null)).toBe(false)
  })

  function abrirFormulario() {
    render(
      <FormularioLocal
        titulo="Novo local"
        categorias={[{ id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 1 }]}
        classes={[]}
        regioes={[]}
        aoSalvar={vi.fn(() => Promise.resolve(null))}
        aoCancelar={vi.fn()}
      />,
    )
    return screen.getByRole('dialog', { name: 'Novo local' })
  }

  it('no formulário, a imagem colada vira print novo, com nome ("Imagem colada 1")', async () => {
    const janela = abrirFormulario()

    fireEvent.paste(within(janela).getByRole('group', { name: /^Prints/ }), {
      clipboardData: areaDeTransferencia([arquivo('image.png')]),
    })

    const lista = await screen.findByRole('list', { name: 'Prints do local' })
    expect(within(lista).getByRole('button', { name: 'Tirar Imagem colada 1' })).toBeVisible()
    expect(comprimirFalso.mock.calls[0]?.[0]).toMatchObject({
      name: 'Imagem colada 1',
      type: 'image/png',
    })

    fireEvent.paste(within(janela).getByLabelText('Itens (um por linha)'), {
      clipboardData: areaDeTransferencia([arquivo('image.png')]),
    })
    expect(
      await within(lista).findByRole('button', { name: 'Tirar Imagem colada 2' }),
    ).toBeVisible()
    expect(within(janela).getByText('2 de 10')).toBeVisible()
  })

  it('texto colado num campo fica no campo: nada vira print', () => {
    const janela = abrirFormulario()
    const nome = within(janela).getByLabelText('Nome do local')

    const seguiu = fireEvent.paste(nome, {
      clipboardData: areaDeTransferencia([arquivo('image.png')], ['Files', 'text/plain']),
    })

    expect(seguiu).toBe(true) // o navegador cola o texto
    expect(comprimirFalso).not.toHaveBeenCalled()
    expect(within(janela).getByText('0 de 10')).toBeVisible()
  })
})

describe('CapaDosPrints e TelaCheia (TC-12, TC-32)', () => {
  const tres = [existente(1), existente(2), existente(3)]
  const estado = { lista: tres, carregando: false, erro: false, aoTentarDeNovo: vi.fn() }

  function abrir() {
    render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão do porto" />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir print 1 de 3' }))
    return screen.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
  }

  it('TC-32: a capa é o primeiro print, com "1 de N" no canto; sem prints, nada aparece', () => {
    const { rerender } = render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão do porto" />)
    const capa = screen.getByRole('button', { name: 'Abrir print 1 de 3' })
    expect(capa.querySelector('img')).toHaveAttribute('src', existente(1).url)
    expect(capa.querySelector('img')).toHaveAttribute('alt', '')
    expect(screen.getByText('1 de 3')).toBeVisible()
    expect(screen.getAllByRole('button').map((botao) => botao.getAttribute('aria-label'))).toEqual([
      'Abrir print 1 de 3',
      'Print anterior',
      'Próximo print',
    ])

    // Um print só: sem setas nem "1 de 1".
    rerender(<CapaDosPrints prints={{ ...estado, lista: [existente(1)] }} nomeDoLocal="Galpão" />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Abrir print 1 de 1' })).toBeVisible()
    expect(screen.queryByText(/de 1/)).not.toBeInTheDocument()

    rerender(<CapaDosPrints prints={{ ...estado, lista: [] }} nomeDoLocal="Galpão" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('TC-35: ‹ e › passam os prints na capa; nas pontas, ficam apagados (com o foco)', () => {
    render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão do porto" />)
    const anterior = screen.getByRole('button', { name: 'Print anterior' })
    const proximo = screen.getByRole('button', { name: 'Próximo print' })
    const imagem = () => screen.getByRole('button', { name: /^Abrir print/ }).querySelector('img')

    expect(anterior).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(anterior)
    expect(screen.getByText('1 de 3')).toBeVisible()

    fireEvent.click(proximo)
    expect(screen.getByText('2 de 3')).toHaveAttribute('aria-live', 'polite')
    expect(imagem()).toHaveAttribute('src', existente(2).url)
    expect(screen.getByRole('button', { name: 'Abrir print 2 de 3' })).toBeVisible()
    expect(anterior).toHaveAttribute('aria-disabled', 'false')

    fireEvent.click(proximo)
    expect(proximo).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(proximo)
    expect(screen.getByText('3 de 3')).toBeVisible()
    expect(imagem()).toHaveAttribute('src', existente(3).url)

    fireEvent.click(anterior)
    expect(screen.getByText('2 de 3')).toBeVisible()
  })

  it('TC-35: deslizar na capa troca de print e não abre a tela cheia', () => {
    render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão do porto" />)
    const capa = screen.getByRole('button', { name: 'Abrir print 1 de 3' })

    fireEvent.pointerDown(capa, { clientX: 300, isPrimary: true })
    fireEvent.pointerUp(capa, { clientX: 120, isPrimary: true }) // para a esquerda: próximo
    fireEvent.click(capa, { clientX: 120, detail: 1 }) // o clique que fecha o deslize
    expect(screen.getByText('2 de 3')).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.pointerDown(capa, { clientX: 100, isPrimary: true })
    fireEvent.pointerUp(capa, { clientX: 300, isPrimary: true }) // para a direita: anterior
    expect(screen.getByText('1 de 3')).toBeVisible()

    fireEvent.pointerDown(capa, { clientX: 100, isPrimary: true })
    fireEvent.pointerUp(capa, { clientX: 130, isPrimary: true }) // pouco: é um toque
    expect(screen.getByText('1 de 3')).toBeVisible()
    fireEvent.click(capa, { clientX: 130, detail: 1 })
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('TC-35: tocar abre a tela cheia no print à vista; ao fechar, a capa fica no último visto', () => {
    render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão do porto" />)
    fireEvent.click(screen.getByRole('button', { name: 'Próximo print' }))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir print 2 de 3' }))

    const janela = screen.getByRole('dialog', { name: 'Prints de “Galpão do porto”' })
    expect(within(janela).getByText('2 de 3')).toBeVisible()
    fireEvent.click(within(janela).getByRole('button', { name: 'Próximo →' }))
    fireEvent.click(within(janela).getByRole('button', { name: 'Fechar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir print 3 de 3' })).toBeVisible()
  })

  it('TC-35: se a lista encolhe (print excluído), a capa fica no último que sobrou', () => {
    const { rerender } = render(<CapaDosPrints prints={estado} nomeDoLocal="Galpão" />)
    fireEvent.click(screen.getByRole('button', { name: 'Próximo print' }))
    fireEvent.click(screen.getByRole('button', { name: 'Próximo print' }))

    rerender(<CapaDosPrints prints={{ ...estado, lista: tres.slice(0, 2) }} nomeDoLocal="Galpão" />)
    expect(screen.getByRole('button', { name: 'Abrir print 2 de 2' })).toBeVisible()
  })

  it('tela cheia: anterior e próximo pelos botões e pelas setas; nas pontas, fica', () => {
    const janela = abrir()

    expect(within(janela).getByRole('img')).toHaveAccessibleName(
      'Print 1 de 3 de “Galpão do porto”',
    )
    fireEvent.click(within(janela).getByRole('button', { name: 'Próximo →' }))
    expect(within(janela).getByRole('img')).toHaveAccessibleName(
      'Print 2 de 3 de “Galpão do porto”',
    )
    fireEvent.click(within(janela).getByRole('button', { name: 'Próximo →' }))
    expect(within(janela).getByText('3 de 3')).toBeVisible()
    expect(within(janela).getByRole('button', { name: 'Próximo →' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    fireEvent.click(within(janela).getByRole('button', { name: 'Próximo →' }))
    expect(within(janela).getByText('3 de 3')).toBeVisible()

    fireEvent.keyDown(janela, { key: 'ArrowLeft' })
    fireEvent.keyDown(janela, { key: 'ArrowLeft' })
    expect(within(janela).getByText('1 de 3')).toBeVisible()
    fireEvent.keyDown(janela, { key: 'ArrowLeft' })
    expect(within(janela).getByText('1 de 3')).toBeVisible()
    fireEvent.keyDown(janela, { key: 'ArrowRight' })
    expect(within(janela).getByText('2 de 3')).toBeVisible()
  })

  it('no celular, deslizar para o lado troca de print', () => {
    const janela = abrir()
    const figura = within(janela).getByRole('figure')

    fireEvent.pointerDown(figura, { clientX: 300 })
    fireEvent.pointerUp(figura, { clientX: 120 }) // para a esquerda: próximo
    expect(within(janela).getByText('2 de 3')).toBeVisible()

    fireEvent.pointerDown(figura, { clientX: 100 })
    fireEvent.pointerUp(figura, { clientX: 130 }) // pouco: não troca
    expect(within(janela).getByText('2 de 3')).toBeVisible()
  })

  it('Fechar e Esc fecham; o foco começa em Fechar', () => {
    let janela = abrir()
    expect(within(janela).getByRole('button', { name: 'Fechar' })).toHaveFocus()
    fireEvent.click(within(janela).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir print 1 de 3' }))
    janela = screen.getByRole('dialog')
    fireEvent(janela, new Event('cancel', { cancelable: true })) // o que o Esc dispara
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('carregando e erro (com "Tentar de novo")', async () => {
    const aoTentarDeNovo = vi.fn()
    const { rerender } = render(
      <CapaDosPrints prints={{ ...estado, carregando: true }} nomeDoLocal="Galpão" />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Carregando os prints…')

    rerender(
      <CapaDosPrints prints={{ ...estado, erro: true, aoTentarDeNovo }} nomeDoLocal="Galpão" />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(aoTentarDeNovo).toHaveBeenCalled()
  })
})
