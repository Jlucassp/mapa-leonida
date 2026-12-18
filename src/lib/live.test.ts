import { describe, expect, it } from 'vitest'
import {
  chaveDoEndereco,
  etiquetasDaLive,
  lerRespostaDaLive,
  linkDaLive,
  tamanhoDoPrintNaLive,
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
  tipo: { nome: 'Armas', cor: '#e4572e', icone: 'pistola' },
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

  it('com o primeiro print (#93): o caminho e as medidas', () => {
    const comPrint = {
      ...GALPAO,
      print: { caminho: 'dono/local/capa.webp', largura: 600, altura: 900 },
    }
    expect(lerRespostaDaLive({ local: comPrint })).toEqual({ tipo: 'local', local: comPrint })
  })

  it('print sem medidas, nulo ou ausente (banco sem a migração da #93) também vale', () => {
    const semMedidas = { ...GALPAO, print: { caminho: 'a.webp', largura: null, altura: null } }
    expect(lerRespostaDaLive({ local: semMedidas })).toEqual({ tipo: 'local', local: semMedidas })
    expect(lerRespostaDaLive({ local: { ...GALPAO, print: null } })).toEqual({
      tipo: 'local',
      local: { ...GALPAO, print: null },
    })
    expect(lerRespostaDaLive({ local: GALPAO })).toEqual({ tipo: 'local', local: GALPAO })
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
    ['print sem o caminho', { local: { ...GALPAO, print: { largura: 1, altura: 1 } } }],
  ])('formato inesperado (%s): erro', (_caso, json) => {
    expect(() => lerRespostaDaLive(json)).toThrow()
  })
})

describe('etiquetas na sobreposição (TU-13, #93)', () => {
  it('até 5 etiquetas, todas; os repetidos juntos, com a quantidade', () => {
    expect(etiquetasDaLive(['Cofre', 'Colete', 'cofre'], false)).toEqual({
      mostrar: [
        { texto: 'Cofre', quantidade: 2 },
        { texto: 'Colete', quantidade: 1 },
      ],
      deFora: 0,
    })
  })

  it('mais de 5: as 5 primeiras e quantas ficaram de fora', () => {
    const { mostrar, deFora } = etiquetasDaLive(['1', '2', '3', '4', '5', '6', '7'], false)
    expect(mostrar.map((etiqueta) => etiqueta.texto)).toEqual(['1', '2', '3', '4', '5'])
    expect(deFora).toBe(2)
  })

  it('a conta é de etiquetas, não de itens: 6 itens com um repetido cabem', () => {
    expect(etiquetasDaLive(['1', '2', '3', '4', '5', '1'], false).deFora).toBe(0)
  })

  it('com o print ao lado, cabem 3', () => {
    const { mostrar, deFora } = etiquetasDaLive(['1', '2', '3', '4', '5'], true)
    expect(mostrar.map((etiqueta) => etiqueta.texto)).toEqual(['1', '2', '3'])
    expect(deFora).toBe(2)
  })
})

describe('tamanho do print na sobreposição (#93)', () => {
  it('em pé (capa de livro): a altura do mapinha, inteiro', () => {
    expect(tamanhoDoPrintNaLive(600, 900)).toEqual({ width: 109, height: 164 })
  })

  it('largo (print da tela): até 180 de largura, mais baixo', () => {
    expect(tamanhoDoPrintNaLive(1920, 1080)).toEqual({ width: 180, height: 101 })
  })

  it('quadrado: 164 × 164', () => {
    expect(tamanhoDoPrintNaLive(500, 500)).toEqual({ width: 164, height: 164 })
  })

  it('sem as medidas: conta como 16:9', () => {
    expect(tamanhoDoPrintNaLive(null, null)).toEqual({ width: 180, height: 101 })
    expect(tamanhoDoPrintNaLive(0, 900)).toEqual({ width: 180, height: 101 })
  })
})
