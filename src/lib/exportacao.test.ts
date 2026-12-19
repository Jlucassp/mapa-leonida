import { describe, expect, it } from 'vitest'
import { montarExportacao, nomeDoArquivo } from './exportacao'
import { lerImportacao } from './importacao'

// Exportar (US-15, RF-43): o formato de docs/04-modelo-de-dados.md.

const BASE = {
  owner_id: 'u1',
  classe_id: null,
  regiao: null,
  itens: [],
  detalhes: null,
  pauta: null,
  status: 'confirmado',
  coletado: false,
  area: null,
  caracteristicas: [],
  criado_em: '2026-12-01T00:00:00Z',
  atualizado_em: '2026-12-01T00:00:00Z',
}

const LOCAIS = [
  {
    ...BASE,
    id: 'l1',
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola'],
    detalhes: 'Entrar pelo portão dos fundos',
    status: 'a_confirmar',
    x: 0.42,
    y: 0.67,
    caracteristicas: [
      { titulo: 'Estilo', tipo: 'texto', texto: 'Militar' },
      { titulo: 'Destaques', tipo: 'etiquetas', etiquetas: [{ nome: 'Coletes', icone: 'cabide' }] },
    ],
  },
  { ...BASE, id: 'l2', nome: 'Rádio pirata', categoria_id: 'segredo', x: null, y: null },
  {
    ...BASE,
    id: 'l3',
    nome: 'Garagem do Jason',
    categoria_id: 'veiculo',
    classe_id: 'coupe',
    x: 0.3,
    y: 0.4,
    area: { tipo: 'circulo', raio: 0.01 },
  },
]

describe('montarExportacao', () => {
  it('todos os locais no formato do arquivo, com os caminhos dos prints', () => {
    const exportacao = montarExportacao(
      LOCAIS,
      new Map([['l1', ['u1/l1/a.webp', 'u1/l1/b.webp']]]),
      new Date('2026-12-02T15:30:00Z'),
    )

    expect(exportacao).toEqual({
      app: 'mapa-leonida',
      versao: 3,
      exportado_em: '2026-12-02T15:30:00.000Z',
      locais: [
        {
          nome: 'Galpão do porto',
          categoria: 'arma',
          classe: null,
          regiao: 'Vice City',
          itens: ['Colete', 'Pistola'],
          detalhes: 'Entrar pelo portão dos fundos',
          pauta: null,
          status: 'a_confirmar',
          coletado: false,
          x: 0.42,
          y: 0.67,
          area: null,
          caracteristicas: [
            { titulo: 'Estilo', tipo: 'texto', texto: 'Militar' },
            {
              titulo: 'Destaques',
              tipo: 'etiquetas',
              etiquetas: [{ nome: 'Coletes', icone: 'cabide' }],
            },
          ],
          prints: ['u1/l1/a.webp', 'u1/l1/b.webp'],
        },
        {
          nome: 'Rádio pirata',
          categoria: 'segredo',
          classe: null,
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
          prints: [],
        },
        {
          nome: 'Garagem do Jason',
          categoria: 'veiculo',
          classe: 'coupe',
          regiao: null,
          itens: [],
          detalhes: null,
          pauta: null,
          status: 'confirmado',
          coletado: false,
          x: 0.3,
          y: 0.4,
          area: { tipo: 'circulo', raio: 0.01 },
          caracteristicas: [],
          prints: [],
        },
      ],
      sequencias: [],
    })
  })

  it('#95: as sequências levam os locais pela posição em `locais`; os de fora saem', () => {
    const exportacao = montarExportacao(LOCAIS, new Map(), new Date(), [
      { id: 's1', nome: 'Letal por Natureza', locais: ['l3', 'l1', 'sumido'] },
      { id: 's2', nome: 'Só de fora', locais: ['sumido'] },
    ])

    expect(exportacao.sequencias).toEqual([{ nome: 'Letal por Natureza', etapas: [2, 0] }])
  })

  it('o arquivo exportado importa de volta sem perder nada (ida e volta)', () => {
    const texto = JSON.stringify(
      montarExportacao(LOCAIS, new Map(), new Date(), [
        { id: 's1', nome: 'Letal por Natureza', locais: ['l3', 'l1'] },
      ]),
    )
    const leitura = lerImportacao(
      texto,
      new Set(['arma', 'segredo', 'veiculo', 'outro']),
      new Map([['coupe', 'veiculo']]),
    )

    expect(leitura).toMatchObject({ ok: true, formato: 'app', invalidos: 0 })
    if (!leitura.ok) throw new Error('não leu')
    expect(leitura.locais).toEqual(
      LOCAIS.map((local) => ({
        nome: local.nome,
        categoria_id: local.categoria_id,
        classe_id: local.classe_id,
        regiao: local.regiao,
        itens: local.itens,
        detalhes: local.detalhes,
        pauta: local.pauta,
        status: local.status,
        coletado: local.coletado,
        x: local.x,
        y: local.y,
        area: local.area,
        caracteristicas: local.caracteristicas,
      })),
    )
    expect(leitura.sequencias).toEqual([{ nome: 'Letal por Natureza', etapas: [2, 0] }])
  })
})

describe('nomeDoArquivo', () => {
  it('leva a data do dia', () => {
    expect(nomeDoArquivo(new Date(2026, 11, 2, 9, 0))).toBe('mapa-leonida-2026-12-02.json')
  })
})
