import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('mostra a barra lateral com o título "Mapa de Leonida" (US-23: sem barra superior)', () => {
    render(<App />)

    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Locais' })).toContainElement(
      screen.getByRole('heading', { level: 1, name: 'Mapa de Leonida' }),
    )
  })

  it('tem a área principal para o mapa', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})
