import { describe, expect, it } from 'vitest'
import { ERROS_DA_IMPORTACAO, lerImportacao, separarRepetidos } from './importacao'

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
        },
      ],
    })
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
      lerImportacao(JSON.stringify({ app: 'mapa-leonida', versao: 3, locais: [] }), CATEGORIAS),
    ).toEqual({ ok: false, erro: ERROS_DA_IMPORTACAO.versao })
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

  it('US-18: a classe entra só se existir e for do tipo do local; senão, fica sem', () => {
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
      ['Pistola coupé', 'arma', null],
      ['Nave', 'outro', null],
      ['Sumida', 'veiculo', null],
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

  it('#75: "Carros do Wyman" de backup antigo vai para o tipo novo, com o carro do nome como classe', () => {
    const classes = new Map([
      ['carros-do-wyman', 'colecionavel'],
      ['transgressor', 'wyman'],
      ['riata', 'wyman'],
      ['mamba-gt', 'wyman'],
      ['reynolds-kit-car', 'wyman'],
      ['deviant', 'wyman'],
    ])
    const doWyman = (nome: string) => ({
      nome,
      categoria: 'colecionavel',
      classe: 'carros-do-wyman',
    })
    const texto = JSON.stringify({
      app: 'mapa-leonida',
      versao: 2,
      locais: [
        doWyman('Transgressor do porto'),
        doWyman('RIATA no deserto'),
        doWyman('Mamba GT na garagem'),
        doWyman('Kit car do Reynolds'),
        doWyman('Deviant azul'),
        doWyman('Carro misterioso'),
      ],
    })
    const tiposEClasses = (categorias: ReadonlySet<string>) => {
      const leitura = lerImportacao(texto, categorias, classes)
      if (!leitura.ok) throw new Error('não leu')
      return leitura.locais.map((local) => [local.categoria_id, local.classe_id])
    }

    expect(tiposEClasses(new Set([...CATEGORIAS, 'colecionavel', 'wyman']))).toEqual([
      ['wyman', 'transgressor'],
      ['wyman', 'riata'],
      ['wyman', 'mamba-gt'],
      ['wyman', 'reynolds-kit-car'],
      ['wyman', 'deviant'],
      ['wyman', null],
    ])
    // Banco ainda sem o tipo novo: fica como veio.
    expect(tiposEClasses(new Set([...CATEGORIAS, 'colecionavel']))[0]).toEqual([
      'colecionavel',
      'carros-do-wyman',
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
})
