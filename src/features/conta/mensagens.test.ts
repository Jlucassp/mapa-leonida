import { describe, expect, it } from 'vitest'
import { emailValido, falhaDoLink, mensagemDoEnvio, mensagemDoLink } from './mensagens'

describe('emailValido', () => {
  it.each(['joao@exemplo.com', 'a.b+canal@sub.dominio.com.br'])('aceita %s', (email) => {
    expect(emailValido(email)).toBe(true)
  })

  it.each(['', 'joao', 'joao@', '@exemplo.com', 'joao@exemplo', 'jo ao@exemplo.com'])(
    'recusa "%s"',
    (email) => {
      expect(emailValido(email)).toBe(false)
    },
  )
})

describe('mensagemDoEnvio', () => {
  it.each([
    ['over_email_send_rate_limit', 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'],
    ['signup_disabled', 'Este e-mail não tem acesso a este mapa.'],
    ['otp_disabled', 'Este e-mail não tem acesso a este mapa.'],
    ['email_address_invalid', 'Confira o e-mail digitado.'],
    ['email_provider_disabled', 'O login por e-mail está desligado. Use o GitHub.'],
    ['qualquer_outro', 'Não deu para enviar o link agora. Tente de novo.'],
  ])('%s', (code, mensagem) => {
    expect(mensagemDoEnvio({ code })).toBe(mensagem)
  })
})

describe('falhaDoLink', () => {
  it.each([
    'AuthImplicitGrantRedirectError',
    'AuthPKCEGrantCodeExchangeError',
    'AuthPKCECodeVerifierMissingError',
    'AuthApiError',
  ])('%s veio da volta pelo link', (name) => {
    expect(falhaDoLink({ name })).toBe(true)
  })

  it('falha inesperada ao iniciar não é culpa de link', () => {
    expect(falhaDoLink({ name: 'AuthUnknownError' })).toBe(false)
  })
})

describe('mensagemDoLink', () => {
  it('link aberto em outro navegador', () => {
    expect(mensagemDoLink({ name: 'AuthPKCECodeVerifierMissingError' })).toMatch(/mesmo navegador/)
    expect(mensagemDoLink({ code: 'pkce_code_verifier_not_found' })).toMatch(/mesmo navegador/)
  })

  it('link expirado: o código vem em `details` quando volta pela URL', () => {
    expect(mensagemDoLink({ details: { error: 'access_denied', code: 'otp_expired' } })).toBe(
      'O link expirou ou já foi usado. Peça um novo aqui.',
    )
  })

  it('outros problemas viram uma mensagem geral', () => {
    expect(mensagemDoLink({ code: 'bad_oauth_state' })).toBe(
      'Não deu para entrar com esse link. Peça um novo aqui.',
    )
  })
})
