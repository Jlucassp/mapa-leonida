import { describe, expect, it } from 'vitest'
import {
  caracteristicasDoFormulario,
  camposDasCaracteristicas,
  lerCaracteristicas,
  opcoesDeIcone,
  textoDaCaracteristica,
  textosDasCaracteristicas,
  titulosUsados,
  type Caracteristica,
} from './caracteristicas'
import type { Classe } from './classes'

// TU-24 de docs/06-testes.md: as características dos locais (#97).

const CARACTERISTICAS: Caracteristica[] = [
  { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
  {
    titulo: 'Destaques',
    tipo: 'etiquetas',
    etiquetas: [
      { nome: 'Camisas', icone: 'cabide' },
      { nome: 'Bonés', icone: null },
    ],
  },
]

describe('lerCaracteristicas', () => {
  it('aceita o formato do banco, como está', () => {
    expect(lerCaracteristicas(CARACTERISTICAS)).toEqual(CARACTERISTICAS)
    expect(lerCaracteristicas([])).toEqual([])
  })

  it('o que não é lista vira nenhuma; a linha fora do formato sai, e as outras ficam', () => {
    expect(lerCaracteristicas(null)).toEqual([])
    expect(lerCaracteristicas({ titulo: 'Estilo' })).toEqual([])
    expect(
      lerCaracteristicas([
        'solta',
        null,
        { titulo: '   ', tipo: 'texto', texto: 'x' },
        { titulo: 't'.repeat(41), tipo: 'texto', texto: 'x' },
        { titulo: 'Sem texto', tipo: 'texto' },
        { titulo: 'Longo', tipo: 'texto', texto: 'x'.repeat(121) },
        { titulo: 'Tipo novo', tipo: 'lista', texto: 'x' },
        { titulo: 'Sem etiquetas', tipo: 'etiquetas', etiquetas: [] },
        { titulo: ' Estilo ', tipo: 'texto', texto: ' Militar ' },
      ]),
    ).toEqual([{ titulo: 'Estilo', tipo: 'texto', texto: 'Militar' }])
  })

  it('a etiqueta fora do formato sai; o ícone fora do formato vira "sem ícone"', () => {
    expect(
      lerCaracteristicas([
        {
          titulo: 'Destaques',
          tipo: 'etiquetas',
          etiquetas: [
            { nome: ' Camisas ', icone: 'cabide' },
            { nome: 'Bonés', icone: '<svg onload=x>' },
            { nome: 'Chapéus', icone: 'Cabide' },
            { nome: 'n'.repeat(41), icone: null },
            { nome: '' },
            'solta',
          ],
        },
      ]),
    ).toEqual([
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        etiquetas: [
          { nome: 'Camisas', icone: 'cabide' },
          { nome: 'Bonés', icone: null },
          { nome: 'Chapéus', icone: null },
        ],
      },
    ])
    const onze = Array.from({ length: 11 }, (_, indice) => ({ nome: `E${indice}`, icone: null }))
    expect(lerCaracteristicas([{ titulo: 'Muitas', tipo: 'etiquetas', etiquetas: onze }])).toEqual(
      [],
    )
  })

  it('passando de 10, ficam as 10 primeiras', () => {
    const doze = Array.from({ length: 12 }, (_, indice) => ({
      titulo: `T${indice}`,
      tipo: 'texto',
      texto: 'x',
    }))
    expect(lerCaracteristicas(doze).map((linha) => linha.titulo)).toEqual(
      doze.slice(0, 10).map((linha) => linha.titulo),
    )
  })
})

describe('textos das características', () => {
  it('numa linha só ("Estilo: Lembrancinhas", "Destaques: Camisas, Bonés")', () => {
    expect(CARACTERISTICAS.map(textoDaCaracteristica)).toEqual([
      'Estilo: Lembrancinhas',
      'Destaques: Camisas, Bonés',
    ])
  })

  it('para a busca: os títulos, os textos e os nomes das etiquetas', () => {
    expect(textosDasCaracteristicas(CARACTERISTICAS)).toEqual([
      'Estilo',
      'Lembrancinhas',
      'Destaques',
      'Camisas',
      'Bonés',
    ])
  })
})

describe('titulosUsados', () => {
  it('cada título uma vez (sem diferenciar maiúsculas; fica a primeira forma), em ordem', () => {
    expect(
      titulosUsados([
        { caracteristicas: CARACTERISTICAS },
        { caracteristicas: [{ titulo: 'estilo', tipo: 'texto', texto: 'Casual' }] },
        { caracteristicas: [{ titulo: 'Iscas', tipo: 'texto', texto: 'Minhoca' }] },
        { caracteristicas: 'fora do formato' },
        {},
      ]),
    ).toEqual(['Destaques', 'Estilo', 'Iscas'])
  })
})

describe('opcoesDeIcone', () => {
  const categorias = [
    { id: 'servico', nome: 'Estilo', cor: '#d6406f', icone: 'shopping-bag', ordem: 9 },
    { id: 'arma', nome: 'Armas', cor: '#e4572e', icone: 'pistola', ordem: 7 },
    { id: 'outro', nome: 'Outros', cor: '#6b7280', icone: 'circle', ordem: 11 },
  ]
  const classe = (
    id: string,
    categoria_id: string,
    nome: string,
    ordem: number,
    icone: string | null,
    pai_id: string | null = null,
  ): Classe => ({ id, categoria_id, grupo: null, nome, ordem, icone, pai_id })
  const classes = [
    classe('loja-de-armas-premium', 'arma', 'Premium', 2, 'loja-de-armas-p', 'lojas-de-armas'),
    classe('loja-de-armas-regular', 'arma', 'Regular', 1, 'loja-de-armas-r', 'lojas-de-armas'),
    classe('lojas-de-armas', 'arma', 'Lojas de armas', 5, 'loja-de-armas'),
    classe('variante', 'arma', 'Variantes', 4, null),
    classe('tatuagens', 'servico', 'Tatuagens', 6, 'tatuagem'),
    classe('casual-e-urbano', 'servico', 'Casual e urbano', 1, 'camiseta'),
    // O mesmo ícone em outra classe: fica o primeiro.
    classe('brechos', 'servico', 'Brechós', 3, 'camiseta'),
  ]

  it('cada ícone uma vez, na ordem da barra, com o nome de quem usa e a cor da categoria', () => {
    expect(opcoesDeIcone(categorias, classes)).toEqual([
      { icone: 'pistola', nome: 'Armas', cor: '#e4572e' },
      { icone: 'loja-de-armas', nome: 'Armas › Lojas de armas', cor: '#e4572e' },
      { icone: 'loja-de-armas-r', nome: 'Armas › Lojas de armas › Regular', cor: '#e4572e' },
      { icone: 'loja-de-armas-p', nome: 'Armas › Lojas de armas › Premium', cor: '#e4572e' },
      { icone: 'shopping-bag', nome: 'Estilo', cor: '#d6406f' },
      { icone: 'camiseta', nome: 'Estilo › Casual e urbano', cor: '#d6406f' },
      { icone: 'tatuagem', nome: 'Estilo › Tatuagens', cor: '#d6406f' },
      { icone: 'circle', nome: 'Outros', cor: '#6b7280' },
    ])
  })
})

describe('o formulário', () => {
  it('abre com as do local e volta igual (ida e volta)', () => {
    const campos = camposDasCaracteristicas(CARACTERISTICAS)

    expect(campos).toEqual([
      { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas', etiquetas: [] },
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        texto: '',
        etiquetas: [
          { nome: 'Camisas', icone: 'cabide' },
          { nome: 'Bonés', icone: '' },
        ],
      },
    ])
    expect(caracteristicasDoFormulario(campos)).toEqual(CARACTERISTICAS)
  })
})
