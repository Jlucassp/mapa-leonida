import { useState } from 'react'
import type { PrintComUrl } from './api'
import { TelaCheia } from './TelaCheia'
import estilos from './prints.module.css'

/** O que o cartão sabe dos prints do local aberto (a consulta fica em quem abriu). */
export type EstadoDosPrints = {
  lista: readonly PrintComUrl[]
  carregando: boolean
  erro: boolean
  aoTentarDeNovo: () => void
}

type Props = { prints: EstadoDosPrints; nomeDoLocal: string }

/**
 * O primeiro print no alto do cartão do local (US-24, RF-21), como no mapa do jogo. Tocar nele
 * abre a tela cheia, com anterior/próximo pelos outros. Com mais de um, o canto diz quantos.
 * Sem prints, não mostra nada.
 */
export function CapaDosPrints({ prints, nomeDoLocal }: Props) {
  const [aberto, setAberto] = useState(false)
  const total = prints.lista.length
  const primeiro = prints.lista[0]

  if (prints.carregando) {
    return (
      <p className={estilos.ajudaDaCapa} role="status">
        Carregando os prints…
      </p>
    )
  }
  if (prints.erro) {
    return (
      <div className={estilos.errosDaCapa} role="alert">
        <p>Não deu para carregar os prints.</p>
        <button type="button" className={estilos.tentarDeNovo} onClick={prints.aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!primeiro) return null

  return (
    <>
      <button
        type="button"
        className={estilos.capa}
        aria-label={`Abrir print 1 de ${total}`}
        onClick={() => setAberto(true)}
      >
        {primeiro.url ? (
          <img
            src={primeiro.url}
            alt=""
            width={primeiro.largura ?? undefined}
            height={primeiro.altura ?? undefined}
            decoding="async"
          />
        ) : (
          <span className={estilos.semImagem}>Print 1</span>
        )}
        {total > 1 && (
          <span className={estilos.quantosPrints} aria-hidden="true">
            {total} prints
          </span>
        )}
      </button>
      {aberto && (
        <TelaCheia
          prints={prints.lista}
          inicial={0}
          nomeDoLocal={nomeDoLocal}
          aoFechar={() => setAberto(false)}
        />
      )}
    </>
  )
}
