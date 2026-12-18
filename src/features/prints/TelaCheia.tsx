import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PrintComUrl } from './api'
import estilos from './prints.module.css'

type Props = {
  prints: readonly PrintComUrl[]
  /** Índice do print tocado na galeria. */
  inicial: number
  nomeDoLocal: string
  /** Fechar (Esc ou o botão), com o print que estava à vista: a capa fica nele (#95). */
  aoFechar: (indice: number) => void
}

/** Distância mínima (px) de um deslize no celular para trocar de print (aqui e na capa). */
export const DESLIZE = 50

/**
 * Print em tela cheia (RF-21): anterior/próximo pelos botões, pelas setas ← → e deslizando
 * no celular; Esc ou "Fechar" fecham (docs/05-ux.md). Fundo escuro, como no protótipo.
 */
export function TelaCheia({ prints, inicial, nomeDoLocal, aoFechar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const fechar = useRef<HTMLButtonElement>(null)
  const inicioDoDeslize = useRef<number | null>(null)
  const [indice, setIndice] = useState(inicial)
  const total = prints.length
  const atual = prints[Math.min(indice, total - 1)]
  const temAnterior = indice > 0
  const temProximo = indice < total - 1

  // Como as outras janelas: abre ao montar; ao sair, fecha antes e o foco volta à miniatura.
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    fechar.current?.focus()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  // Setas do teclado em qualquer lugar da janela.
  useEffect(() => {
    const elemento = janela.current
    if (!elemento) return
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'ArrowLeft') setIndice((antes) => Math.max(0, antes - 1))
      if (evento.key === 'ArrowRight') setIndice((antes) => Math.min(total - 1, antes + 1))
    }
    elemento.addEventListener('keydown', aoTeclar)
    return () => elemento.removeEventListener('keydown', aoTeclar)
  }, [total])

  if (!atual) return null
  const posicao = `${indice + 1} de ${total}`

  return (
    <dialog
      ref={janela}
      className={estilos.telaCheia}
      aria-label={`Prints de “${nomeDoLocal}”`}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        aoFechar(indice)
      }}
    >
      <figure
        className={estilos.figura}
        onPointerDown={(evento) => {
          inicioDoDeslize.current = evento.clientX
        }}
        onPointerUp={(evento) => {
          const inicio = inicioDoDeslize.current
          inicioDoDeslize.current = null
          if (inicio === null) return
          const deslize = evento.clientX - inicio
          if (deslize > DESLIZE) setIndice((antes) => Math.max(0, antes - 1))
          if (deslize < -DESLIZE) setIndice((antes) => Math.min(total - 1, antes + 1))
        }}
      >
        {atual.url ? (
          <img
            src={atual.url}
            alt={`Print ${posicao} de “${nomeDoLocal}”`}
            width={atual.largura ?? undefined}
            height={atual.altura ?? undefined}
            draggable={false}
          />
        ) : (
          <p className={estilos.semImagem}>Não deu para carregar este print.</p>
        )}
        <figcaption aria-live="polite">{posicao}</figcaption>
      </figure>

      {/* aria-disabled (e não disabled): no fim da lista, o botão não perde o foco. */}
      <div className={estilos.botoesDaTelaCheia}>
        <button
          type="button"
          aria-disabled={!temAnterior}
          onClick={() => temAnterior && setIndice(indice - 1)}
        >
          ← Anterior
        </button>
        <button ref={fechar} type="button" onClick={() => aoFechar(indice)}>
          Fechar
        </button>
        <button
          type="button"
          aria-disabled={!temProximo}
          onClick={() => temProximo && setIndice(indice + 1)}
        >
          Próximo →
        </button>
      </div>
    </dialog>
  )
}
