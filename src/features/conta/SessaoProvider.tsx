import type { User } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  MENSAGEM_ERRO_GITHUB,
  MENSAGEM_ERRO_SAIR,
  MENSAGEM_SEM_LOGIN,
  falhaDoLink,
  mensagemDoEnvio,
  mensagemDoLink,
} from './mensagens'
import { ContextoSessao, type ClienteAuth, type Sessao } from './sessao'

type Props = {
  /** `null` quando o Supabase não está configurado (sem as variáveis de ambiente). */
  auth: ClienteAuth | null
  children: ReactNode
}

/** Para onde o link mágico e o GitHub mandam a pessoa de volta: a página inicial do app. */
function enderecoDeVolta(): string {
  return `${window.location.origin}/`
}

/** Tira da URL os avisos de erro que o Supabase manda na volta (o cliente já leu). */
function limparErroDaUrl() {
  const url = new URL(window.location.href)
  const chaves = ['error', 'error_code', 'error_description']
  const busca = chaves.some((chave) => url.searchParams.has(chave))
  const ancora = chaves.some((chave) => url.hash.includes(`${chave}=`))
  if (!busca && !ancora) return
  chaves.forEach((chave) => url.searchParams.delete(chave))
  if (ancora) url.hash = ''
  window.history.replaceState(window.history.state, '', url.toString())
}

/**
 * Acompanha o login (US-02). A sessão fica salva no navegador pelo próprio cliente do
 * Supabase, então reabrir o app continua logado (US-03).
 */
export function SessaoProvider({ auth, children }: Props) {
  const [usuario, setUsuario] = useState<User | null>(null)
  const [carregando, setCarregando] = useState(auth !== null)
  const [erroDoLink, setErroDoLink] = useState<string | null>(null)

  useEffect(() => {
    if (!auth) return
    let ativo = true

    const { data } = auth.onAuthStateChange((_evento, sessao) => {
      if (!ativo) return
      setUsuario(sessao?.user ?? null)
      setCarregando(false)
    })

    // Lê a sessão salva e, se a pessoa voltou de um link, troca o código pela sessão.
    void auth.initialize().then(({ error }) => {
      if (!ativo) return
      if (error && falhaDoLink(error)) setErroDoLink(mensagemDoLink(error))
      limparErroDaUrl()
      setCarregando(false)
    })

    return () => {
      ativo = false
      data.subscription.unsubscribe()
    }
  }, [auth])

  const valor = useMemo<Sessao>(
    () => ({
      disponivel: auth !== null,
      carregando,
      usuario,
      erroDoLink,
      enviarLink: async (email) => {
        if (!auth) return MENSAGEM_SEM_LOGIN
        const { error } = await auth.signInWithOtp({
          email,
          options: { emailRedirectTo: enderecoDeVolta() },
        })
        return error ? mensagemDoEnvio(error) : null
      },
      entrarComGithub: async () => {
        if (!auth) return MENSAGEM_SEM_LOGIN
        const { error } = await auth.signInWithOAuth({
          provider: 'github',
          options: { redirectTo: enderecoDeVolta() },
        })
        return error ? MENSAGEM_ERRO_GITHUB : null
      },
      sair: async () => {
        if (!auth) return null
        const { error } = await auth.signOut()
        return error ? MENSAGEM_ERRO_SAIR : null
      },
      esquecerErroDoLink: () => setErroDoLink(null),
    }),
    [auth, carregando, usuario, erroDoLink],
  )

  return <ContextoSessao value={valor}>{children}</ContextoSessao>
}
