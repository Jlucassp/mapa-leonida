import { describe, expect, it } from 'vitest'
import { MUNDO, deLeaflet, paraLeaflet } from './coordenadas'

// Casos TU-01 e TU-02 de docs/06-testes.md (RN-01, ADR-0004).
// `toEqual` diferencia 0 de -0, então os cantos também garantem que o topo não vira -0.

describe('paraLeaflet', () => {
  it('TU-01: (0, 0) e (1, 1) caem nos cantos do mundo', () => {
    expect(paraLeaflet(0, 0)).toEqual([0, 0])
    expect(paraLeaflet(1, 1)).toEqual([-MUNDO.altura, MUNDO.largura])
  })

  it('TU-01: os outros dois cantos e o centro', () => {
    expect(paraLeaflet(1, 0)).toEqual([0, MUNDO.largura]) // superior direito
    expect(paraLeaflet(0, 1)).toEqual([-MUNDO.altura, 0]) // inferior esquerdo
    expect(paraLeaflet(0.5, 0.5)).toEqual([-MUNDO.altura / 2, MUNDO.largura / 2])
  })
})

describe('deLeaflet', () => {
  it('TU-01: os cantos do mundo voltam a (0, 0) e (1, 1)', () => {
    expect(deLeaflet(0, 0)).toEqual({ x: 0, y: 0 })
    expect(deLeaflet(-MUNDO.altura, MUNDO.largura)).toEqual({ x: 1, y: 1 })
  })

  it('TU-01: ida e volta não perde precisão', () => {
    // Grade de 101 × 101 pontos cobrindo o mapa inteiro, bordas incluídas.
    let maiorErro = 0
    for (let i = 0; i <= 100; i++) {
      for (let j = 0; j <= 100; j++) {
        const x = i / 100
        const y = j / 100
        const volta = deLeaflet(...paraLeaflet(x, y))
        if (volta === null) throw new Error(`(${x}, ${y}) saiu do mapa na volta`)
        maiorErro = Math.max(maiorErro, Math.abs(volta.x - x), Math.abs(volta.y - y))
      }
    }
    // Sobra só arredondamento de ponto flutuante: 1e-12 do mundo é ~0,00000002 px.
    expect(maiorErro).toBeLessThan(1e-12)
  })

  it.each([
    { onde: 'acima do topo', lat: 1, lng: 100 },
    { onde: 'abaixo da base', lat: -MUNDO.altura - 1, lng: 100 },
    { onde: 'à esquerda', lat: -100, lng: -1 },
    { onde: 'à direita', lat: -100, lng: MUNDO.largura + 1 },
    { onde: 'inválido (NaN)', lat: Number.NaN, lng: 100 },
  ])('TU-02: ponto $onde retorna null', ({ lat, lng }) => {
    expect(deLeaflet(lat, lng)).toBeNull()
  })
})
