import { useId, useLayoutEffect, useRef, useState } from 'react'
import estilosJanela from '../../styles/janela.module.css'

type Props = {
  /** Nome do local, para a pessoa ter certeza de qual sai do mapa. */
  nome: string
  /** Devolve `null` se excluiu, ou a mensagem para mostrar (a janela continua aberta). */
  aoConfirmar: () => Promise<string | null>
  aoCancelar: () => void
}

/**
 * Confirmação do "Excluir" (US-07, RF-16). O foco começa em "Manter": Enter sem querer não
 * apaga nada. Enquanto exclui, Esc e os botões esperam.
 */
export function ConfirmarExclusao({ nome, aoConfirmar, aoCancelar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const manter = useRef<HTMLButtonElement>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const id = useId()

  // Igual ao formulário: abre ao montar; ao sair da tela, fecha antes (o foco volta).
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    manter.current?.focus()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  async function confirmar() {
    if (excluindo) return
    setExcluindo(true)
    setErro(null)
    const mensagem = await aoConfirmar()
    // Se excluiu, a janela já saiu da tela; se não, mostra o erro e deixa tentar de novo.
    setErro(mensagem)
    setExcluindo(false)
  }

  return (
    <dialog
      ref={janela}
      className={estilosJanela.janela}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando a janela)
        if (!excluindo) aoCancelar()
      }}
    >
      <div className={estilosJanela.conteudo}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={`${id}-titulo`}>Excluir local?</h2>
        </div>
        <p id={`${id}-texto`} className={estilosJanela.texto}>
          “{nome}” sai do mapa, com as anotações e os prints. Não dá para desfazer.
        </p>

        {erro && (
          <p className={estilosJanela.alerta} role="alert">
            {erro}
          </p>
        )}

        {/* aria-disabled (e não disabled) para o botão não perder o foco enquanto exclui. */}
        <div className={estilosJanela.botoes}>
          <button
            type="button"
            className={estilosJanela.primario}
            aria-disabled={excluindo}
            onClick={() => void confirmar()}
          >
            {excluindo ? 'Excluindo…' : 'Excluir'}
          </button>
          <button
            ref={manter}
            type="button"
            className={estilosJanela.secundario}
            aria-disabled={excluindo}
            onClick={() => {
              if (!excluindo) aoCancelar()
            }}
          >
            Manter
          </button>
        </div>
      </div>
    </dialog>
  )
}
