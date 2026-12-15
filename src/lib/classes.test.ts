import { describe, expect, it } from 'vitest'
import { agruparClasses, rotuloDaClasse, type Classe } from './classes'

// TU-14 de docs/06-testes.md (US-18, RF-60).

function classe(id: string, grupo: string | null, ordem: number, categoria_id = 'veiculo'): Classe {
  return { id, categoria_id, grupo, nome: id, ordem, icone: null }
}

describe('rotuloDaClasse', () => {
  it('com grupo: "Carros › Coupés"; sem grupo, só o nome', () => {
    expect(rotuloDaClasse({ grupo: 'Carros', nome: 'Coupés' })).toBe('Carros › Coupés')
    expect(rotuloDaClasse({ grupo: null, nome: 'Aeronaves' })).toBe('Aeronaves')
  })
})

describe('agruparClasses', () => {
  // Fora de ordem de propósito: quem manda é `ordem`.
  const CLASSES = [
    classe('retro', 'Distintos', 29),
    classe('coupe', 'Carros', 1),
    classe('aeronave', null, 12),
    classe('sedan', 'Carros', 5),
    classe('aquatico', null, 11),
    classe('caminhao', 'Serviço', 13),
    classe('rifle', 'Longas', 1, 'arma'),
  ]

  it('só as do tipo, na ordem, juntando vizinhas do mesmo grupo; as soltas ficam juntas', () => {
    expect(
      agruparClasses(CLASSES, 'veiculo').map(({ grupo, classes }) => [
        grupo,
        classes.map((item) => item.id),
      ]),
    ).toEqual([
      ['Carros', ['coupe', 'sedan']],
      [null, ['aquatico', 'aeronave']],
      ['Serviço', ['caminhao']],
      ['Distintos', ['retro']],
    ])
  })

  it('tipo sem classes: nenhum grupo (o formulário esconde o campo)', () => {
    expect(agruparClasses(CLASSES, 'colecionavel')).toEqual([])
    expect(agruparClasses([], 'veiculo')).toEqual([])
  })
})
