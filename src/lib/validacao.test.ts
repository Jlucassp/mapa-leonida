import { describe, expect, it } from 'vitest'
import {
  CAMPOS_VAZIOS,
  esquemaFormularioLocal,
  itensDoTexto,
  paraNovoLocal,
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
