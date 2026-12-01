import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapaLeonida } from './MapaLeonida'

// TC-06 de docs/06-testes.md. O comportamento do mapa (zoom, arraste, blocos) é testado
// num navegador de verdade, no E2E-01: o jsdom não tem layout.

describe('MapaLeonida', () => {
  it('TC-06: mostra os créditos dos blocos com os links da fonte e da licença', () => {
    render(<MapaLeonida />)
    const mapa = screen.getByRole('region', { name: 'Mapa' })

    expect(within(mapa).getByText(/GTA VI Map Tiles/)).toBeVisible()
    expect(within(mapa).getByRole('link', { name: 'gtadb.org' })).toHaveAttribute(
      'href',
      'https://map.gtadb.org',
    )
    expect(within(mapa).getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/4.0/deed.pt-br',
    )
  })

  it('TC-06: tem os botões Aproximar, Afastar e Ver a ilha inteira', () => {
    render(<MapaLeonida />)
    const zoom = screen.getByRole('group', { name: 'Zoom do mapa' })

    expect(within(zoom).getByRole('button', { name: 'Aproximar' })).toBeInTheDocument()
    expect(within(zoom).getByRole('button', { name: 'Afastar' })).toBeInTheDocument()
    expect(within(zoom).getByRole('button', { name: 'Ver a ilha inteira' })).toBeEnabled()
  })
})
