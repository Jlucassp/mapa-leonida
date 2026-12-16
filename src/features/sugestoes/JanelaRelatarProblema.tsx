import { useId, useLayoutEffect, useRef, useState } from 'react'
import estilosJanela from '../../styles/janela.module.css'

/** O banco aceita até 500 caracteres no relato (supabase/migrations, sugestoes.texto). */
export const LIMITE_DO_RELATO = 500

type Props = {
  nomeDoLocal: string
  /** Manda o relato; devolve `null` se foi, ou a mensagem para mostrar. */
  aoEnviar: (texto: string) => Promise<string | null>
  aoCancelar: () => void
}

/**
 * "Relatar problema" (US-22): um texto curto sobre um local (pino no lugar errado, item que
 * não existe…). O admin vê na lista de sugestões e marca como resolvido.
 */
export function JanelaRelatarProblema({ nomeDoLocal, aoEnviar, aoCancelar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // Como as outras janelas: abre ao montar, com o foco no texto; ao sair, o foco volta.
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    campo.current?.focus()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  async function enviar() {
    if (enviando) return
    const relato = texto.trim()
    if (relato === '') {
      setErro('Escreva o que está errado.')
      campo.current?.focus()
      return
    }
    setEnviando(true)
    setErro(null)
    const mensagem = await aoEnviar(relato)
    setErro(mensagem) // se foi, a janela já saiu da tela
    setEnviando(false)
  }

  return (
    <dialog
      ref={janela}
      className={estilosJanela.janela}
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        if (!enviando) aoCancelar()
      }}
    >
      <form
        className={`${estilosJanela.conteudo} ${estilosJanela.formulario}`}
        noValidate
        onSubmit={(evento) => {
          evento.preventDefault()
          void enviar()
        }}
      >
        <div className={estilosJanela.cabecalho}>
          <h2 id={`${id}-titulo`}>Relatar problema</h2>
        </div>
        <p className={estilosJanela.texto}>
          Em “{nomeDoLocal}”. O admin confere e marca como resolvido.
        </p>
        <div className={estilosJanela.campo}>
          <label htmlFor={`${id}-texto`}>O que está errado?</label>
          <textarea
            ref={campo}
            id={`${id}-texto`}
            value={texto}
            maxLength={LIMITE_DO_RELATO}
            aria-invalid={erro !== null && texto.trim() === ''}
            aria-describedby={`${id}-ajuda`}
            placeholder="Ex.: o pino está do outro lado da ponte."
            onChange={(evento) => setTexto(evento.target.value)}
          />
          <p id={`${id}-ajuda`} className={estilosJanela.texto}>
            Até {LIMITE_DO_RELATO} caracteres.
          </p>
        </div>
        {erro && (
          <p className={estilosJanela.alerta} role="alert">
            {erro}
          </p>
        )}
        <div className={estilosJanela.botoes}>
          <button type="submit" className={estilosJanela.primario} aria-disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
          <button
            type="button"
            className={estilosJanela.secundario}
            disabled={enviando}
            onClick={aoCancelar}
          >
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  )
}
