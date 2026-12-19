import { describe, expect, it } from 'vitest'
import {
  alternarChaves,
  buscarLocais,
  chaveDaCategoria,
  chaveDaClasse,
  chaveDoLocal,
  chavesDaCategoria,
  chavesDaClasse,
  estaFiltrando,
  filtrarLocais,
  normalizar,
  SEM_FILTROS,
  temFiltroDeClasseOuColetado,
  visibilidade,
  type LocalBuscavel,
} from './busca'

// TU-03 e TU-04 (US-11, RF-31), TU-05 (US-12, RF-32 e RF-33) e TU-19 (US-23, filtro por classe)
// de docs/06-testes.md.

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

  it('#97: procura nas características (título, texto e etiquetas), sem acento', () => {
    const lojas = [
      local('Loja da praia', {
        caracteristicas: [
          { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
          { titulo: 'Destaques', tipo: 'etiquetas', etiquetas: [{ nome: 'Bonés', icone: null }] },
        ],
      }),
      local('Pier', { caracteristicas: [{ titulo: 'Iscas', tipo: 'texto', texto: 'Minhoca' }] }),
      local('Fora do formato', { caracteristicas: 'Estilo: bones' }),
    ]

    expect(nomes(buscarLocais(lojas, 'lembrancinhas'))).toEqual(['Loja da praia'])
    expect(nomes(buscarLocais(lojas, 'bones'))).toEqual(['Loja da praia'])
    expect(nomes(buscarLocais(lojas, 'iscas minhoca'))).toEqual(['Pier'])
    expect(nomes(buscarLocais(lojas, 'destaques'))).toEqual(['Loja da praia'])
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

// Classes de teste: Roubos com uma mãe (Receptadores) e as subclasses; Armas sem classes.
const ROUBOS = [
  { id: 'cofre', categoria_id: 'roubo', pai_id: null, nome: 'Cofres' },
  { id: 'receptador', categoria_id: 'roubo', pai_id: null, nome: 'Receptadores' },
  { id: 'randy', categoria_id: 'roubo', pai_id: 'receptador', nome: 'Randy' },
  { id: 'moses', categoria_id: 'roubo', pai_id: 'receptador', nome: 'Moses' },
]
const POR_ID = new Map(ROUBOS.map((classe) => [classe.id, classe]))

describe('filtrarLocais (TU-05)', () => {
  const LISTA = [
    {
      ...local('Galpão do porto', { regiao: 'Vice City', classe_id: 'cofre' }),
      categoria_id: 'roubo',
      coletado: false,
    },
    {
      ...local('Oficina do Randy', { regiao: 'Vice City', classe_id: 'randy' }),
      categoria_id: 'roubo',
      coletado: true,
    },
    { ...local('Mirante', { regiao: 'Norte' }), categoria_id: 'outro', coletado: false },
    { ...local('Arsenal', { regiao: 'Norte' }), categoria_id: 'arma', coletado: true },
  ]
  const ocultos = (...chaves: string[]) => ({ ...SEM_FILTROS, ocultos: new Set(chaves) })

  it('sem filtros, mostra tudo', () => {
    expect(nomes(filtrarLocais(LISTA, SEM_FILTROS, POR_ID))).toEqual(nomes(LISTA))
    expect(estaFiltrando(SEM_FILTROS)).toBe(false)
  })

  it('classe escondida some, e só ela (RF-32, US-23)', () => {
    const filtros = ocultos(chaveDaClasse('cofre'))

    expect(nomes(filtrarLocais(LISTA, filtros, POR_ID))).toEqual([
      'Oficina do Randy',
      'Mirante',
      'Arsenal',
    ])
    expect(estaFiltrando(filtros)).toBe(true)
  })

  it('esconder a categoria esconde os locais sem classe dela', () => {
    expect(nomes(filtrarLocais(LISTA, ocultos(chaveDaCategoria('arma')), POR_ID))).toEqual([
      'Galpão do porto',
      'Oficina do Randy',
      'Mirante',
    ])
  })

  it('"só o que ainda não encontrei" esconde os encontrados (RF-33)', () => {
    const filtros = { ...SEM_FILTROS, soNaoPegos: true }

    expect(nomes(filtrarLocais(LISTA, filtros, POR_ID))).toEqual(['Galpão do porto', 'Mirante'])
    expect(temFiltroDeClasseOuColetado(filtros)).toBe(true)
  })

  it('tudo combina com a busca: o local precisa passar em todos', () => {
    expect(
      nomes(filtrarLocais(LISTA, { busca: 'norte', ocultos: new Set(), soNaoPegos: true }, POR_ID)),
    ).toEqual(['Mirante'])
    expect(
      nomes(
        filtrarLocais(
          LISTA,
          { busca: 'vice', ocultos: new Set([chaveDaClasse('randy')]), soNaoPegos: false },
          POR_ID,
        ),
      ),
    ).toEqual(['Galpão do porto'])
    expect(
      filtrarLocais(
        LISTA,
        { busca: 'vice', ocultos: new Set([chaveDaClasse('cofre')]), soNaoPegos: true },
        POR_ID,
      ),
    ).toEqual([])
  })

  it('só a busca também conta como "filtrando"; busca de espaços não', () => {
    expect(estaFiltrando({ ...SEM_FILTROS, busca: 'vice' })).toBe(true)
    expect(estaFiltrando({ ...SEM_FILTROS, busca: '   ' })).toBe(false)
    expect(temFiltroDeClasseOuColetado({ ...SEM_FILTROS, busca: 'vice' })).toBe(false)
  })
})

describe('chaves do filtro por classe (TU-19, US-23)', () => {
  it('a chave do local é a da classe dele; sem classe (ou com uma que sumiu), a da categoria', () => {
    expect(chaveDoLocal({ categoria_id: 'roubo', classe_id: 'randy' }, POR_ID)).toBe('classe:randy')
    expect(chaveDoLocal({ categoria_id: 'roubo', classe_id: null }, POR_ID)).toBe('categoria:roubo')
    expect(chaveDoLocal({ categoria_id: 'roubo', classe_id: 'sumiu' }, POR_ID)).toBe(
      'categoria:roubo',
    )
  })

  it('a classe-mãe leva as subclasses; a categoria leva todas as classes e os sem classe', () => {
    expect(chavesDaClasse({ id: 'receptador' }, ROUBOS)).toEqual([
      'classe:receptador',
      'classe:randy',
      'classe:moses',
    ])
    expect(chavesDaClasse({ id: 'cofre' }, ROUBOS)).toEqual(['classe:cofre'])
    expect(chavesDaCategoria('roubo', ROUBOS)).toEqual([
      'categoria:roubo',
      'classe:cofre',
      'classe:receptador',
      'classe:randy',
      'classe:moses',
    ])
    expect(chavesDaCategoria('arma', ROUBOS)).toEqual(['categoria:arma'])
  })

  it('visibilidade: todas, algumas ou nenhuma à mostra', () => {
    const chaves = ['classe:receptador', 'classe:randy', 'classe:moses']

    expect(visibilidade(new Set(), chaves)).toBe('todas')
    expect(visibilidade(new Set(['classe:randy']), chaves)).toBe('algumas')
    expect(visibilidade(new Set(chaves), chaves)).toBe('nenhuma')
  })

  it('alternar: tudo à mostra esconde tudo; algo escondido mostra tudo; o resto fica', () => {
    const chaves = ['classe:receptador', 'classe:randy']
    const outra = 'classe:cofre'

    expect([...alternarChaves(new Set([outra]), chaves)].sort()).toEqual([
      'classe:cofre',
      'classe:randy',
      'classe:receptador',
    ])
    expect([...alternarChaves(new Set([outra, 'classe:randy']), chaves)]).toEqual([outra])
    expect([...alternarChaves(new Set([outra, ...chaves]), chaves)]).toEqual([outra])
  })
})
