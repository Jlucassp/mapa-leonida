import { describe, expect, it } from 'vitest'
import {
  ERROS_DA_IMPORTACAO,
  lerImportacao,
  separarRepetidos,
  sequenciasDoPlano,
} from './importacao'

// TU-07 e TU-08 de docs/06-testes.md (US-15, RF-44).

const CATEGORIAS = new Set(['arma', 'veiculo', 'segredo', 'outro'])

/** O que o "Copiar dados" do protótipo copiava: a lista crua dos locais. */
const DO_PROTOTIPO = [
  {
    id: 'lm3k9x2a1',
    nome: 'Galpão do porto',
    categoria: 'arma',
    regiao: 'Vice City',
    itens: ['Colete', ' Pistola ', ''],
    detalhes: 'Entrar pelo portão dos fundos',
    pauta: '',
    status: 'a-confirmar',
    coletado: true,
    prints: ['asset-1', 'asset-2'],
    x: 0.42,
    y: 0.67,
    criadoEm: '2026-11-20T10:00:00.000Z',
    atualizadoEm: '2026-11-21T10:00:00.000Z',
  },
  {
    id: 'lm3k9x2a2',
    nome: 'Rádio pirata',
    categoria: 'segredo',
    status: 'confirmado',
    x: null,
    y: null,
  },
]

describe('lerImportacao', () => {
  it('TU-07: converte o formato do protótipo ("a-confirmar" → "a_confirmar")', () => {
    const leitura = lerImportacao(JSON.stringify(DO_PROTOTIPO), CATEGORIAS)

    expect(leitura).toEqual({
      ok: true,
      formato: 'prototipo',
      invalidos: 0,
      comPrints: 1,
      sequencias: [],
      locais: [
        {
          nome: 'Galpão do porto',
          categoria_id: 'arma',
          classe_id: null,
          regiao: 'Vice City',
          itens: ['Colete', 'Pistola'],
          detalhes: 'Entrar pelo portão dos fundos',
          pauta: null,
          status: 'a_confirmar',
          coletado: true,
          x: 0.42,
          y: 0.67,
          area: null,
          caracteristicas: [],
        },
        {
          nome: 'Rádio pirata',
          categoria_id: 'segredo',
          classe_id: null,
          regiao: null,
          itens: [],
          detalhes: null,
          pauta: null,
          status: 'confirmado',
          coletado: false,
          x: null,
          y: null,
          area: null,
          caracteristicas: [],
        },
      ],
    })
  })

  it('#97: as características vêm junto; a linha fora do formato fica de fora, as outras não', () => {
    const texto = JSON.stringify({
      app: 'mapa-leonida',
      versao: 3,
      locais: [
        {
          nome: 'Loja da praia',
          categoria: 'servico',
          caracteristicas: [
            { titulo: ' Estilo ', tipo: 'texto', texto: 'Lembrancinhas' },
            { titulo: 'Sem texto', tipo: 'texto', texto: '' },
            { titulo: 't'.repeat(41), tipo: 'texto', texto: 'x' },
            { titulo: 'Lista', tipo: 'lista', texto: 'x' },
            {
              titulo: 'Destaques',
              tipo: 'etiquetas',
              etiquetas: [
                { nome: 'Camisas', icone: 'cabide' },
                { nome: 'Bonés', icone: '<svg>' },
                { nome: '' },
                'solta',
              ],
            },
            { titulo: 'Vazia', tipo: 'etiquetas', etiquetas: [{ nome: ' ' }] },
          ],
        },
        { nome: 'Lista no lugar', caracteristicas: 'Estilo: casual' },
        {
          nome: 'Doze',
          caracteristicas: Array.from({ length: 12 }, (_, indice) => ({
            titulo: `T${indice}`,
            tipo: 'texto',
            texto: 'x',
          })),
        },
      ],
    })
    const leitura = lerImportacao(texto, new Set(['servico', 'outro']))

    if (!leitura.ok) throw new Error('não leu')
    expect(leitura.locais[0]?.caracteristicas).toEqual([
      { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        etiquetas: [
          { nome: 'Camisas', icone: 'cabide' },
          { nome: 'Bonés', icone: null },
        ],
      },
    ])
    expect(leitura.locais[1]?.caracteristicas).toEqual([])
    expect(leitura.locais[2]?.caracteristicas).toHaveLength(10)
    expect(leitura.invalidos).toBe(0)
  })

  it('a área (US-25) vem junto; fora do formato ou sem posição, fica de fora', () => {
    const circulo = { tipo: 'circulo', raio: 0.0136 }
    const regiao = {
      tipo: 'regiao',
      pontos: [
        [0.1, 0.1],
        [0.2, 0.1],
        [0.15, 0.2],
      ],
    }
    const arquivo = {
      app: 'mapa-leonida',
      versao: 2,
      locais: [
        { nome: 'Pesca', categoria: 'outro', x: 0.5, y: 0.5, area: circulo },
        { nome: 'Caça', categoria: 'outro', x: 0.15, y: 0.15, area: regiao },
        { nome: 'Raio demais', categoria: 'outro', x: 0.5, y: 0.5, area: { ...circulo, raio: 9 } },
        { nome: 'Sem lugar', categoria: 'outro', x: null, y: null, area: circulo },
        { nome: 'Antigo', categoria: 'outro', x: 0.5, y: 0.5 },
      ],
    }

    const leitura = lerImportacao(JSON.stringify(arquivo), CATEGORIAS)

    if (!leitura.ok) throw new Error('não leu')
    expect(leitura.invalidos).toBe(0)
    expect(leitura.locais.map((local) => [local.nome, local.area])).toEqual([
      ['Pesca', circulo],
      ['Caça', regiao],
      ['Raio demais', null],
      ['Sem lugar', null],
      ['Antigo', null],
    ])
  })

  it('TU-08: JSON inválido é recusado com mensagem clara', () => {
    expect(lerImportacao('{"locais": [', CATEGORIAS)).toEqual({
      ok: false,
      erro: ERROS_DA_IMPORTACAO.json,
    })
    expect(ERROS_DA_IMPORTACAO.json).toBe(
      'Não deu para ler: o texto não é um JSON válido. Use o arquivo do "Exportar" ou o texto do "Copiar dados" do protótipo.',
    )
  })

  it('TU-08: JSON de outro formato, ou de uma versão mais nova do app, também', () => {
    expect(lerImportacao('{"nome": "x"}', CATEGORIAS)).toEqual({
      ok: false,
      erro: ERROS_DA_IMPORTACAO.formato,
    })
    expect(lerImportacao('"texto solto"', CATEGORIAS)).toEqual({
      ok: false,
      erro: ERROS_DA_IMPORTACAO.formato,
    })
    expect(
      lerImportacao(JSON.stringify({ app: 'mapa-leonida', versao: 4, locais: [] }), CATEGORIAS),
    ).toEqual({ ok: false, erro: ERROS_DA_IMPORTACAO.versao })
  })

  it('#95: as sequências das etapas vêm pela posição de cada local no arquivo', () => {
    const arquivo = {
      app: 'mapa-leonida',
      versao: 3,
      locais: [
        { nome: 'Casa do Jason', categoria: 'outro', x: 0.5, y: 0.5 },
        { nome: '', categoria: 'outro' }, // inválido: fica de fora, e as etapas dele também
        { nome: 'Biblioteca', categoria: 'outro', x: 0.4, y: 0.4 },
        { nome: 'Farol', categoria: 'outro' },
      ],
      sequencias: [
        { nome: ' Letal por Natureza ', etapas: [2, 1, 0, 2, 9, 'x'] },
        { nome: 'letal por natureza', etapas: [3] }, // o mesmo nome: vale a primeira
        { nome: 'Só inválidos', etapas: [1] },
        { nome: '', etapas: [0] },
        { nome: 'a'.repeat(121), etapas: [0] },
        { nome: 'Sem etapas' },
        'texto solto',
        { nome: 'Missão do farol', etapas: [3, 0] },
      ],
    }

    const leitura = lerImportacao(JSON.stringify(arquivo), CATEGORIAS)

    if (!leitura.ok) throw new Error('não leu')
    expect(leitura.invalidos).toBe(1)
    // Na leitura: Casa do Jason é 0, Biblioteca 1 e Farol 2.
    expect(leitura.sequencias).toEqual([
      { nome: 'Letal por Natureza', etapas: [1, 0] },
      { nome: 'Missão do farol', etapas: [2, 0] },
    ])
  })

  it('#95: arquivo sem sequências (versão 2 ou antes) não traz nenhuma', () => {
    const leitura = lerImportacao(
      JSON.stringify({
        app: 'mapa-leonida',
        versao: 2,
        locais: [{ nome: 'A', categoria: 'outro' }],
      }),
      CATEGORIAS,
    )

    expect(leitura).toMatchObject({ ok: true, sequencias: [] })
  })

  it('o formato do app: "categoria", posição e prints (que não vêm junto)', () => {
    const arquivo = {
      app: 'mapa-leonida',
      versao: 1,
      exportado_em: '2026-12-02T12:00:00Z',
      locais: [{ nome: 'Posto', categoria: 'veiculo', x: 0.5, y: 0.5, prints: ['u/l/a.webp'] }],
    }

    const leitura = lerImportacao(JSON.stringify(arquivo), CATEGORIAS)

    expect(leitura).toMatchObject({
      ok: true,
      formato: 'app',
      comPrints: 1,
      locais: [{ nome: 'Posto', categoria_id: 'veiculo', x: 0.5, y: 0.5 }],
    })
  })

  it('US-18, #79: a classe que existe entra e leva o local para a categoria dela; senão, fica sem', () => {
    const classes = new Map([
      ['coupe', 'veiculo'],
      ['aeronave', 'veiculo'],
    ])
    const leitura = lerImportacao(
      JSON.stringify({
        app: 'mapa-leonida',
        versao: 1,
        locais: [
          { nome: 'Garagem', categoria: 'veiculo', classe: 'coupe' },
          { nome: 'Hangar', categoria_id: 'veiculo', classe_id: 'aeronave' },
          { nome: 'Pistola coupé', categoria: 'arma', classe: 'coupe' },
          { nome: 'Nave', categoria: 'nave', classe: 'coupe' },
          { nome: 'Sumida', categoria: 'veiculo', classe: 'disco-voador' },
          { nome: 'Sumida sem tipo', categoria: 'nave', classe: 'disco-voador' },
          { nome: 'Antigo', categoria: 'veiculo' },
        ],
      }),
      CATEGORIAS,
      classes,
    )

    if (!leitura.ok) throw new Error('não leu')
    expect(
      leitura.locais.map((local) => [local.nome, local.categoria_id, local.classe_id]),
    ).toEqual([
      ['Garagem', 'veiculo', 'coupe'],
      ['Hangar', 'veiculo', 'aeronave'],
      // A classe manda: foi assim que a #79 levou classes de uma categoria para outra.
      ['Pistola coupé', 'veiculo', 'coupe'],
      ['Nave', 'veiculo', 'coupe'],
      ['Sumida', 'veiculo', null],
      ['Sumida sem tipo', 'outro', null],
      ['Antigo', 'veiculo', null],
    ])
  })

  it('#70: "missao" de arquivo antigo (versão 1 ou protótipo) era "Missões e atividades" e vira Atividades', () => {
    const tipos = new Set([...CATEGORIAS, 'atividade', 'missao'])
    const tipoDe = (texto: string, categorias: ReadonlySet<string> = tipos) => {
      const leitura = lerImportacao(texto, categorias)
      if (!leitura.ok) throw new Error('não leu')
      return leitura.locais.map((local) => local.categoria_id)
    }
    const doApp = (versao?: number) =>
      JSON.stringify({
        app: 'mapa-leonida',
        versao,
        locais: [{ nome: 'Corrida', categoria: 'missao' }],
      })

    expect(tipoDe(JSON.stringify([{ nome: 'Corrida', categoria: 'missao' }]))).toEqual([
      'atividade',
    ])
    expect(tipoDe(doApp(1))).toEqual(['atividade'])
    expect(tipoDe(doApp())).toEqual(['atividade'])
    expect(tipoDe(doApp(2))).toEqual(['missao'])
    // Banco ainda sem Atividades: fica como veio.
    expect(tipoDe(doApp(1), new Set([...CATEGORIAS, 'missao']))).toEqual(['missao'])
  })

  /** As 10 categorias e algumas classes do banco depois da #79, com a categoria de cada uma. */
  const CATEGORIAS_DA_79 = new Set([
    'missao',
    'roubo',
    'atividade',
    'exploracao',
    'colecionavel',
    'arma',
    'veiculo',
    'servico',
    'comida',
    'outro',
  ])
  const CLASSES_DA_79 = new Map([
    ['evento-aleatorio', 'missao'],
    ['easter-egg', 'missao'],
    ['cofre', 'roubo'],
    ['laboratorio-de-bala-gato', 'roubo'],
    ['esporte-pesca', 'atividade'],
    ['esporte-caca', 'atividade'],
    ['meditacao', 'exploracao'],
    ['carros-do-wyman', 'exploracao'],
    ['transgressor', 'exploracao'],
    ['riata', 'exploracao'],
    ['mamba-gt', 'exploracao'],
    ['reynolds-kit-car', 'exploracao'],
    ['deviant', 'exploracao'],
  ])
  function categoriasEClasses(
    locais: readonly Record<string, string>[],
    categorias: ReadonlySet<string> = CATEGORIAS_DA_79,
    classes: ReadonlyMap<string, string> = CLASSES_DA_79,
  ) {
    const leitura = lerImportacao(
      JSON.stringify({ app: 'mapa-leonida', versao: 2, locais }),
      categorias,
      classes,
    )
    if (!leitura.ok) throw new Error('não leu')
    return leitura.locais.map((local) => [local.nome, local.categoria_id, local.classe_id])
  }

  it('#75, #79: "Carros do Wyman" de backup antigo entra com o carro do nome como subclasse', () => {
    const doWyman = (nome: string) => ({
      nome,
      categoria: 'colecionavel',
      classe: 'carros-do-wyman',
    })
    const locais = [
      doWyman('Transgressor do porto'),
      doWyman('RIATA no deserto'),
      doWyman('Mamba GT na garagem'),
      doWyman('Kit car do Reynolds'),
      doWyman('Deviant azul'),
      doWyman('Carro misterioso'),
      // Backup da #75 até a #79: a categoria "Ache carros para o Wyman", com o carro.
      { nome: 'Riata da #75', categoria: 'wyman', classe: 'riata' },
      { nome: 'Sem carro da #75', categoria: 'wyman' },
    ]

    expect(categoriasEClasses(locais)).toEqual([
      ['Transgressor do porto', 'exploracao', 'transgressor'],
      ['RIATA no deserto', 'exploracao', 'riata'],
      ['Mamba GT na garagem', 'exploracao', 'mamba-gt'],
      ['Kit car do Reynolds', 'exploracao', 'reynolds-kit-car'],
      ['Deviant azul', 'exploracao', 'deviant'],
      ['Carro misterioso', 'exploracao', 'carros-do-wyman'],
      ['Riata da #75', 'exploracao', 'riata'],
      ['Sem carro da #75', 'exploracao', 'carros-do-wyman'],
    ])
    // Banco da #75 (sem a migração da #79): os carros ficam no tipo do Wyman.
    const daSetentaECinco = new Map([
      ['transgressor', 'wyman'],
      ['riata', 'wyman'],
    ])
    expect(
      categoriasEClasses(
        locais.slice(0, 2),
        new Set([...CATEGORIAS, 'colecionavel', 'wyman']),
        daSetentaECinco,
      ),
    ).toEqual([
      ['Transgressor do porto', 'wyman', 'transgressor'],
      ['RIATA no deserto', 'wyman', 'riata'],
    ])
  })

  it('#79: categorias e classes que saíram vão para onde a migração levou os locais', () => {
    expect(
      categoriasEClasses([
        { nome: 'Assalto na rua', categoria: 'evento' },
        { nome: 'Pé-grande', categoria: 'segredo' },
        { nome: 'Cofre da praia', categoria: 'dinheiro' },
        { nome: 'Laboratório', categoria: 'colecionavel', classe: 'laboratorio-de-bala-gato' },
        { nome: 'Pedra', categoria: 'colecionavel', classe: 'meditacao' },
        { nome: 'Lago', categoria: 'animal', classe: 'pesca' },
        { nome: 'Mata', categoria: 'animal', classe: 'caca' },
        { nome: 'Onça', categoria: 'animal' },
        { nome: 'Raro', categoria: 'animal', classe: 'raro' },
      ]),
    ).toEqual([
      ['Assalto na rua', 'missao', 'evento-aleatorio'],
      ['Pé-grande', 'missao', 'easter-egg'],
      ['Cofre da praia', 'roubo', 'cofre'],
      ['Laboratório', 'roubo', 'laboratorio-de-bala-gato'],
      ['Pedra', 'exploracao', 'meditacao'],
      ['Lago', 'atividade', 'esporte-pesca'],
      ['Mata', 'atividade', 'esporte-caca'],
      ['Onça', 'outro', null],
      ['Raro', 'outro', null],
    ])
    // Banco sem a migração (as categorias e classes antigas ainda lá): fica como veio.
    expect(
      categoriasEClasses(
        [
          { nome: 'Assalto na rua', categoria: 'evento' },
          { nome: 'Lago', categoria: 'animal', classe: 'pesca' },
        ],
        new Set([...CATEGORIAS, 'evento', 'animal', 'atividade']),
        new Map([
          ['pesca', 'animal'],
          ['esporte-pesca', 'atividade'],
        ]),
      ),
    ).toEqual([
      ['Assalto na rua', 'evento', null],
      ['Lago', 'animal', 'pesca'],
    ])
  })

  it('regras do formulário (RN-03): sem nome ou fora dos limites fica de fora e é contado', () => {
    const leitura = lerImportacao(
      JSON.stringify([
        { nome: 'Válido' },
        { nome: '   ' },
        { regiao: 'sem nome' },
        'texto solto',
        null,
        { nome: 'x'.repeat(121) },
        { nome: 'Muitos itens', itens: Array.from({ length: 51 }, (_, i) => `item ${i}`) },
        { nome: 'Item longo', itens: ['x'.repeat(121)] },
        { nome: 'Itens não é lista', itens: 'Colete' },
        { nome: 'Região longa', regiao: 'x'.repeat(81) },
      ]),
      CATEGORIAS,
    )

    expect(leitura).toMatchObject({ ok: true, invalidos: 9 })
    if (!leitura.ok) throw new Error('não leu')
    expect(leitura.locais.map((local) => local.nome)).toEqual(['Válido'])
  })

  it('tipo que não existe vira "Outros"; posição fora do mapa ou pela metade fica sem posição', () => {
    const leitura = lerImportacao(
      JSON.stringify([
        { nome: 'A', categoria: 'nave', x: 0.5, y: 0.5 },
        { nome: 'B', x: 1.5, y: 0.5 },
        { nome: 'C', x: 0.5 },
        { nome: 'D', x: '0.5', y: '0.5' },
      ]),
      CATEGORIAS,
    )

    if (!leitura.ok) throw new Error('não leu')
    expect(
      leitura.locais.map((local) => [local.nome, local.categoria_id, local.x, local.y]),
    ).toEqual([
      ['A', 'outro', 0.5, 0.5],
      ['B', 'outro', null, null],
      ['C', 'outro', null, null],
      ['D', 'outro', null, null],
    ])
  })
})

describe('separarRepetidos', () => {
  const novo = (nome: string, x: number | null = 0.5, y: number | null = 0.5) => ({
    nome,
    categoria_id: 'outro',
    classe_id: null,
    regiao: null,
    itens: [],
    detalhes: null,
    pauta: null,
    status: 'confirmado' as const,
    coletado: false,
    x,
    y,
    area: null,
    caracteristicas: [],
  })

  it('mesmo nome (sem diferença de maiúsculas) e mesma posição já existe: fica de fora', () => {
    const resultado = separarRepetidos(
      [
        novo('Galpão do porto'),
        novo('Posto'),
        novo('Posto', 0.1, 0.1),
        novo('Sem lugar', null, null),
      ],
      [
        { nome: 'galpão do porto', x: 0.5, y: 0.5 },
        { nome: 'Sem lugar', x: null, y: null },
      ],
    )

    expect(resultado.novos.map((local) => [local.nome, local.x])).toEqual([
      ['Posto', 0.5],
      ['Posto', 0.1],
    ])
    expect(resultado.repetidos).toBe(2)
  })

  it('repetido dentro do próprio arquivo entra uma vez só', () => {
    expect(separarRepetidos([novo('A'), novo('A')], []).repetidos).toBe(1)
  })

  it('#95: diz onde cada local foi parar: um dos novos ou o que já existe', () => {
    const resultado = separarRepetidos(
      [novo('Casa'), novo('Posto'), novo('Casa'), novo('Biblioteca'), novo('Sem id')],
      [
        { id: 'posto-1', nome: 'Posto', x: 0.5, y: 0.5 },
        { nome: 'Sem id', x: 0.5, y: 0.5 },
      ],
    )

    expect(resultado.novos.map((local) => local.nome)).toEqual(['Casa', 'Biblioteca'])
    expect(resultado.destinos).toEqual([
      { novo: 0 },
      { existente: 'posto-1' },
      { novo: 0 },
      { novo: 1 },
      null,
    ])
  })
})

describe('sequenciasDoPlano (#95)', () => {
  it('troca a posição pelo destino; o repetido fica uma vez e a vazia sai', () => {
    const destinos = [{ novo: 0 }, { existente: 'posto-1' }, { novo: 0 }, null]

    expect(
      sequenciasDoPlano(
        [
          { nome: 'Letal por Natureza', etapas: [1, 0, 2, 3] },
          { nome: 'Sem ninguém', etapas: [3] },
        ],
        destinos,
      ),
    ).toEqual([{ nome: 'Letal por Natureza', etapas: [{ existente: 'posto-1' }, { novo: 0 }] }])
  })
})
