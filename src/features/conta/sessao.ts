import type { User } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'
import type { ClienteSupabase } from '../../lib/supabase'

export type ClienteAuth = ClienteSupabase['auth']

/** Resultado de uma ação: `null` se deu certo, ou a mensagem para mostrar. */
export type Resultado = string | null

export type Sessao = {
  /** `false` quando o app roda sem as chaves do Supabase: o mapa funciona, o login some. */
  disponivel: boolean
  /** Ainda conferindo se há uma sessão salva neste navegador. */
  carregando: boolean
  usuario: User | null
  /** Problema com o link que trouxe a pessoa de volta (expirado, outro navegador…). */
  erroDoLink: string | null
  enviarLink: (email: string) => Promise<Resultado>
  entrarComGithub: () => Promise<Resultado>
  sair: () => Promise<Resultado>
  esquecerErroDoLink: () => void
}

export const ContextoSessao = createContext<Sessao | null>(null)

export function useSessao(): Sessao {
  const sessao = useContext(ContextoSessao)
  if (!sessao) throw new Error('useSessao precisa estar dentro de <SessaoProvider>.')
  return sessao
}

/** Nome para mostrar na barra: o e-mail, ou o usuário do GitHub se o e-mail não veio. */
export function nomeDoUsuario(usuario: User): string {
  if (usuario.email) return usuario.email
  const doGithub: unknown = usuario.user_metadata['user_name']
  return typeof doGithub === 'string' ? doGithub : 'Sua conta'
}
