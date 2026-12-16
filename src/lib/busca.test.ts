import { describe, expect, it } from 'vitest'
import {
  buscarLocais,
  estaFiltrando,
  filtrarLocais,
  normalizar,
  SEM_FILTROS,
  temFiltroDeTipoOuColetado,
  type LocalBuscavel,
} from './busca'

// TU-03 e TU-04 (US-11, RF-31) e TU-05 (US-12, RF-32 e RF-33) de docs/06-testes.md.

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

describe('buscarLocais com classes (TU-14, US-18, US-21)', () => {
  const CLASSES = new Map<string, { pai_id: string | null; nome: string }>([
    ['carros', { pai_id: null, nome: 'Carros' }],
    ['coupe', { pai_id: 'carros', nome: 'Coupés' }],
    ['distintos', { pai_id: null, nome: 'Distintos' }],
    ['retro', { pai_id: 'distintos', nome: 'Retrôs' }],
    ['aeronave', { pai_id: null, nome: 'Aeronaves' }],
  ])
  const VEICULOS = [
    local('Garagem do Jason', { classe_id: 'coupe' }),
    local('Ferro-velho', { classe_id: 'retro' }),
    local('Hangar', { classe_id: 'aeronave' }),
    local('Estacionamento', { classe_id: null }),
    local('Classe sumida', { classe_id: 'nave' }),
  ]

  it('acha pelo nome da classe, sem acento ("coupe" acha "Coupés")', () => {
    expect(nomes(buscarLocais(VEICULOS, 'coupe', CLASSES))).toEqual(['Garagem do Jason'])
    expect(nomes(buscarLocais(VEICULOS, 'AERONAVE', CLASSES))).toEqual(['Hangar'])
  })

  it('acha pela classe-mãe ("distintos" acha os Retrôs) e combina com outras palavras', () => {
    expect(nomes(buscarLocais(VEICULOS, 'distintos', CLASSES))).toEqual(['Ferro-velho'])
    expect(nomes(buscarLocais(VEICULOS, 'carros jason', CLASSES))).toEqual(['Garagem do Jason'])
  })

  it('sem a lista de classes (ou com uma classe que não está nela), só os outros campos', () => {
    expect(buscarLocais(VEICULOS, 'coupe')).toEqual([])
    expect(nomes(buscarLocais(VEICULOS, 'nave', CLASSES))).toEqual(['Hangar'])
  })

  it('filtrarLocais repassa as classes para a busca', () => {
    const lista = VEICULOS.map((item) => ({ ...item, categoria_id: 'veiculo', coletado: false }))

    expect(nomes(filtrarLocais(lista, { ...SEM_FILTROS, busca: 'retro' }, CLASSES))).toEqual([
      'Ferro-velho',
    ])
  })
})

describe('filtrarLocais (TU-05)', () => {
  const LISTA = [
    { ...local('Galpão do porto', { regiao: 'Vice City' }), categoria_id: 'arma', coletado: false },
    {
      ...local('Posto da praia', { regiao: 'Vice City' }),
      categoria_id: 'veiculo',
      coletado: true,
    },
    { ...local('Mirante', { regiao: 'Norte' }), categoria_id: 'segredo', coletado: false },
    { ...local('Arsenal', { regiao: 'Norte' }), categoria_id: 'arma', coletado: true },
  ]

  it('sem filtros, mostra tudo', () => {
    expect(nomes(filtrarLocais(LISTA, SEM_FILTROS))).toEqual(nomes(LISTA))
    expect(estaFiltrando(SEM_FILTROS)).toBe(false)
  })

  it('tipo desligado some (RF-32)', () => {
    const filtros = { ...SEM_FILTROS, tiposDesligados: new Set(['arma']) }

    expect(nomes(filtrarLocais(LISTA, filtros))).toEqual(['Posto da praia', 'Mirante'])
    expect(estaFiltrando(filtros)).toBe(true)
  })

  it('"só o que ainda não peguei" esconde os coletados (RF-33)', () => {
    const filtros = { ...SEM_FILTROS, soNaoPegos: true }

    expect(nomes(filtrarLocais(LISTA, filtros))).toEqual(['Galpão do porto', 'Mirante'])
    expect(temFiltroDeTipoOuColetado(filtros)).toBe(true)
  })

  it('tudo combina com a busca: o local precisa passar em todos', () => {
    expect(
      nomes(filtrarLocais(LISTA, { busca: 'norte', tiposDesligados: new Set(), soNaoPegos: true })),
    ).toEqual(['Mirante'])
    expect(
      nomes(
        filtrarLocais(LISTA, {
          busca: 'vice',
          tiposDesligados: new Set(['veiculo']),
          soNaoPegos: false,
        }),
      ),
    ).toEqual(['Galpão do porto'])
    expect(
      filtrarLocais(LISTA, { busca: 'vice', tiposDesligados: new Set(['arma']), soNaoPegos: true }),
    ).toEqual([])
  })

  it('só a busca também conta como "filtrando"; busca de espaços não', () => {
    expect(estaFiltrando({ ...SEM_FILTROS, busca: 'vice' })).toBe(true)
    expect(estaFiltrando({ ...SEM_FILTROS, busca: '   ' })).toBe(false)
    expect(temFiltroDeTipoOuColetado({ ...SEM_FILTROS, busca: 'vice' })).toBe(false)
  })
})
