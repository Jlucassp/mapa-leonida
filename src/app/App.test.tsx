import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('mostra a barra superior com o título "Mapa de Leonida"', () => {
    render(<App />)

    const barra = screen.getByRole('banner')
    expect(barra).toContainElement(
      screen.getByRole('heading', { level: 1, name: 'Mapa de Leonida' }),
    )
  })

  it('tem a área principal para o mapa', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})
