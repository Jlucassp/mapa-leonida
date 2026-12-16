import { describe, expect, it } from 'vitest'
import {
  CAMPOS_VAZIOS,
  camposDoLocal,
  esquemaFormularioLocal,
  itensDoTexto,
  paraNovoLocal,
  paraOBanco,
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
      pauta: null,
      status: 'confirmado',
      coletado: false,
      x: 0.42,
      y: 0.67,
    })
  })
})

describe('paraNovoLocal sem ponto (US-08)', () => {
  it('"Cadastrar sem posição": x e y vão como null (RN-02)', () => {
    const dados = esquemaFormularioLocal.parse({ ...CAMPOS_VAZIOS, nome: 'Rádio pirata' })

    expect(paraNovoLocal(dados, null)).toMatchObject({ nome: 'Rádio pirata', x: null, y: null })
  })
})

describe('camposDoLocal (editar, US-06)', () => {
  const salvo = {
    nome: 'Galpão do porto',
    categoria_id: 'arma',
    classe_id: null,
    regiao: 'Vice City',
    itens: ['Colete', 'Pistola'],
    detalhes: 'Pelo portão dos fundos',
    pauta: null,
    status: 'a_confirmar',
    coletado: true,
  }

  it('o formulário abre com o que está salvo; o que é null vira campo vazio', () => {
    expect(camposDoLocal(salvo)).toEqual({
      nome: 'Galpão do porto',
      categoria_id: 'arma',
      classe_id: '',
      subclasse_id: '',
      regiao: 'Vice City',
      itens: 'Colete\nPistola',
      detalhes: 'Pelo portão dos fundos',
      pauta: '',
      status: 'a_confirmar',
      coletado: true,
    })
    expect(camposDoLocal({ ...salvo, regiao: null, detalhes: null })).toMatchObject({
      regiao: '',
      detalhes: '',
    })
  })

  it('salvar sem mexer devolve o mesmo local (nada se perde na ida e volta)', () => {
    const dados = esquemaFormularioLocal.parse(camposDoLocal(salvo))

    expect(paraOBanco(dados)).toEqual(salvo)
  })

  it('US-18: a classe vai e volta; sem classe é null no banco e vazio no formulário', () => {
    const coupe = { ...salvo, categoria_id: 'veiculo', classe_id: 'coupe' }

    expect(camposDoLocal(coupe).classe_id).toBe('coupe')
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(coupe)))).toEqual(coupe)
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
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(coupe, maes)))).toEqual(coupe)
    expect(paraOBanco(esquemaFormularioLocal.parse(camposDoLocal(carros, maes)))).toEqual(carros)
    // Sem subclasse escolhida, o local fica na classe.
    expect(
      paraOBanco(esquemaFormularioLocal.parse({ ...camposDoLocal(coupe, maes), subclasse_id: '' })),
    ).toMatchObject({ classe_id: 'carros' })
  })

  it('situação desconhecida no banco abre como "Confirmado"', () => {
    expect(camposDoLocal({ ...salvo, status: 'outra' }).status).toBe('confirmado')
  })
})
