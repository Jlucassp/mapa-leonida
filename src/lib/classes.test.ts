import { describe, expect, it } from 'vitest'
import {
  classesDaCategoria,
  maeDaClasse,
  rotuloDaClasse,
  subclassesDe,
  type Classe,
} from './classes'

// TU-14 de docs/06-testes.md (US-18, RF-60) e TU-15 (US-21, RF-64).

function classe(
  id: string,
  ordem: number,
  pai_id: string | null = null,
  categoria_id = 'veiculo',
): Classe {
  return { id, categoria_id, grupo: null, nome: id, ordem, icone: null, pai_id }
}

// Fora de ordem de propósito: quem manda é `ordem`.
const CLASSES = [
  classe('distintos', 6),
  classe('retro', 25, 'distintos'),
  classe('carros', 1),
  classe('sedan', 5, 'carros'),
  classe('aeronave', 4),
  classe('coupe', 1, 'carros'),
  classe('rifle', 1, null, 'arma'),
]
const POR_ID = new Map(CLASSES.map((item) => [item.id, item]))

describe('rotuloDaClasse', () => {
  it('com mãe: "Carros › Coupés"; sem mãe, só o nome', () => {
    expect(rotuloDaClasse({ nome: 'Coupés' }, { nome: 'Carros' })).toBe('Carros › Coupés')
    expect(rotuloDaClasse({ nome: 'Aeronaves' }, undefined)).toBe('Aeronaves')
  })
})

describe('maeDaClasse', () => {
  it('a classe de cima de uma subclasse; nenhuma para a de cima, a sumida ou nenhuma', () => {
    expect(maeDaClasse(POR_ID.get('coupe'), POR_ID)?.id).toBe('carros')
    expect(maeDaClasse(POR_ID.get('carros'), POR_ID)).toBeUndefined()
    expect(maeDaClasse({ pai_id: 'nave' }, POR_ID)).toBeUndefined()
    expect(maeDaClasse(undefined, POR_ID)).toBeUndefined()
  })
})

describe('classesDaCategoria', () => {
  it('só as de cima da categoria, na ordem', () => {
    expect(classesDaCategoria(CLASSES, 'veiculo').map((item) => item.id)).toEqual([
      'carros',
      'aeronave',
      'distintos',
    ])
  })

  it('categoria sem classes: nenhuma (o formulário esconde o campo)', () => {
    expect(classesDaCategoria(CLASSES, 'colecionavel')).toEqual([])
    expect(classesDaCategoria([], 'veiculo')).toEqual([])
  })
})

describe('subclassesDe', () => {
  it('as filhas da classe, na ordem; classe sem filhas, nenhuma', () => {
    expect(subclassesDe(CLASSES, 'carros').map((item) => item.id)).toEqual(['coupe', 'sedan'])
    expect(subclassesDe(CLASSES, 'distintos').map((item) => item.id)).toEqual(['retro'])
    expect(subclassesDe(CLASSES, 'aeronave')).toEqual([])
  })
})
