import { describe, expect, it } from 'vitest'
import { buscarLocais, normalizar, type LocalBuscavel } from './busca'

// TU-03 e TU-04 de docs/06-testes.md (US-11, RF-31).

function local(nome: string, campos: Partial<LocalBuscavel> = {}): LocalBuscavel {
  return { nome, regiao: null, itens: [], detalhes: null, pauta: null, ...campos }
}

const LOCAIS = [
  local('Galpão do porto', { regiao: 'Vice City', itens: ['Pístola', 'Colete'] }),
  local('Posto da praia', { regiao: 'Port Gellhorn', detalhes: 'Atrás das bombas' }),
  local('Mirante', { regiao: 'Norte', pauta: 'Vídeo: o pôr do sol mais bonito' }),
]

const nomes = (lista: readonly LocalBuscavel[]) => lista.map((item) => item.nome)

describe('normalizar', () => {
  it('tira acentos, cedilha e maiúsculas e junta os espaços', () => {
    expect(normalizar('  Pístola   AÇÃO  ')).toBe('pistola acao')
  })
})

describe('buscarLocais', () => {
  it('TU-03: ignora acento e caixa ("pistola" acha "Pístola", "VICE" acha "Vice City")', () => {
    expect(nomes(buscarLocais(LOCAIS, 'pistola'))).toEqual(['Galpão do porto'])
    expect(nomes(buscarLocais(LOCAIS, 'VICE'))).toEqual(['Galpão do porto'])
    expect(nomes(buscarLocais(LOCAIS, 'galpao'))).toEqual(['Galpão do porto'])
  })

  it('TU-04: procura em nome, região, itens, como chegar e pauta', () => {
    expect(nomes(buscarLocais(LOCAIS, 'posto'))).toEqual(['Posto da praia']) // nome
    expect(nomes(buscarLocais(LOCAIS, 'gellhorn'))).toEqual(['Posto da praia']) // região
    expect(nomes(buscarLocais(LOCAIS, 'colete'))).toEqual(['Galpão do porto']) // item
    expect(nomes(buscarLocais(LOCAIS, 'bombas'))).toEqual(['Posto da praia']) // como chegar
    expect(nomes(buscarLocais(LOCAIS, 'por do sol'))).toEqual(['Mirante']) // pauta
  })

  it('várias palavras: o local precisa ter todas (em qualquer campo)', () => {
    expect(nomes(buscarLocais(LOCAIS, 'colete vice'))).toEqual(['Galpão do porto'])
    expect(nomes(buscarLocais(LOCAIS, 'colete norte'))).toEqual([])
  })

  it('busca vazia (ou só espaços) devolve todos, na mesma ordem', () => {
    expect(nomes(buscarLocais(LOCAIS, ''))).toEqual(nomes(LOCAIS))
    expect(nomes(buscarLocais(LOCAIS, '   '))).toEqual(nomes(LOCAIS))
  })

  it('parte da palavra também acha ("port" acha "porto" e "Port Gellhorn")', () => {
    expect(nomes(buscarLocais(LOCAIS, 'port'))).toEqual(['Galpão do porto', 'Posto da praia'])
  })
})
