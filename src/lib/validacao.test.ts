import { describe, expect, it } from 'vitest'
import {
  CAMPOS_VAZIOS,
  camposDoLocal,
  esquemaFormularioLocal,
  itensDoTexto,
  paraNovoLocal,
  paraOBanco,
  pautaDoFormulario,
  type CamposDoFormulario,
} from './validacao'

// TU-06 de docs/06-testes.md (RN-03).

function validar(campos: Partial<CamposDoFormulario>) {
  return esquemaFormularioLocal.safeParse({ ...CAMPOS_VAZIOS, nome: 'Galpão do porto', ...campos })
}

function erroDe(campos: Partial<CamposDoFormulario>, campo: string) {
  const resultado = validar(campos)
  if (resultado.success) return null
  return resultado.error.issues.find((issue) => issue.path[0] === campo)?.message ?? null
}

describe('esquemaFormularioLocal', () => {
  it('um local só com nome é válido; tipo "outro" e "confirmado" por padrão', () => {
    const resultado = validar({})

    expect(resultado.success).toBe(true)
    expect(resultado.data).toMatchObject({
      nome: 'Galpão do porto',
      categoria_id: 'outro',
      status: 'confirmado',
      coletado: false,
      itens: [],
    })
  })

  it('TU-06: nome vazio (ou só espaços) é recusado', () => {
    expect(erroDe({ nome: '' }, 'nome')).toBe('Dê um nome ao local.')
    expect(erroDe({ nome: '   ' }, 'nome')).toBe('Dê um nome ao local.')
  })

  it('TU-06: nome com mais de 120 caracteres é recusado', () => {
    expect(erroDe({ nome: 'a'.repeat(120) }, 'nome')).toBeNull()
    expect(erroDe({ nome: 'a'.repeat(121) }, 'nome')).toBe('Use até 120 caracteres.')
  })

  it('TU-06: mais de 50 itens é recusado', () => {
    const itens = (n: number) => Array.from({ length: n }, (_, i) => `Item ${i + 1}`).join('\n')

    expect(erroDe({ itens: itens(50) }, 'itens')).toBeNull()
    expect(erroDe({ itens: itens(51) }, 'itens')).toBe('Use até 50 itens.')
  })

  it('item com mais de 120 caracteres é recusado', () => {
    expect(erroDe({ itens: `Colete\n${'x'.repeat(121)}` }, 'itens')).toBe(
      'Cada item pode ter até 120 caracteres.',
    )
  })

  it('região, como chegar e pauta respeitam os limites do banco', () => {
    expect(erroDe({ regiao: 'r'.repeat(81) }, 'regiao')).toBe('Use até 80 caracteres.')
    expect(erroDe({ detalhes: 'd'.repeat(4001) }, 'detalhes')).toBe('Use até 4000 caracteres.')
    expect(erroDe({ pauta: 'p'.repeat(2001) }, 'pauta')).toBe('Use até 2000 caracteres.')
  })

  it('arruma os textos: tira espaços e transforma os itens em lista', () => {
    const resultado = validar({
      nome: '  Galpão do porto  ',
      regiao: ' Vice City ',
      itens: ' Colete \n\n  Pistola\n',
    })

    expect(resultado.data).toMatchObject({
      nome: 'Galpão do porto',
      regiao: 'Vice City',
      itens: ['Colete', 'Pistola'],
    })
  })
})

describe('itensDoTexto', () => {
  it('um item por linha, sem linhas vazias', () => {
    expect(itensDoTexto('Rifle\r\n\n  Colete  \n')).toEqual(['Rifle', 'Colete'])
  })
})

describe('paraNovoLocal', () => {
  it('textos vazios viram null e a posição vai junto', () => {
    const dados = esquemaFormularioLocal.parse({ ...CAMPOS_VAZIOS, nome: 'Galpão' })

    expect(paraNovoLocal(dados, { x: 0.42, y: 0.67 })).toEqual({
      nome: 'Galpão',
      categoria_id: 'outro',
      classe_id: null,
      regiao: null,
      itens: [],
      detalhes: null,
      caracteristicas: [],
      status: 'confirmado',
      x: 0.42,
      y: 0.67,
    })
  })

  it('#80: a pauta e o "Já peguei" não vão para locais (cada um tem a tabela dele)', () => {
    const dados = esquemaFormularioLocal.parse({
      ...CAMPOS_VAZIOS,
      nome: 'Galpão',
      pauta: 'Vídeo do galpão',
      coletado: true,
    })

    expect(paraNovoLocal(dados, null)).not.toHaveProperty('pauta')
    expect(paraNovoLocal(dados, null)).not.toHaveProperty('coletado')
    expect(paraOBanco(dados)).not.toHaveProperty('pauta')
    expect(pautaDoFormulario(dados)).toBe('Vídeo do galpão')
    expect(pautaDoFormulario({ ...dados, pauta: '' })).toBeNull()
  })
})

describe('etapas no formulário (#95)', () => {
  it('nome da sequência sem espaços nas pontas; sem o campo, fica undefined', () => {
    expect(
      validar({ etapas: [{ nome: '  Letal por Natureza ', posicao: '2' }] }).data,
    ).toMatchObject({ etapas: [{ nome: 'Letal por Natureza', posicao: '2' }] })
    expect(validar({ etapas: undefined }).data?.etapas).toBeUndefined()
  })

  it('sem nome, com nome comprido demais ou a mesma sequência duas vezes: erro na linha', () => {
    const erros = (etapas: { nome: string; posicao: string }[]) => {
      const resultado = validar({ etapas })
      return resultado.success
        ? []
        : resultado.error.issues.map((issue) => [issue.path.join('.'), issue.message])
    }

    expect(erros([{ nome: ' ', posicao: '' }])).toEqual([
      ['etapas.0.nome', 'Dê o nome da sequência.'],
    ])
    expect(erros([{ nome: 'a'.repeat(121), posicao: '' }])).toEqual([
      ['etapas.0.nome', 'Use até 120 caracteres.'],
    ])
    expect(
      erros([
        { nome: 'Letal por Natureza', posicao: '' },
        { nome: 'Farol', posicao: '' },
        { nome: ' letal POR natureza', posicao: '1' },
      ]),
    ).toEqual([['etapas.2.nome', 'O local já está nesta sequência.']])
    expect(
      erros(Array.from({ length: 11 }, (_, indice) => ({ nome: `S${indice}`, posicao: '' }))),
    ).toEqual([['etapas', 'Um local entra em até 10 sequências.']])
  })
})

describe('paraNovoLocal sem ponto (US-08)', () => {
  it('"Cadastrar sem posição": x e y vão como null (RN-02)', () => {
    const dados = esquemaFormularioLocal.parse({ ...CAMPOS_VAZIOS, nome: 'Rádio pirata' })

    expect(paraNovoLocal(dados, null)).toMatchObject({ nome: 'Rádio pirata', x: null, y: null })
  })
})

describe('camposDoLocal (editar, US-06)', () => {
  // O que está em locais; a pauta e o "Já peguei" vêm das tabelas deles (#80).
  const noBanco = {
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    classe_id: null,
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola'],
    detalhes: 'Pelo portão dos fundos',
    caracteristicas: [
      { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        etiquetas: [
          { nome: 'Camisas', icone: 'cabide' },
          { nome: 'Bonés', icone: null },
        ],
      },
    ],
    status: 'a_confirmar',
  }
  const salvo = { ...noBanco, pauta: null, coletado: true }

  it('o formulário abre com o que está salvo; o que é null vira campo vazio', () => {
    expect(camposDoLocal(salvo)).toEqual({
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      classe_id: '',
      subclasse_id: '',
      regiao: 'Vice City',
      itens: 'Colete\nPistola',
      detalhes: 'Pelo portão dos fundos',
      caracteristicas: [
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
      ],
      pauta: '',
      status: 'a_confirmar',
      coletado: true,
      etapas: [],
    })
    expect(camposDoLocal(salvo, new Map(), [{ nome: 'Letal', posicao: '' }]).etapas).toEqual([
      { nome: 'Letal', posicao: '' },
    ])
    expect(camposDoLocal({ ...salvo, regiao: null, detalhes: null })).toMatchObject({
      regiao: '',
      detalhes: '',
    })
    // Sem características (ou fora do formato, #97): nenhuma linha.
    expect(camposDoLocal({ ...salvo, caracteristicas: 'x' }).caracteristicas).toEqual([])
    expect(camposDoLocal({ ...salvo, caracteristicas: undefined }).caracteristicas).toEqual([])
  })

  it('salvar sem mexer devolve o mesmo local (nada se perde na ida e volta)', () => {
    const dados = esquemaFormularioLocal.parse(camposDoLocal(salvo))

    expect(paraOBanco(dados)).toEqual(noBanco)
    expect(pautaDoFormulario(dados)).toBeNull()
    expect(dados.coletado).toBe(true)
  })

  it('US-18: a classe vai e volta; sem classe é null no banco e vazio no formulário', () => {
    const coupe = { ...salvo, categoria_id: 'veiculo', classe_id: 'coupe' }

    expect(camposDoLocal(coupe).classe_id).toBe('coupe')
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(coupe)))).toEqual({
      ...noBanco,
      categoria_id: 'veiculo',
      classe_id: 'coupe',
    })
    expect(
      paraOBanco(esquemaFormularioLocal.parse({ ...camposDoLocal(coupe), classe_id: '' })),
    ).toMatchObject({ classe_id: null })
  })

  it('#79: a subclasse abre com a mãe no campo Classe e ela no Subclasse, e volta como está', () => {
    const maes = new Map([
      ['carros', { pai_id: null }],
      ['coupe', { pai_id: 'carros' }],
    ])
    const coupe = { ...salvo, categoria_id: 'veiculo', classe_id: 'coupe' }
    const carros = { ...salvo, categoria_id: 'veiculo', classe_id: 'carros' }

    expect(camposDoLocal(coupe, maes)).toMatchObject({ classe_id: 'carros', subclasse_id: 'coupe' })
    expect(camposDoLocal(carros, maes)).toMatchObject({ classe_id: 'carros', subclasse_id: '' })
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(coupe, maes)))).toMatchObject({
      ...noBanco,
      categoria_id: 'veiculo',
      classe_id: 'coupe',
    })
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(carros, maes)))).toMatchObject({
      ...noBanco,
      categoria_id: 'veiculo',
      classe_id: 'carros',
    })
    // Sem subclasse escolhida, o local fica na classe.
    expect(
      paraOBanco(esquemaFormularioLocal.parse({ ...camposDoLocal(coupe, maes), subclasse_id: '' })),
    ).toMatchObject({ classe_id: 'carros' })
  })

  it('situação desconhecida no banco abre como "Confirmado"', () => {
    expect(camposDoLocal({ ...salvo, status: 'outra' }).status).toBe('confirmado')
  })
})

describe('características no formulário (#97)', () => {
  type Linha = NonNullable<CamposDoFormulario['caracteristicas']>[number]
  const linha = (campos: Partial<Linha>): Linha => ({
    titulo: 'Estilo',
    tipo: 'texto',
    texto: 'Lembrancinhas',
    etiquetas: [],
    ...campos,
  })
  function erros(caracteristicas: Linha[]) {
    const resultado = validar({ caracteristicas })
    return resultado.success
      ? []
      : resultado.error.issues.map((issue) => [issue.path.join('.'), issue.message])
  }

  it('vai só o valor do tipo escolhido, aparado; o ícone vazio vira null', () => {
    const dados = esquemaFormularioLocal.parse({
      ...CAMPOS_VAZIOS,
      nome: 'Loja da praia',
      caracteristicas: [
        // O texto ficou guardado de quando era "Texto": não vai.
        linha({
          titulo: ' Destaques ',
          tipo: 'etiquetas',
          texto: 'esquecido',
          etiquetas: [
            { nome: ' Camisas ', icone: 'cabide' },
            { nome: 'Bonés', icone: '' },
          ],
        }),
        linha({ etiquetas: [{ nome: 'esquecida', icone: '' }] }),
      ],
    })

    expect(paraOBanco(dados).caracteristicas).toEqual([
      {
        titulo: 'Destaques',
        tipo: 'etiquetas',
        etiquetas: [
          { nome: 'Camisas', icone: 'cabide' },
          { nome: 'Bonés', icone: null },
        ],
      },
      { titulo: 'Estilo', tipo: 'texto', texto: 'Lembrancinhas' },
    ])
  })

  it('o título, o texto e cada etiqueta: obrigatórios e com limite, na linha certa', () => {
    expect(erros([linha({ titulo: '   ' })])).toEqual([
      ['caracteristicas.0.titulo', 'Dê um título.'],
    ])
    expect(erros([linha({ titulo: 't'.repeat(41) })])).toEqual([
      ['caracteristicas.0.titulo', 'Use até 40 caracteres.'],
    ])
    expect(erros([linha({ titulo: 't'.repeat(40), texto: 'x'.repeat(120) })])).toEqual([])
    expect(erros([linha({}), linha({ texto: ' ' })])).toEqual([
      ['caracteristicas.1.texto', 'Escreva o texto.'],
    ])
    expect(erros([linha({ texto: 'x'.repeat(121) })])).toEqual([
      ['caracteristicas.0.texto', 'Use até 120 caracteres.'],
    ])
    expect(erros([linha({ tipo: 'etiquetas' })])).toEqual([
      ['caracteristicas.0.etiquetas', 'Ponha pelo menos uma etiqueta.'],
    ])
    expect(
      erros([
        linha({
          tipo: 'etiquetas',
          etiquetas: [
            { nome: 'Camisas', icone: '' },
            { nome: '', icone: 'cabide' },
            { nome: 'n'.repeat(41), icone: '' },
          ],
        }),
      ]),
    ).toEqual([
      ['caracteristicas.0.etiquetas.1.nome', 'Dê o nome da etiqueta.'],
      ['caracteristicas.0.etiquetas.2.nome', 'Use até 40 caracteres.'],
    ])
    expect(
      erros([
        linha({
          tipo: 'etiquetas',
          etiquetas: Array.from({ length: 11 }, (_, indice) => ({ nome: `E${indice}`, icone: '' })),
        }),
      ]),
    ).toEqual([['caracteristicas.0.etiquetas', 'Use até 10 etiquetas.']])
  })

  it('até 10 características', () => {
    expect(erros(Array.from({ length: 10 }, () => linha({})))).toEqual([])
    expect(erros(Array.from({ length: 11 }, () => linha({})))).toEqual([
      ['caracteristicas', 'Use até 10 características.'],
    ])
  })
})
