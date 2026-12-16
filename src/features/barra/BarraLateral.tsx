import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import { CreditosDoMapa } from '../mapa/CreditosDoMapa'
import estilos from './barra.module.css'

/** O id da barra: os botões de esconder e mostrar dizem que a controlam (`aria-controls`). */
export const ID_DA_BARRA = 'barra-lateral'

type Props = {
  /** Escondida, sai da tela e do Tab (`hidden`), mas guarda onde se estava. */
  visivel: boolean
  /** No celular, é uma gaveta por cima do mapa; no computador, empurra o mapa. */
  ehCelular: boolean
  /** O botão "Esconder a barra lateral": recebe o foco quando a barra abre. */
  refDoEsconder: Ref<HTMLButtonElement>
  aoEsconder: () => void
  /** O miolo: carregando, erro, detalhe do local ou a lista (PainelLocais). */
  children: ReactNode
  /** O rodapé: "Entrar", ou "Sugestões" e o menu (RodapeDaBarra). */
  rodape: ReactNode
}

/**
 * A barra lateral (US-23), no estilo do mapa do jogo: escura, com o título e a busca no alto, a
 * coluna de ícones das categorias e as classes dentro, e o menu no rodapé. Abre e esconde; no
 * celular vira gaveta (o Esc e um toque fora fecham), com os créditos do mapa também nela,
 * porque ela cobre os do mapa (RF-04).
 */
export function BarraLateral({
  visivel,
  ehCelular,
  refDoEsconder,
  aoEsconder,
  children,
  rodape,
}: Props) {
  const barra = useRef<HTMLElement>(null)

  // Na gaveta, o Esc fecha. Fica no documento (depois dos do React) para respeitar quem já usou
  // o Esc: o campo de busca (apaga), o menu (fecha só ele) e as janelas abertas.
  useEffect(() => {
    if (!ehCelular || !visivel) return
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape' || evento.defaultPrevented) return
      if (!(evento.target instanceof Node) || !barra.current?.contains(evento.target)) return
      if (document.querySelector('dialog[open]')) return
      evento.preventDefault()
      aoEsconder()
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [ehCelular, visivel, aoEsconder])

  return (
    <aside
      ref={barra}
      id={ID_DA_BARRA}
      className={ehCelular ? estilos.gaveta : estilos.barra}
      aria-label="Locais"
      hidden={!visivel}
    >
      <div className={estilos.cabecalho}>
        <h1 className={estilos.titulo}>Mapa de Leonida</h1>
        <button
          ref={refDoEsconder}
          type="button"
          className={estilos.esconder}
          aria-label="Esconder a barra lateral"
          aria-expanded="true"
          aria-controls={ID_DA_BARRA}
          onClick={aoEsconder}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
      </div>
      <div className={estilos.miolo}>{children}</div>
      <div className={estilos.rodape}>
        {rodape}
        {ehCelular && <CreditosDoMapa className={estilos.creditos} />}
      </div>
    </aside>
  )
}
