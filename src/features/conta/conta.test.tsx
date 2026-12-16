import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BotaoConta } from './BotaoConta'
import { SessaoProvider } from './SessaoProvider'
import type { ClienteAuth } from './sessao'

// TC-07 de docs/06-testes.md (US-02). O cliente do Supabase é trocado por um falso: aqui se
// testa a tela; as regras de quem vê o quê estão nos testes do banco (TB-01 a TB-06).

type Ouvinte = (evento: AuthChangeEvent, sessao: Session | null) => void

function usuario(campos: Partial<User> = {}): User {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-01T00:00:00Z',
    email: 'joao@exemplo.com',
    ...campos,
  }
}

function sessaoDe(dono: User): Session {
  return {
    access_token: 'token',
    refresh_token: 'renovar',
    expires_in: 3600,
    token_type: 'bearer',
    user: dono,
  }
}

function authFalso({
  sessaoInicial = null,
  erroAoIniciar = null,
}: { sessaoInicial?: Session | null; erroAoIniciar?: object | null } = {}) {
  let ouvinte: Ouvinte | null = null
  const falso = {
    onAuthStateChange: vi.fn((callback: Ouvinte) => {
      ouvinte = callback
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    initialize: vi.fn(() => {
      ouvinte?.('INITIAL_SESSION', sessaoInicial)
      return Promise.resolve({ error: erroAoIniciar })
    }),
    signInWithOtp: vi.fn(() => Promise.resolve({ data: {}, error: null as object | null })),
    signInWithOAuth: vi.fn(() => Promise.resolve({ data: {}, error: null as object | null })),
    signOut: vi.fn(() => {
      ouvinte?.('SIGNED_OUT', null)
      return Promise.resolve({ error: null as object | null })
    }),
  }
  return { falso, auth: falso as unknown as ClienteAuth }
}

function renderizar(auth: ClienteAuth | null) {
  return render(
    <SessaoProvider auth={auth}>
      <BotaoConta />
    </SessaoProvider>,
  )
}

async function abrirJanela() {
  await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
  return screen.getByRole('dialog', { name: 'Entrar' })
}

describe('BotaoConta e JanelaEntrar', () => {
  it('sem o Supabase configurado, não mostra nada (o mapa segue sem login)', () => {
    const { container } = renderizar(null)

    expect(container).toBeEmptyDOMElement()
  })

  it('TC-07: sem login, mostra "Entrar"; a janela convida a entrar', async () => {
    const { auth } = authFalso()
    renderizar(auth)

    const janela = await abrirJanela()
    expect(janela).toHaveAttribute('open')
    expect(
      within(janela).getByText('Entre para marcar o que já pegou e sugerir locais.'),
    ).toBeVisible()
    expect(within(janela).getByRole('button', { name: 'Entrar com GitHub' })).toBeVisible()
    expect(within(janela).getByLabelText('E-mail')).toBeVisible()
  })

  it('TC-07: e-mail vazio ou errado não envia e mostra o erro no campo', async () => {
    const { falso, auth } = authFalso()
    renderizar(auth)
    const janela = await abrirJanela()
    const campo = within(janela).getByLabelText('E-mail')
    const enviar = within(janela).getByRole('button', { name: 'Enviar link de acesso' })

    await userEvent.click(enviar)
    expect(campo).toHaveAttribute('aria-invalid', 'true')
    expect(campo).toHaveAccessibleDescription('Digite seu e-mail.')

    await userEvent.type(campo, 'joao@exemplo')
    await userEvent.click(enviar)
    expect(campo).toHaveAccessibleDescription('Confira o e-mail digitado.')
    expect(falso.signInWithOtp).not.toHaveBeenCalled()
  })

  it('TC-07: com e-mail certo, pede o link mágico e explica o próximo passo', async () => {
    const { falso, auth } = authFalso()
    renderizar(auth)
    const janela = await abrirJanela()

    await userEvent.type(within(janela).getByLabelText('E-mail'), '  joao@exemplo.com ')
    await userEvent.click(within(janela).getByRole('button', { name: 'Enviar link de acesso' }))

    expect(falso.signInWithOtp).toHaveBeenCalledWith({
      email: 'joao@exemplo.com',
      options: { emailRedirectTo: `${window.location.origin}/` },
    })
    const aviso = await within(janela).findByRole('status')
    expect(aviso).toHaveTextContent(
      'Enviamos um link para joao@exemplo.com. Abra o e-mail e toque no link neste mesmo navegador.',
    )

    await userEvent.click(within(janela).getByRole('button', { name: 'Usar outro e-mail' }))
    expect(within(janela).getByLabelText('E-mail')).toHaveValue('joao@exemplo.com')
  })

  it('se o envio falhar, explica em português', async () => {
    const { falso, auth } = authFalso()
    falso.signInWithOtp.mockResolvedValueOnce({
      data: {},
      error: { code: 'over_email_send_rate_limit' },
    })
    renderizar(auth)
    const janela = await abrirJanela()

    await userEvent.type(within(janela).getByLabelText('E-mail'), 'joao@exemplo.com')
    await userEvent.click(within(janela).getByRole('button', { name: 'Enviar link de acesso' }))

    expect(await within(janela).findByRole('alert')).toHaveTextContent(
      'Muitos pedidos seguidos. Espere um minuto e tente de novo.',
    )
  })

  it('TC-07: "Entrar com GitHub" vai para o GitHub e volta para o app', async () => {
    const { falso, auth } = authFalso()
    renderizar(auth)
    const janela = await abrirJanela()

    await userEvent.click(within(janela).getByRole('button', { name: 'Entrar com GitHub' }))

    expect(falso.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/` },
    })
  })

  it('o botão Fechar fecha a janela', async () => {
    const { auth } = authFalso()
    renderizar(auth)
    const janela = await abrirJanela()

    await userEvent.click(within(janela).getByRole('button', { name: 'Fechar' }))

    expect(janela).not.toHaveAttribute('open')
  })

  it('TC-07: logado, só "Sair" (sem o e-mail: a tela vai para a live); ao sair, volta o "Entrar"', async () => {
    const { falso, auth } = authFalso({ sessaoInicial: sessaoDe(usuario()) })
    const { container } = renderizar(auth)

    expect(await screen.findByRole('button', { name: 'Sair' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument()
    expect(container).not.toHaveTextContent('joao@exemplo.com')
    expect(container.querySelector('[title]')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect(falso.signOut).toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeVisible()
    expect(screen.queryByText('joao@exemplo.com')).not.toBeInTheDocument()
  })

  it('conta do GitHub: o usuário do GitHub também não aparece', async () => {
    const dono = usuario({ email: undefined, user_metadata: { user_name: 'Jlucassp' } })
    const { auth } = authFalso({ sessaoInicial: sessaoDe(dono) })
    const { container } = renderizar(auth)

    expect(await screen.findByRole('button', { name: 'Sair' })).toBeVisible()
    expect(container).not.toHaveTextContent('Jlucassp')
  })

  it('se não der para sair, avisa e continua logado', async () => {
    const { falso, auth } = authFalso({ sessaoInicial: sessaoDe(usuario()) })
    falso.signOut.mockResolvedValueOnce({ error: { code: 'unexpected_failure' } })
    renderizar(auth)

    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não deu para sair agora. Tente de novo.',
    )
    expect(screen.getByRole('button', { name: 'Sair' })).toBeVisible()
  })

  it('US-03: falha inesperada ao abrir o app não abre a janela falando de link', async () => {
    const { auth } = authFalso({ erroAoIniciar: { name: 'AuthUnknownError' } })
    renderizar(auth)

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { hidden: true })).not.toHaveAttribute('open')
  })

  it('link que falhou abre a janela sozinha, com o aviso', async () => {
    const { auth } = authFalso({
      erroAoIniciar: { details: { error: 'access_denied', code: 'otp_expired' } },
    })
    renderizar(auth)

    const janela = await screen.findByRole('dialog', { name: 'Entrar' })
    await waitFor(() => expect(janela).toHaveAttribute('open'))
    expect(within(janela).getByRole('alert')).toHaveTextContent(
      'O link expirou ou já foi usado. Peça um novo aqui.',
    )

    await userEvent.click(within(janela).getByRole('button', { name: 'Fechar' }))
    expect(janela).not.toHaveAttribute('open')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeVisible()
  })
})
