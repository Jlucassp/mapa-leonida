import { useId, useState } from 'react'
import type { PrintComUrl } from './api'
import { TelaCheia } from './TelaCheia'
import estilos from './prints.module.css'

/** O que o detalhe sabe dos prints do local aberto (a consulta fica em quem abriu). */
export type EstadoDosPrints = {
  lista: readonly PrintComUrl[]
  carregando: boolean
  erro: boolean
  aoTentarDeNovo: () => void
}

type Props = { prints: EstadoDosPrints; nomeDoLocal: string }

/**
 * Miniaturas no detalhe (RF-21), numa faixa que rola de lado, como no protótipo. Tocar numa
 * abre a tela cheia. Sem prints, não mostra nada.
 */
export function GaleriaDePrints({ prints, nomeDoLocal }: Props) {
  const idDoTitulo = useId()
  const [aberto, setAberto] = useState<number | null>(null)
  const total = prints.lista.length

  if (prints.carregando) {
    return (
      <p className={estilos.ajuda} role="status">
        Carregando os prints…
      </p>
    )
  }
  if (prints.erro) {
    return (
      <div className={estilos.erros} role="alert">
        <p>Não deu para carregar os prints.</p>
        <button type="button" className={estilos.tentarDeNovo} onClick={prints.aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (total === 0) return null

  return (
    <section className={estilos.galeria} aria-labelledby={idDoTitulo}>
      <h3 id={idDoTitulo}>Prints ({total})</h3>
      <ul className={estilos.faixa}>
        {prints.lista.map((print, indice) => (
          <li key={print.id}>
            <button
              type="button"
              className={estilos.miniatura}
              aria-label={`Abrir print ${indice + 1} de ${total}`}
              onClick={() => setAberto(indice)}
            >
              {print.url ? (
                <img src={print.url} alt="" loading="lazy" decoding="async" />
              ) : (
                <span className={estilos.semImagem}>Print {indice + 1}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {aberto !== null && (
        <TelaCheia
          prints={prints.lista}
          inicial={aberto}
          nomeDoLocal={nomeDoLocal}
          aoFechar={() => setAberto(null)}
        />
      )}
    </section>
  )
}
