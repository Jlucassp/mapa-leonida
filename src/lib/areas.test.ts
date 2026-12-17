import { describe, expect, it } from 'vitest'
import {
  areaDoRascunho,
  comMaisUmPonto,
  descreverArea,
  lerArea,
  LIMITES_DA_AREA,
  metrosDoRaio,
  rascunhoDaArea,
  semOUltimoPonto,
  situacaoDaRegiao,
  textoDaDistancia,
  type Rascunho,
} from './areas'
import { MUNDO, raioDeMetros, raioEmMetros, raioParaLeaflet } from './coordenadas'

// TU-21 de docs/06-testes.md (US-25, RF-77, RF-78, ADR-0004).

const TRIANGULO: [number, number][] = [
  [0.1, 0.1],
  [0.2, 0.1],
  [0.15, 0.2],
]

describe('lerArea', () => {
  it('aceita o círculo e a região no formato do banco', () => {
    expect(lerArea({ tipo: 'circulo', raio: 0.01 })).toEqual({ tipo: 'circulo', raio: 0.01 })
    expect(lerArea({ tipo: 'regiao', pontos: TRIANGULO })).toEqual({
      tipo: 'regiao',
      pontos: TRIANGULO,
    })
    expect(lerArea({ tipo: 'circulo', raio: LIMITES_DA_AREA.raio })).not.toBeNull()
    const cem = Array.from({ length: 100 }, (_, i): [number, number] => [i / 100, 0.5])
    expect(lerArea({ tipo: 'regiao', pontos: cem })).not.toBeNull()
  })

  it.each([
    ['nada', null],
    ['texto', 'circulo'],
    ['lista', [{ tipo: 'circulo', raio: 0.01 }]],
    ['raio zero', { tipo: 'circulo', raio: 0 }],
    ['raio negativo', { tipo: 'circulo', raio: -0.01 }],
    ['raio grande demais', { tipo: 'circulo', raio: 0.21 }],
    ['raio em texto', { tipo: 'circulo', raio: '0.01' }],
    ['raio infinito', { tipo: 'circulo', raio: Infinity }],
    ['círculo sem raio', { tipo: 'circulo' }],
    ['chave a mais', { tipo: 'circulo', raio: 0.01, cor: '#fff' }],
    ['tipo que não existe', { tipo: 'quadrado', raio: 0.01 }],
    ['região com 2 pontos', { tipo: 'regiao', pontos: TRIANGULO.slice(0, 2) }],
    [
      'região com 101 pontos',
      { tipo: 'regiao', pontos: Array.from({ length: 101 }, () => [0.5, 0.5]) },
    ],
    ['ponto fora do mapa', { tipo: 'regiao', pontos: [...TRIANGULO.slice(0, 2), [1.1, 0.5]] }],
    [
      'ponto com 3 números',
      { tipo: 'regiao', pontos: [...TRIANGULO.slice(0, 2), [0.1, 0.2, 0.3]] },
    ],
    ['ponto em texto', { tipo: 'regiao', pontos: [...TRIANGULO.slice(0, 2), ['0.1', '0.2']] }],
    [
      'ponto como objeto',
      { tipo: 'regiao', pontos: [...TRIANGULO.slice(0, 2), { x: 0.1, y: 0.2 }] },
    ],
    ['região sem pontos', { tipo: 'regiao' }],
  ])('recusa %s (como o banco)', (_nome, valor) => {
    expect(lerArea(valor)).toBeNull()
  })
})

describe('o raio (ADR-0004)', () => {
  it('é uma fração da largura do mundo; em metros, 1 pixel do nível 5 ≈ 1 m', () => {
    expect(raioEmMetros(0.5)).toBe(MUNDO.largura / 2)
    expect(raioDeMetros(MUNDO.largura / 4)).toBe(0.25)
    expect(raioDeMetros(raioEmMetros(0.0136))).toBeCloseTo(0.0136, 12)
    // O L.Circle do CRS.Simple mede em unidades do mapa: os mesmos pixels.
    expect(raioParaLeaflet(0.01)).toBe(MUNDO.largura * 0.01)
  })

  it('mostra "250 m" ou "1,3 km"', () => {
    expect(metrosDoRaio(250 / MUNDO.largura)).toBe(250)
    expect(textoDaDistancia(10)).toBe('10 m')
    expect(textoDaDistancia(990)).toBe('990 m')
    expect(textoDaDistancia(1000)).toBe('1 km')
    expect(textoDaDistancia(1250)).toBe('1,3 km')
    expect(textoDaDistancia(2000)).toBe('2 km')
  })

  it('descreve a área para o cartão', () => {
    expect(descreverArea({ tipo: 'circulo', raio: 250 / MUNDO.largura })).toBe(
      'Área: círculo de 250 m em volta do pino.',
    )
    expect(descreverArea({ tipo: 'regiao', pontos: TRIANGULO })).toBe(
      'Área: região de 3 pontos desenhada no mapa.',
    )
  })
})

describe('o rascunho', () => {
  it('começa com um círculo de 200 m, ou com a área do local', () => {
    expect(rascunhoDaArea(null)).toEqual({ tipo: 'circulo', raioEmMetros: 200, pontos: [] })
    expect(rascunhoDaArea({ tipo: 'circulo', raio: 500 / MUNDO.largura })).toEqual({
      tipo: 'circulo',
      raioEmMetros: 500,
      pontos: [],
    })
    expect(rascunhoDaArea({ tipo: 'regiao', pontos: TRIANGULO })).toEqual({
      tipo: 'regiao',
      raioEmMetros: 200,
      pontos: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.1 },
        { x: 0.15, y: 0.2 },
      ],
    })
  })

  it('o raio fica entre 10 m e 2 km', () => {
    expect(rascunhoDaArea({ tipo: 'circulo', raio: 0.2 }).raioEmMetros).toBe(2000)
    expect(rascunhoDaArea({ tipo: 'circulo', raio: 1 / MUNDO.largura }).raioEmMetros).toBe(10)
    const longe: Rascunho = { tipo: 'circulo', raioEmMetros: 9000, pontos: [] }
    expect(areaDoRascunho(longe)).toEqual({ tipo: 'circulo', raio: 2000 / MUNDO.largura })
  })

  it('a região só vira área com 3 pontos; os pontos saem como [x, y]', () => {
    let rascunho: Rascunho = { tipo: 'regiao', raioEmMetros: 200, pontos: [] }
    rascunho = comMaisUmPonto(rascunho, { x: 0.1, y: 0.1 })
    rascunho = comMaisUmPonto(rascunho, { x: 0.2, y: 0.1 })
    expect(areaDoRascunho(rascunho)).toBeNull()
    rascunho = comMaisUmPonto(rascunho, { x: 0.15, y: 0.2 })
    expect(areaDoRascunho(rascunho)).toEqual({ tipo: 'regiao', pontos: TRIANGULO })
    expect(lerArea(areaDoRascunho(rascunho))).toEqual(areaDoRascunho(rascunho))
  })

  it('desfaz o último ponto e para no máximo de 100', () => {
    const tres: Rascunho = rascunhoDaArea({ tipo: 'regiao', pontos: TRIANGULO })
    expect(semOUltimoPonto(tres).pontos).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.2, y: 0.1 },
    ])
    const cheio: Rascunho = {
      tipo: 'regiao',
      raioEmMetros: 200,
      pontos: Array.from({ length: 100 }, () => ({ x: 0.5, y: 0.5 })),
    }
    expect(comMaisUmPonto(cheio, { x: 0.1, y: 0.1 })).toBe(cheio)
  })

  it('a faixa diz quantos pontos faltam', () => {
    expect(situacaoDaRegiao(0)).toBe('Toque no mapa para marcar os cantos da área (pelo menos 3).')
    expect(situacaoDaRegiao(1)).toBe('1 ponto marcado. Faltam 2 pontos para fechar a área.')
    expect(situacaoDaRegiao(2)).toBe('2 pontos marcados. Falta 1 ponto para fechar a área.')
    expect(situacaoDaRegiao(3)).toBe('3 pontos marcados. Toque para marcar mais ou salve a área.')
    expect(situacaoDaRegiao(100)).toBe('100 pontos, o máximo. Desfaça um para mudar.')
  })
})
