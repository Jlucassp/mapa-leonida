// Erros do login em português direto (docs/05-ux.md: "mensagens sem jargão técnico").

/** O que importa de um erro do Supabase Auth (AuthError e parentes). */
type ErroDoAuth = { name?: string; code?: string; details?: unknown }

function codigoDe(erro: ErroDoAuth): string | undefined {
  if (erro.code) return erro.code
  // Erros que voltam na URL (link expirado) trazem o código em `details`.
  const { details } = erro
  if (typeof details === 'object' && details !== null && 'code' in details) {
    return typeof details.code === 'string' ? details.code : undefined
  }
  return undefined
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/** Para o pedido do link mágico. */
export function mensagemDoEnvio(erro: ErroDoAuth): string {
  switch (codigoDe(erro)) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
    case 'signup_disabled':
    case 'otp_disabled':
      return 'Este e-mail não tem acesso a este mapa.'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Confira o e-mail digitado.'
    case 'email_provider_disabled':
      return 'O login por e-mail está desligado. Use o GitHub.'
    default:
      return 'Não deu para enviar o link agora. Tente de novo.'
  }
}

/**
 * O cliente do Supabase só devolve erro ao iniciar quando a URL trouxe um código ou um aviso
 * de erro (a volta do GitHub ou do link mágico). A exceção é `AuthUnknownError`, uma falha
 * inesperada que nada tem a ver com link: essa não deve abrir a janela falando de link.
 * A renovação da sessão salva nunca cai aqui: se for recusada, a pessoa só sai da conta.
 */
export function falhaDoLink(erro: ErroDoAuth): boolean {
  return erro.name !== 'AuthUnknownError'
}

/** Para quando a pessoa volta pelo link (mágico ou do GitHub) e algo deu errado. */
export function mensagemDoLink(erro: ErroDoAuth): string {
  const codigo = codigoDe(erro)
  if (
    codigo === 'pkce_code_verifier_not_found' ||
    erro.name === 'AuthPKCECodeVerifierMissingError'
  ) {
    return 'Abra o link no mesmo navegador em que você pediu, ou peça um novo aqui.'
  }
  if (codigo === 'otp_expired' || codigo === 'flow_state_expired') {
    return 'O link expirou ou já foi usado. Peça um novo aqui.'
  }
  if (codigo === 'signup_disabled') return 'Esta conta não tem acesso a este mapa.'
  return 'Não deu para entrar com esse link. Peça um novo aqui.'
}

export const MENSAGEM_ERRO_GITHUB = 'Não deu para abrir o login do GitHub agora. Tente de novo.'
export const MENSAGEM_ERRO_SAIR = 'Não deu para sair agora. Tente de novo.'
export const MENSAGEM_SEM_LOGIN = 'O login não está configurado neste endereço.'
