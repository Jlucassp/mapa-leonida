import { describe, expect, it } from 'vitest'
import {
  chaveDoEndereco,
  itensDaLive,
  lerRespostaDaLive,
  linkDaLive,
  type LocalNaLive,
} from './live'

// TU-13 de docs/06-testes.md (US-17, ADR-0008): o link da sobreposição e a resposta do banco.

const CHAVE = '0f8e2a6c-4b1d-4c3e-9a7f-1234567890ab'

const GALPAO: LocalNaLive = {
  nome: 'Galpão do porto',
  regiao: 'Vice City',
  itens: ['Colete', 'Pistola'],
  x: 0.42,
  y: 0.67,
  tipo: { nome: 'Armas', cor: '#e4572e', icone: 'crosshair' },
}

describe('link da sobreposição (TU-13)', () => {
  it('leva a chave no fragmento, que não vai para o servidor', () => {
    expect(linkDaLive('https://mapa-leonida-vi.vercel.app', CHAVE)).toBe(
      `https://mapa-leonida-vi.vercel.app/obs.html#chave=${CHAVE}`,
    )
  })

  it('ida e volta: o link montado devolve a mesma chave', () => {
    const link = new URL(linkDaLive('http://localhost:5173', CHAVE))
    expect(chaveDoEndereco(link.hash)).toBe(CHAVE)
  })

  it('aceita com ou sem "#", em maiúsculas (devolve em minúsculas) e com espaços colados', () => {
    expect(chaveDoEndereco(`chave=${CHAVE}`)).toBe(CHAVE)
    expect(chaveDoEndereco(`#chave=${CHAVE.toUpperCase()}`)).toBe(CHAVE)
    expect(chaveDoEndereco(`#chave=%20${CHAVE}%20`)).toBe(CHAVE)
  })

  it.each([
    ['sem fragmento', ''],
    ['sem a chave', '#outra=1'],
    ['chave vazia', '#chave='],
    ['chave que não é uuid', '#chave=abc'],
    ['uuid cortado', `#chave=${CHAVE.slice(0, -1)}`],
    ['uuid com sobra', `#chave=${CHAVE}0`],
  ])('%s: sem chave', (_caso, fragmento) => {
    expect(chaveDoEndereco(fragmento)).toBeNull()
  })
})

describe('resposta de local_na_live (TU-13)', () => {
  it('com o local: nome, tipo, região, itens e posição', () => {
    expect(lerRespostaDaLive({ local: GALPAO })).toEqual({ tipo: 'local', local: GALPAO })
  })

  it('local sem posição nem região também vale', () => {
    const semPosicao = { ...GALPAO, regiao: null, x: null, y: null, itens: [] }
    expect(lerRespostaDaLive({ local: semPosicao })).toEqual({ tipo: 'local', local: semPosicao })
  })

  it('nenhum local na live: vazio', () => {
    expect(lerRespostaDaLive({ local: null })).toEqual({ tipo: 'vazio' })
  })

  it('chave que não existe (trocada no app): o link não vale mais', () => {
    expect(lerRespostaDaLive(null)).toEqual({ tipo: 'link-invalido' })
  })

  it('campo a mais (se um dia viesse) fica de fora', () => {
    const resposta = lerRespostaDaLive({ local: { ...GALPAO, pauta: 'segredo' } })
    expect(resposta).toEqual({ tipo: 'local', local: GALPAO })
  })

  it.each([
    ['texto', 'oi'],
    ['sem "local"', {}],
    ['nome que não é texto', { local: { ...GALPAO, nome: 1 } }],
    ['sem o tipo', { local: { ...GALPAO, tipo: undefined } }],
  ])('formato inesperado (%s): erro', (_caso, json) => {
    expect(() => lerRespostaDaLive(json)).toThrow()
  })
})

describe('itens na sobreposição (TU-13)', () => {
  it('até 5 itens, todos', () => {
    expect(itensDaLive(['a', 'b'])).toEqual({ mostrar: ['a', 'b'], deFora: 0 })
  })

  it('mais de 5: os 5 primeiros e quantos ficaram de fora', () => {
    expect(itensDaLive(['1', '2', '3', '4', '5', '6', '7'])).toEqual({
      mostrar: ['1', '2', '3', '4', '5'],
      deFora: 2,
    })
  })
})
