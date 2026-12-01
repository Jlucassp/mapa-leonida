import { useId } from 'react'
import type { Categoria, Local } from './api'
import { corSegura } from './pino'
import estilos from './locais.module.css'

type Props = {
  titulo: string
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  aoSelecionar: (id: string) => void
}

/**
 * Uma seção da lista de locais, como no protótipo: bolinha na cor do tipo, nome, região (ou o
 * tipo) e quantos itens. Por enquanto só "Sem posição no mapa" (US-08); a lista completa, com
 * busca e filtros, chega no M5. Texto do usuário é sempre texto.
 */
export function ListaDeLocais({ titulo, locais, categorias, aoSelecionar }: Props) {
  const idDoTitulo = useId()
  return (
    <section className={estilos.secao} aria-labelledby={idDoTitulo}>
      <h2 id={idDoTitulo} className={estilos.tituloDaSecao}>
        {titulo}
      </h2>
      <ul className={estilos.itens}>
        {locais.map((local) => {
          const categoria = categorias.get(local.categoria_id)
          const quantos = local.itens.length
          return (
            <li key={local.id}>
              <button
                type="button"
                className={local.coletado ? estilos.itemColetado : estilos.item}
                data-local-id={local.id}
                onClick={() => aoSelecionar(local.id)}
              >
                <span
                  className={estilos.bolinha}
                  style={{ background: corSegura(categoria?.cor) }}
                  aria-hidden="true"
                />
                <span className={estilos.textoDoItem}>
                  <strong>{local.nome}</strong>
                  <small>
                    {local.regiao || categoria?.nome || 'Outros'}
                    {local.coletado && ' · já peguei'}
                  </small>
                </span>
                <span className={estilos.quantos}>
                  {quantos === 1 ? '1 item' : `${quantos} itens`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
