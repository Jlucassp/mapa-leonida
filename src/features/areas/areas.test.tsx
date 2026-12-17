import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Rascunho } from '../../lib/areas'
import { MapaLeonida } from '../mapa/MapaLeonida'
import { EdicaoDaArea } from './EdicaoDaArea'
import { estiloDaArea } from './estilo'

// TC-33 de docs/06-testes.md (US-25, RF-77, RF-78). O desenho no mapa (o círculo, a região
// e a área embaixo do pino) é conferido num navegador de verdade, no E2E-27.

const CIRCULO: Rascunho = { tipo: 'circulo', raioEmMetros: 200, pontos: [] }
const REGIAO: Rascunho = { tipo: 'regiao', raioEmMetros: 200, pontos: [] }
const ponto = (x: number) => ({ x, y: 0.5 })

type Props = ComponentProps<typeof EdicaoDaArea>

function abrir(troca: Partial<Props> = {}) {
  const props: Props = {
    nomeDoLocal: 'Píer do Leste',
    rascunho: CIRCULO,
    temArea: false,
    aoMudar: vi.fn(),
    aoMarcarCentro: vi.fn(),
    aoSalvar: vi.fn(),
    aoTirar: vi.fn(),
    aoCancelar: vi.fn(),
    ...troca,
  }
  const { rerender } = render(<EdicaoDaArea {...props} />)
  return {
    props,
    faixa: screen.getByRole('group', { name: 'Área de “Píer do Leste”' }),
    trocar: (rascunho: Rascunho) => rerender(<EdicaoDaArea {...props} rascunho={rascunho} />),
  }
}

/** A faixa com o rascunho de verdade (como na tela), para seguir a conversa toda. */
function ComEstado({
  inicial,
  ...props
}: Omit<Props, 'rascunho' | 'aoMudar'> & { inicial: Rascunho }) {
  const [rascunho, setRascunho] = useState(inicial)
  return <EdicaoDaArea {...props} rascunho={rascunho} aoMudar={setRascunho} />
}

describe('EdicaoDaArea (TC-33)', () => {
  it('abre com o foco na forma, o raio em metros e o Esc à mostra', () => {
    const { faixa } = abrir()

    expect(within(faixa).getByRole('radio', { name: 'Círculo' })).toBeChecked()
    expect(within(faixa).getByRole('radio', { name: 'Círculo' })).toHaveFocus()
    expect(within(faixa).getByRole('group', { name: 'Forma' })).toBeVisible()
    const raio = within(faixa).getByRole('slider', { name: 'Raio' })
    expect(raio).toHaveValue('200')
    expect(raio).toHaveAttribute('min', '10')
    expect(raio).toHaveAttribute('max', '2000')
    expect(raio).toHaveAttribute('step', '10')
    expect(raio).toHaveAttribute('aria-valuetext', '200 m')
    expect(faixa).toHaveTextContent('200 m')
    expect(faixa).toHaveTextContent('Esc cancela.')
    // Sem área salva, não há o que tirar.
    expect(within(faixa).queryByRole('button', { name: 'Tirar a área' })).not.toBeInTheDocument()
  })

  it('a barra muda o raio; Salvar, Tirar e Cancelar chamam as ações', async () => {
    const { faixa, props, trocar } = abrir({ temArea: true })

    fireEvent.change(within(faixa).getByRole('slider', { name: 'Raio' }), {
      target: { value: '1250' },
    })
    expect(props.aoMudar).toHaveBeenLastCalledWith({ ...CIRCULO, raioEmMetros: 1250 })
    trocar({ ...CIRCULO, raioEmMetros: 1250 })
    expect(within(faixa).getByRole('slider', { name: 'Raio' })).toHaveAttribute(
      'aria-valuetext',
      '1,3 km',
    )

    await userEvent.click(within(faixa).getByRole('button', { name: 'Salvar área' }))
    expect(props.aoSalvar).toHaveBeenCalledTimes(1)
    await userEvent.click(within(faixa).getByRole('button', { name: 'Tirar a área' }))
    expect(props.aoTirar).toHaveBeenCalledTimes(1)
    await userEvent.click(within(faixa).getByRole('button', { name: 'Cancelar' }))
    expect(props.aoCancelar).toHaveBeenCalledTimes(1)
  })

  it('Região: marca, desfaz e apaga pontos; só salva com 3', async () => {
    const aoSalvar = vi.fn()
    const aoMarcarCentro = vi.fn()
    render(
      <ComEstado
        inicial={CIRCULO}
        nomeDoLocal="Pântano"
        temArea={false}
        aoMarcarCentro={aoMarcarCentro}
        aoSalvar={aoSalvar}
        aoTirar={vi.fn()}
        aoCancelar={vi.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('radio', { name: 'Região' }))
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Toque no mapa para marcar os cantos da área (pelo menos 3).',
    )
    // Sem pontos: Desfazer, Apagar e Salvar não valem (mas continuam no Tab).
    for (const nome of ['Desfazer ponto', 'Apagar', 'Salvar área']) {
      expect(screen.getByRole('button', { name: nome })).toHaveAttribute('aria-disabled', 'true')
    }
    await userEvent.click(screen.getByRole('button', { name: 'Salvar área' }))
    expect(aoSalvar).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Marcar o centro' }))
    expect(aoMarcarCentro).toHaveBeenCalledTimes(1)

    // Voltar para o Círculo e de novo para a Região não perde o raio.
    await userEvent.click(screen.getByRole('radio', { name: 'Círculo' }))
    expect(screen.getByRole('slider', { name: 'Raio' })).toHaveValue('200')
    await userEvent.click(screen.getByRole('radio', { name: 'Região' }))
    expect(screen.getByRole('radio', { name: 'Região' })).toBeChecked()
  })

  it('Região com pontos: Desfazer tira o último, Apagar tira todos', async () => {
    const tres: Rascunho = { ...REGIAO, pontos: [ponto(0.1), ponto(0.2), ponto(0.3)] }
    const { faixa, props, trocar } = abrir({ rascunho: tres })

    expect(within(faixa).getByRole('status')).toHaveTextContent(
      '3 pontos marcados. Toque para marcar mais ou salve a área.',
    )
    expect(within(faixa).getByRole('button', { name: 'Salvar área' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
    await userEvent.click(within(faixa).getByRole('button', { name: 'Desfazer ponto' }))
    expect(props.aoMudar).toHaveBeenLastCalledWith({ ...tres, pontos: tres.pontos.slice(0, 2) })
    await userEvent.click(within(faixa).getByRole('button', { name: 'Apagar' }))
    expect(props.aoMudar).toHaveBeenLastCalledWith({ ...tres, pontos: [] })

    trocar({ ...tres, pontos: tres.pontos.slice(0, 2) })
    expect(within(faixa).getByRole('status')).toHaveTextContent(
      '2 pontos marcados. Falta 1 ponto para fechar a área.',
    )
    expect(within(faixa).getByRole('button', { name: 'Salvar área' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('com 100 pontos, "Marcar o centro" não marca mais', async () => {
    const cheio: Rascunho = {
      ...REGIAO,
      pontos: Array.from({ length: 100 }, (_, i) => ponto(i / 100)),
    }
    const { faixa, props } = abrir({ rascunho: cheio })

    const centro = within(faixa).getByRole('button', { name: 'Marcar o centro' })
    expect(centro).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(centro)
    expect(props.aoMarcarCentro).not.toHaveBeenCalled()
    expect(within(faixa).getByRole('status')).toHaveTextContent('100 pontos, o máximo.')
  })
})

describe('estiloDaArea', () => {
  it('translúcida, tracejada, na cor da categoria, sem pegar toque', () => {
    expect(estiloDaArea('#2a7de1')).toEqual({
      color: '#2a7de1',
      fillColor: '#2a7de1',
      weight: 2,
      opacity: 0.9,
      fillOpacity: 0.16,
      dashArray: '8 6',
      lineCap: 'round',
      interactive: false,
    })
  })

  it('mais forte com o local aberto, apagada quando já foi encontrado; cor estranha vira cinza', () => {
    expect(estiloDaArea('#2a7de1', { aberto: true })).toMatchObject({
      weight: 3,
      fillOpacity: 0.26,
    })
    expect(estiloDaArea('#2a7de1', { coletado: true })).toMatchObject({
      opacity: 0.45,
      fillOpacity: 0.08,
    })
    expect(estiloDaArea('red; background: url(x)')).toMatchObject({
      color: '#6b7280',
      fillColor: '#6b7280',
    })
  })
})

describe('MapaLeonida desenhando a área', () => {
  it('mostra a faixa e, marcando a região, a mira no centro; os pinos deixam passar o toque', () => {
    const faixa = vi.fn(() => <p>faixa da área</p>)
    const { container, rerender } = render(<MapaLeonida desenho={{ faixa }} />)

    expect(screen.getByText('faixa da área')).toBeVisible()
    const mapa = screen.getByRole('region', { name: 'Mapa' })
    expect(mapa.className).toMatch(/semPinos/)
    expect(mapa.className).not.toMatch(/escolhendo/)

    rerender(<MapaLeonida desenho={{ faixa, aoTocar: vi.fn() }} />)
    expect(mapa.className).toMatch(/escolhendo/)
    expect(container.querySelector('[class*="mira"]')).toHaveAttribute('aria-hidden', 'true')
    // A faixa recebe como achar o centro do mapa (para "Marcar o centro").
    expect(faixa).toHaveBeenCalledWith(expect.any(Function))
  })
})
