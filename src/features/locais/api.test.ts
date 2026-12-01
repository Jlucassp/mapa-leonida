import { describe, expect, it, vi } from 'vitest'
import type { ClienteSupabase } from '../../lib/supabase'
import { excluirLocal } from './api'

// RN-05: excluir um local apaga os arquivos dos prints antes (o banco não mexe no Storage).

type Resposta = { error: Error | null }

/** Cliente falso: só o que excluirLocal usa, anotando a ordem das chamadas. */
function clienteFalso({
  arquivos = ['a.webp', 'b.webp'],
  erroAoListar = null as Error | null,
  erroAoApagarArquivos = null as Error | null,
  erroAoExcluir = null as Error | null,
} = {}) {
  const chamadas: string[] = []
  const lista = [
    ...arquivos.map((nome) => ({ name: nome, id: `id-${nome}` })),
    { name: 'subpasta', id: null }, // pasta: não é arquivo
  ]
  const storage = {
    from: (bucket: string) => ({
      list: vi.fn((pasta: string) => {
        chamadas.push(`listar ${bucket}/${pasta}`)
        return Promise.resolve({ data: erroAoListar ? null : lista, error: erroAoListar })
      }),
      remove: vi.fn((caminhos: string[]) => {
        chamadas.push(`apagar ${caminhos.join(', ')}`)
        return Promise.resolve<Resposta>({ error: erroAoApagarArquivos })
      }),
    }),
  }
  const from = (tabela: string) => ({
    delete: () => ({
      eq: (coluna: string, valor: string) => {
        chamadas.push(`excluir ${tabela} ${coluna}=${valor}`)
        return Promise.resolve<Resposta>({ error: erroAoExcluir })
      },
    }),
  })
  return { cliente: { storage, from } as unknown as ClienteSupabase, chamadas }
}

const LOCAL = { id: 'l1', owner_id: 'u1' }

describe('excluirLocal', () => {
  it('apaga os arquivos da pasta do local e depois o local', async () => {
    const { cliente, chamadas } = clienteFalso()

    await excluirLocal(cliente, LOCAL)

    expect(chamadas).toEqual([
      'listar prints/u1/l1',
      'apagar u1/l1/a.webp, u1/l1/b.webp',
      'excluir locais id=l1',
    ])
  })

  it('sem prints, não chama o Storage para apagar', async () => {
    const { cliente, chamadas } = clienteFalso({ arquivos: [] })

    await excluirLocal(cliente, LOCAL)

    expect(chamadas).toEqual(['listar prints/u1/l1', 'excluir locais id=l1'])
  })

  it('se não apagar os arquivos, não exclui o local (tentar de novo termina o serviço)', async () => {
    const erro = new Error('sem internet')
    const { cliente, chamadas } = clienteFalso({ erroAoApagarArquivos: erro })

    await expect(excluirLocal(cliente, LOCAL)).rejects.toBe(erro)
    expect(chamadas).not.toContain('excluir locais id=l1')
  })

  it('se não listar os arquivos, não apaga nada', async () => {
    const erro = new Error('sem internet')
    const { cliente, chamadas } = clienteFalso({ erroAoListar: erro })

    await expect(excluirLocal(cliente, LOCAL)).rejects.toBe(erro)
    expect(chamadas).toEqual(['listar prints/u1/l1'])
  })

  it('erro ao excluir o local vai para quem chamou', async () => {
    const erro = new Error('recusado')
    const { cliente } = clienteFalso({ erroAoExcluir: erro })

    await expect(excluirLocal(cliente, LOCAL)).rejects.toBe(erro)
  })
})
