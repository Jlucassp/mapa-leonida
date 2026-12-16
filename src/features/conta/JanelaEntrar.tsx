import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { emailValido } from './mensagens'
import { useSessao } from './sessao'
import estilosJanela from '../../styles/janela.module.css'
import estilos from './conta.module.css'

type Props = {
  aberta: boolean
  aoFechar: () => void
}

type Envio =
  | { estado: 'parado' }
  | { estado: 'enviando' }
  | { estado: 'enviado'; para: string }
  | { estado: 'erro'; mensagem: string }

/** Janela "Entrar": GitHub ou link mágico por e-mail (US-02, RF-40). */
export function JanelaEntrar({ aberta, aoFechar }: Props) {
  const { enviarLink, entrarComGithub, erroDoLink } = useSessao()
  const janela = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState('')
  const [erroDoCampo, setErroDoCampo] = useState<string | null>(null)
  const [envio, setEnvio] = useState<Envio>({ estado: 'parado' })
  const [erroGithub, setErroGithub] = useState<string | null>(null)
  const ids = { titulo: useId(), email: useId(), erroDoCampo: useId() }

  // <dialog> nativo: prende o foco dentro dele e fecha com Esc.
  useEffect(() => {
    const elemento = janela.current
    if (!elemento) return
    if (aberta && !elemento.open) elemento.showModal()
    if (!aberta && elemento.open) elemento.close()
  }, [aberta])

  function fechar() {
    setEnvio({ estado: 'parado' })
    setErroDoCampo(null)
    setErroGithub(null)
    aoFechar()
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const digitado = email.trim()
    if (!digitado) return setErroDoCampo('Digite seu e-mail.')
    if (!emailValido(digitado)) return setErroDoCampo('Confira o e-mail digitado.')
    setErroDoCampo(null)
    setEnvio({ estado: 'enviando' })
    const erro = await enviarLink(digitado)
    setEnvio(erro ? { estado: 'erro', mensagem: erro } : { estado: 'enviado', para: digitado })
  }

  async function github() {
    setErroGithub(null)
    // Se der certo, o navegador sai para o GitHub e volta logado.
    setErroGithub(await entrarComGithub())
  }

  return (
    <dialog
      ref={janela}
      className={estilosJanela.janela}
      aria-labelledby={ids.titulo}
      onClose={fechar}
    >
      <div className={estilosJanela.conteudo}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={ids.titulo}>Entrar</h2>
          <button
            type="button"
            className={estilosJanela.fechar}
            aria-label="Fechar"
            onClick={fechar}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <p className={estilos.texto}>Entre para marcar o que já pegou e sugerir locais.</p>

        {erroDoLink && (
          <p className={estilosJanela.alerta} role="alert">
            {erroDoLink}
          </p>
        )}

        {envio.estado === 'enviado' ? (
          <div className={estilos.enviado} role="status">
            <p>
              Enviamos um link para <strong>{envio.para}</strong>. Abra o e-mail e toque no link{' '}
              <strong>neste mesmo navegador</strong>.
            </p>
            <button
              type="button"
              className={estilosJanela.secundario}
              onClick={() => setEnvio({ estado: 'parado' })}
            >
              Usar outro e-mail
            </button>
          </div>
        ) : (
          <>
            <button type="button" className={estilos.github} onClick={() => void github()}>
              Entrar com GitHub
            </button>
            {erroGithub && (
              <p className={estilosJanela.alerta} role="alert">
                {erroGithub}
              </p>
            )}

            <p className={estilos.ou}>ou receba um link de acesso por e-mail</p>

            <form
              className={estilosJanela.formulario}
              noValidate
              onSubmit={(evento) => void enviar(evento)}
            >
              <label htmlFor={ids.email}>E-mail</label>
              <input
                id={ids.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(evento) => setEmail(evento.target.value)}
                aria-invalid={erroDoCampo !== null}
                aria-describedby={erroDoCampo ? ids.erroDoCampo : undefined}
              />
              {erroDoCampo && (
                <p id={ids.erroDoCampo} className={estilosJanela.erroDoCampo}>
                  {erroDoCampo}
                </p>
              )}
              <button
                type="submit"
                className={estilosJanela.primario}
                disabled={envio.estado === 'enviando'}
              >
                {envio.estado === 'enviando' ? 'Enviando…' : 'Enviar link de acesso'}
              </button>
              {envio.estado === 'erro' && (
                <p className={estilosJanela.alerta} role="alert">
                  {envio.mensagem}
                </p>
              )}
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}
