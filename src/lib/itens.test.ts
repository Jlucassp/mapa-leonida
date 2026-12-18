import { describe, expect, it } from 'vitest'
import { etiquetasDosItens, textoDaEtiqueta } from './itens'

// TU-22 de docs/06-testes.md (#93): os itens do local viram etiquetas, como no mapa do jogo.

describe('etiquetas dos itens (TU-22)', () => {
  it('um item por etiqueta, na ordem em que foram escritos', () => {
    expect(etiquetasDosItens(['Cofre', 'Revólver'])).toEqual([
      { texto: 'Cofre', quantidade: 1 },
      { texto: 'Revólver', quantidade: 1 },
    ])
  })

  it('repetido vira uma etiqueta só, com a quantidade, no lugar da primeira vez', () => {
    expect(etiquetasDosItens(['Cofre', 'Colete', 'Cofre'])).toEqual([
      { texto: 'Cofre', quantidade: 2 },
      { texto: 'Colete', quantidade: 1 },
    ])
  })

  it('sem diferenciar maiúsculas nem espaços sobrando; fica o texto da primeira vez', () => {
    expect(etiquetasDosItens(['Ácido  Líquido', ' ácido líquido ', 'ÁCIDO LÍQUIDO'])).toEqual([
      { texto: 'Ácido Líquido', quantidade: 3 },
    ])
  })

  it('acento conta: "Pá" e "Pa" são itens diferentes', () => {
    expect(etiquetasDosItens(['Pá', 'Pa'])).toHaveLength(2)
  })

  it('item vazio não vira etiqueta', () => {
    expect(etiquetasDosItens(['', '   ', 'Cofre'])).toEqual([{ texto: 'Cofre', quantidade: 1 }])
    expect(etiquetasDosItens([])).toEqual([])
  })

  it('o texto da etiqueta: com "×N" só quando repete', () => {
    expect(textoDaEtiqueta({ texto: 'Cofre', quantidade: 1 })).toBe('Cofre')
    expect(textoDaEtiqueta({ texto: 'Cofre', quantidade: 2 })).toBe('Cofre ×2')
  })
})
