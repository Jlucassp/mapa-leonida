import { describe, expect, it } from 'vitest'
import { criarCliente } from './supabase'

describe('criarCliente', () => {
  it('sem URL ou sem chave, não cria cliente (o app roda sem login)', () => {
    expect(criarCliente(undefined, 'chave')).toBeNull()
    expect(criarCliente('https://exemplo.supabase.co', undefined)).toBeNull()
    expect(criarCliente('', '')).toBeNull()
  })

  it('com as duas, cria o cliente com o login pronto', () => {
    const cliente = criarCliente('https://exemplo.supabase.co', 'chave-publica')

    expect(cliente).not.toBeNull()
    expect(typeof cliente?.auth.signInWithOtp).toBe('function')
  })
})
