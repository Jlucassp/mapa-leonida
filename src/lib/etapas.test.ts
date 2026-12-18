import { describe, expect, it } from 'vitest'
import {
  acharSequencia,
  camposDasEtapas,
  etapasDoLocal,
  mesmaOrdem,
  montarSequencias,
  opcoesDePosicao,
  ordemNova,
  pedidosDasEtapas,
} from './etapas'

// TU-23 de docs/06-testes.md: as contas das etapas (#95, US-27).

const NOMES = new Map([
  ['casa', 'Casa do Jason'],
  ['biblioteca', 'Biblioteca'],
  ['farol', 'Farol'],
  ['posto', 'Posto da praia'],
])
const EXISTENTES = new Set(NOMES.keys())

const SEQUENCIAS = [
  { id: 's-letal', nome: 'Letal por Natureza' },
  { id: 's-farol', nome: 'Missão do farol' },
  { id: 's-vazia', nome: 'Vazia' },
]
const ETAPAS = [
  { sequencia_id: 's-letal', local_id: 'farol', ordem: 7 },
  { sequencia_id: 's-letal', local_id: 'casa', ordem: 0 },
  { sequencia_id: 's-letal', local_id: 'biblioteca', ordem: 3 },
  { sequencia_id: 's-farol', local_id: 'farol', ordem: 0 },
  { sequencia_id: 's-farol', local_id: 'sumido', ordem: 1 },
]

const MONTADAS = montarSequencias(SEQUENCIAS, ETAPAS, EXISTENTES)

describe('montarSequencias', () => {
  it('os locais na ordem (buracos não importam), só os que existem; sem nenhum, a sequência sai', () => {
    expect(MONTADAS).toEqual([
      { id: 's-letal', nome: 'Letal por Natureza', locais: ['casa', 'biblioteca', 'farol'] },
      { id: 's-farol', nome: 'Missão do farol', locais: ['farol'] },
    ])
  })

  it('em ordem de nome (pt-BR)', () => {
    const nomes = montarSequencias(
      [
        { id: 'b', nome: 'Óculos' },
        { id: 'a', nome: 'arma' },
        { id: 'c', nome: 'Zebra' },
      ],
      ['a', 'b', 'c'].map((id) => ({ sequencia_id: id, local_id: 'casa', ordem: 0 })),
      EXISTENTES,
    ).map((sequencia) => sequencia.nome)

    expect(nomes).toEqual(['arma', 'Óculos', 'Zebra'])
  })
})

describe('acharSequencia', () => {
  it('pelo nome, sem diferença de maiúsculas nem de espaços nas pontas', () => {
    expect(acharSequencia('  letal POR natureza ', MONTADAS)?.id).toBe('s-letal')
    expect(acharSequencia('Letal', MONTADAS)).toBeUndefined()
    expect(acharSequencia('   ', MONTADAS)).toBeUndefined()
  })
})

describe('etapasDoLocal', () => {
  it('uma faixa por sequência, com a posição, o total e os vizinhos', () => {
    expect(etapasDoLocal('farol', MONTADAS, NOMES)).toEqual([
      {
        sequenciaId: 's-letal',
        nome: 'Letal por Natureza',
        posicao: 3,
        total: 3,
        anterior: { id: 'biblioteca', nome: 'Biblioteca' },
        proxima: null,
      },
      {
        sequenciaId: 's-farol',
        nome: 'Missão do farol',
        posicao: 1,
        total: 1,
        anterior: null,
        proxima: null,
      },
    ])
    expect(etapasDoLocal('casa', MONTADAS, NOMES)[0]).toMatchObject({
      posicao: 1,
      anterior: null,
      proxima: { id: 'biblioteca', nome: 'Biblioteca' },
    })
    expect(etapasDoLocal('posto', MONTADAS, NOMES)).toEqual([])
  })
})

describe('camposDasEtapas e pedidosDasEtapas', () => {
  it('o formulário abre com as sequências do local; no fim é "" (e volta como null)', () => {
    const campos = camposDasEtapas('biblioteca', MONTADAS)

    expect(campos).toEqual([{ nome: 'Letal por Natureza', posicao: '2' }])
    expect(camposDasEtapas('farol', MONTADAS)).toEqual([
      { nome: 'Letal por Natureza', posicao: '' },
      { nome: 'Missão do farol', posicao: '' },
    ])
    expect(pedidosDasEtapas([...campos, { nome: ' Nova ', posicao: '' }])).toEqual([
      { nome: 'Letal por Natureza', posicao: 2 },
      { nome: 'Nova', posicao: null },
    ])
  })
})

describe('opcoesDePosicao', () => {
  it('antes de cada um dos outros, ou no fim (o próprio local não conta)', () => {
    expect(opcoesDePosicao('letal por natureza', 'biblioteca', MONTADAS, NOMES)).toEqual([
      { valor: '1', texto: 'Etapa 1, antes de “Casa do Jason”' },
      { valor: '2', texto: 'Etapa 2, antes de “Farol”' },
      { valor: '', texto: 'Etapa 3, no fim' },
    ])
  })

  it('sequência nova (ou sem nome ainda): só "Etapa 1"', () => {
    expect(opcoesDePosicao('Nova', null, MONTADAS, NOMES)).toEqual([
      { valor: '', texto: 'Etapa 1' },
    ])
    expect(opcoesDePosicao('', null, MONTADAS, NOMES)).toEqual([{ valor: '', texto: 'Etapa 1' }])
  })
})

describe('ordemNova e mesmaOrdem', () => {
  const LETAL = ['casa', 'biblioteca', 'farol']

  it('o local entra na posição pedida (de 1 em diante) e os outros ficam na ordem', () => {
    expect(ordemNova(LETAL, 'posto', 2)).toEqual(['casa', 'posto', 'biblioteca', 'farol'])
    expect(ordemNova(LETAL, 'posto', null)).toEqual([...LETAL, 'posto'])
    expect(ordemNova(LETAL, 'posto', 99)).toEqual([...LETAL, 'posto'])
    expect(ordemNova(LETAL, 'posto', 0)).toEqual(['posto', ...LETAL])
    expect(ordemNova([], 'posto', null)).toEqual(['posto'])
  })

  it('o local que já está muda de lugar', () => {
    expect(ordemNova(LETAL, 'farol', 1)).toEqual(['farol', 'casa', 'biblioteca'])
    expect(ordemNova(LETAL, 'casa', null)).toEqual(['biblioteca', 'farol', 'casa'])
    expect(mesmaOrdem(ordemNova(LETAL, 'biblioteca', 2), LETAL)).toBe(true)
    expect(mesmaOrdem(ordemNova(LETAL, 'farol', null), LETAL)).toBe(true)
    expect(mesmaOrdem(['a'], ['a', 'b'])).toBe(false)
  })
})
