import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Categoria, LinhaDoLocal, Local } from '../locais/api'
import { baixarArquivo } from './baixar'
import { exportarLocais, useImportarLocais } from './consultas'
import { JanelaImportar } from './JanelaImportar'
import { JanelaDeDados } from './JanelaDeDados'

// TC-13 de docs/06-testes.md (US-15): "Seus dados" e a janela "Importar locais". A leitura
// do JSON tem os testes dela em src/lib/importacao.test.ts (TU-07, TU-08).

vi.mock('./consultas', () => ({ exportarLocais: vi.fn(), useImportarLocais: vi.fn() }))
const exportarFalso = vi.mocked(exportarLocais)
const importarFalso =
  vi.fn<(plano: unknown) => Promise<{ criados: LinhaDoLocal[]; faltou: string[] }>>()

const CATEGORIAS = new Map<string, Categoria>(
  ['arma', 'segredo', 'outro'].map((id, ordem) => [
    id,
    { id, nome: id, cor: '#6b7280', icone: 'circle', ordem },
  ]),
)

function local(campos: Partial<Local> = {}): Local {
  return {
    id: 'l1',
    owner_id: 'u1',
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    classe_id: null,
    regiao: null,
    itens: [],
    detalhes: null,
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

const DO_PROTOTIPO = JSON.stringify([
  { nome: 'Galpão do porto', categoria: 'arma', x: 0.42, y: 0.67, prints: ['asset-1'] },
  { nome: 'Rádio pirata', categoria: 'segredo', status: 'a-confirmar', x: null, y: null },
  { nome: 'Mirante', categoria: 'nave', x: 0.3, y: 0.3 },
  { regiao: 'sem nome' },
])

beforeEach(() => {
  exportarFalso.mockReset()
  importarFalso.mockReset()
  vi.mocked(useImportarLocais).mockReturnValue({
    mutateAsync: importarFalso,
  } as unknown as ReturnType<typeof useImportarLocais>)
})

describe('JanelaImportar (TC-13)', () => {
  function abrir(aoImportar = vi.fn(() => Promise.resolve<string | null>(null))) {
    const aoCancelar = vi.fn()
    render(
      <JanelaImportar
        categorias={new Set(CATEGORIAS.keys())}
        existentes={[local()]}
        aoImportar={aoImportar}
        aoCancelar={aoCancelar}
      />,
    )
    return {
      janela: screen.getByRole('dialog', { name: 'Importar locais' }),
      aoImportar,
      aoCancelar,
    }
  }

  it('colar o texto do protótipo → conferir: quantos serão criados, repetidos e inválidos', async () => {
    const { janela, aoImportar } = abrir()
    const conferir = within(janela).getByRole('button', { name: 'Conferir' })
    expect(conferir).toBeDisabled()

    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(DO_PROTOTIPO)
    await userEvent.click(conferir)

    const resumo = within(janela).getByRole('status')
    expect(resumo).toHaveTextContent('2 locais serão criados.')
    expect(
      within(within(janela).getByRole('list', { name: 'Locais que serão criados' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Rádio pirata', 'Mirante'])
    expect(resumo).toHaveTextContent('1 já existe (mesmo nome e posição) e fica de fora.')
    expect(resumo).toHaveTextContent('1 item está sem nome ou fora do formato e fica de fora.')
    expect(resumo).toHaveTextContent('Os prints não vêm junto')

    const importar = within(janela).getByRole('button', { name: 'Importar 2 locais' })
    expect(importar).toHaveFocus()
    await userEvent.click(importar)
    expect(aoImportar).toHaveBeenCalledWith({
      novos: [
        expect.objectContaining({ nome: 'Rádio pirata', status: 'a_confirmar', x: null }),
        expect.objectContaining({ nome: 'Mirante', categoria_id: 'outro' }),
      ],
      sequencias: [],
    })
  })

  it('#95: as sequências das etapas vêm junto, com o local repetido no lugar do que já existe', async () => {
    const { janela, aoImportar } = abrir()
    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(
      JSON.stringify({
        app: 'mapa-leonida',
        versao: 3,
        locais: [
          { nome: 'Biblioteca', categoria: 'outro', x: 0.4, y: 0.4 },
          { nome: 'Galpão do porto', categoria: 'arma', x: 0.42, y: 0.67 }, // já existe (l1)
        ],
        sequencias: [{ nome: 'Letal por Natureza', etapas: [1, 0] }],
      }),
    )
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))

    expect(within(janela).getByRole('status')).toHaveTextContent('1 sequência de etapas vem junto.')
    await userEvent.click(within(janela).getByRole('button', { name: 'Importar 1 local' }))
    expect(aoImportar).toHaveBeenCalledWith({
      novos: [expect.objectContaining({ nome: 'Biblioteca' })],
      sequencias: [{ nome: 'Letal por Natureza', etapas: [{ existente: 'l1' }, { novo: 0 }] }],
    })
  })

  it('escolher o arquivo do "Exportar" confere na hora', async () => {
    const { janela } = abrir()
    const arquivo = new File(
      [
        JSON.stringify({
          app: 'mapa-leonida',
          versao: 1,
          locais: [{ nome: 'Posto', x: 0.5, y: 0.5 }],
        }),
      ],
      'mapa-leonida-2026-12-02.json',
      { type: 'application/json' },
    )

    await userEvent.upload(within(janela).getByLabelText('Arquivo do backup (.json)'), arquivo)

    expect(await within(janela).findByRole('status')).toHaveTextContent('1 local será criado.')
    expect(within(janela).getByRole('button', { name: 'Importar 1 local' })).toBeVisible()
  })

  it('JSON inválido: avisa e não sai da primeira etapa', async () => {
    const { janela } = abrir()

    await userEvent.type(within(janela).getByLabelText('Ou cole o texto aqui'), 'não é json')
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))

    expect(within(janela).getByRole('alert')).toHaveTextContent('não é um JSON válido')
    expect(within(janela).queryByRole('status')).not.toBeInTheDocument()
  })

  it('nada novo: "Nada para importar." e o botão não importa', async () => {
    const { janela, aoImportar } = abrir()

    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(JSON.stringify([{ nome: 'Galpão do porto', x: 0.42, y: 0.67 }]))
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))

    expect(within(janela).getByRole('status')).toHaveTextContent('Nada para importar.')
    const importar = within(janela).getByRole('button', { name: 'Importar 0 locais' })
    expect(importar).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(importar)
    expect(aoImportar).toHaveBeenCalledTimes(0)
  })

  it('"Voltar" volta à caixa de texto (com o que foi colado); erro ao importar deixa tentar de novo', async () => {
    const aoImportar = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce('Não deu para importar agora.')
    const { janela } = abrir(aoImportar)
    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(DO_PROTOTIPO)
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))

    await userEvent.click(within(janela).getByRole('button', { name: 'Importar 2 locais' }))
    expect(await within(janela).findByRole('alert')).toHaveTextContent(
      'Não deu para importar agora.',
    )

    await userEvent.click(within(janela).getByRole('button', { name: 'Voltar' }))
    const caixa = within(janela).getByLabelText('Ou cole o texto aqui')
    expect(caixa).toHaveFocus()
    expect(caixa).toHaveValue(DO_PROTOTIPO)
  })

  it('Cancelar fecha sem importar', async () => {
    const { janela, aoCancelar, aoImportar } = abrir()

    await userEvent.click(within(janela).getByRole('button', { name: 'Cancelar' }))

    expect(aoCancelar).toHaveBeenCalled()
    expect(aoImportar).not.toHaveBeenCalled()
  })
})

describe('JanelaDeDados (TC-13)', () => {
  function mostrar(locais: Local[] = [local(), local({ id: 'l2', nome: 'Mirante' })]) {
    render(<JanelaDeDados locais={locais} categorias={CATEGORIAS} aoFechar={vi.fn()} />)
    return screen.getByRole('dialog', { name: 'Exportar e importar' })
  }

  it('Exportar baixa o backup e diz o nome do arquivo', async () => {
    exportarFalso.mockResolvedValue('mapa-leonida-2026-12-02.json')
    const secao = mostrar()

    await userEvent.click(within(secao).getByRole('button', { name: 'Exportar' }))

    expect(await within(secao).findByRole('status')).toHaveTextContent(
      'Backup baixado: 2 locais em mapa-leonida-2026-12-02.json.',
    )
    expect(exportarFalso).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'l1' }),
      expect.objectContaining({ id: 'l2' }),
    ])
  })

  it('sem locais, não há o que exportar', async () => {
    const vazia = mostrar([])
    await userEvent.click(within(vazia).getByRole('button', { name: 'Exportar' }))
    expect(exportarFalso).not.toHaveBeenCalled()
    expect(within(vazia).getByRole('button', { name: 'Exportar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('erro ao exportar vira alerta', async () => {
    exportarFalso.mockRejectedValue(new Error('sem internet'))
    const secao = mostrar()

    await userEvent.click(within(secao).getByRole('button', { name: 'Exportar' }))

    expect(await within(secao).findByRole('alert')).toHaveTextContent(
      'Não deu para exportar agora. Confira a internet e tente de novo.',
    )
  })

  it('Importar abre a janela; importado, fecha e avisa quantos', async () => {
    importarFalso.mockResolvedValue({
      criados: [local({ id: 'n1' }), local({ id: 'n2' })],
      faltou: [],
    })
    const secao = mostrar([])

    await userEvent.click(within(secao).getByRole('button', { name: 'Importar' }))
    const janela = screen.getByRole('dialog', { name: 'Importar locais' })
    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(DO_PROTOTIPO)
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))
    await userEvent.click(within(janela).getByRole('button', { name: 'Importar 3 locais' }))

    expect(screen.queryByRole('dialog', { name: 'Importar locais' })).not.toBeInTheDocument()
    expect(within(secao).getByRole('status')).toHaveTextContent('2 locais importados.')
  })

  it('#81: "Fechar" e o Esc fecham; o Esc da janela "Importar locais" fecha só ela', async () => {
    const aoFechar = vi.fn()
    render(<JanelaDeDados locais={[]} categorias={CATEGORIAS} aoFechar={aoFechar} />)
    const janela = screen.getByRole('dialog', { name: 'Exportar e importar' })

    await userEvent.click(within(janela).getByRole('button', { name: 'Importar' }))
    const importar = screen.getByRole('dialog', { name: 'Importar locais' })
    importar.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(aoFechar).not.toHaveBeenCalled()

    janela.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(aoFechar).toHaveBeenCalledTimes(1)
    await userEvent.click(within(janela).getByRole('button', { name: 'Fechar' }))
    expect(aoFechar).toHaveBeenCalledTimes(2)
  })

  it('#80: a pauta ou o "Já peguei" que não vieram aparecem no aviso', async () => {
    importarFalso.mockResolvedValue({ criados: [local({ id: 'n1' })], faltou: ['as pautas'] })
    const secao = mostrar([])

    await userEvent.click(within(secao).getByRole('button', { name: 'Importar' }))
    const janela = screen.getByRole('dialog', { name: 'Importar locais' })
    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(DO_PROTOTIPO)
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))
    await userEvent.click(within(janela).getByRole('button', { name: 'Importar 3 locais' }))

    expect(await within(secao).findByRole('alert')).toHaveTextContent(
      '1 local importado, mas as pautas não vieram. Confira a internet e ajuste em Editar.',
    )
  })

  it('US-18, #79: importa a classe, que leva o local para a categoria dela; a sumida fica de fora', async () => {
    importarFalso.mockResolvedValue({ criados: [local({ id: 'n1' })], faltou: [] })
    const comVeiculos = new Map(CATEGORIAS).set('veiculo', {
      id: 'veiculo',
      nome: 'Veículos de destaque',
      cor: '#2a7de1',
      icone: 'carro',
      ordem: 9,
    })
    const classes = new Map([
      [
        'coupe',
        {
          id: 'coupe',
          categoria_id: 'veiculo',
          grupo: null,
          nome: 'Coupés',
          ordem: 1,
          icone: null,
          pai_id: null,
        },
      ],
    ])
    render(
      <JanelaDeDados locais={[]} categorias={comVeiculos} classes={classes} aoFechar={vi.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Importar' }))
    const janela = screen.getByRole('dialog', { name: 'Importar locais' })
    await userEvent.click(within(janela).getByLabelText('Ou cole o texto aqui'))
    await userEvent.paste(
      JSON.stringify([
        { nome: 'Garagem', categoria: 'veiculo', classe: 'coupe' },
        { nome: 'Carro do arsenal', categoria: 'arma', classe: 'coupe' },
        { nome: 'Arsenal', categoria: 'arma', classe: 'disco-voador' },
      ]),
    )
    await userEvent.click(within(janela).getByRole('button', { name: 'Conferir' }))
    await userEvent.click(within(janela).getByRole('button', { name: 'Importar 3 locais' }))

    expect(importarFalso).toHaveBeenCalledWith({
      novos: [
        expect.objectContaining({ nome: 'Garagem', categoria_id: 'veiculo', classe_id: 'coupe' }),
        expect.objectContaining({
          nome: 'Carro do arsenal',
          categoria_id: 'veiculo',
          classe_id: 'coupe',
        }),
        expect.objectContaining({ nome: 'Arsenal', categoria_id: 'arma', classe_id: null }),
      ],
      sequencias: [],
    })
  })
})

describe('baixarArquivo', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('baixa o texto com o nome pedido e depois libera a URL', () => {
    vi.useFakeTimers()
    const criar = vi.fn(() => 'blob:backup')
    const liberar = vi.fn()
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: liberar })
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('mapa-leonida-2026-12-02.json')
      expect(this.href).toBe('blob:backup')
    })

    baixarArquivo('mapa-leonida-2026-12-02.json', '{"app":"mapa-leonida"}')

    expect(clique).toHaveBeenCalledOnce()
    expect(document.querySelector('a[download]')).toBeNull() // o link some depois do clique
    vi.runAllTimers()
    expect(liberar).toHaveBeenCalledWith('blob:backup')
  })
})
