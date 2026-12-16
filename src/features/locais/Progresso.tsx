import { useId } from 'react'
import type { Local } from './api'
import estilos from './locais.module.css'

type Props = { locais: readonly Pick<Local, 'coletado'>[] }

/** Para baixo: 199 de 200 é 99 %, e 100 % só quando pegou tudo. */
function porcentagem(coletados: number, total: number): number {
  return total === 0 ? 0 : Math.floor((coletados / total) * 100)
}

/**
 * Progresso (US-13, RF-35): quantos locais há e quantos já foram encontrados, no alto da barra
 * lateral (US-23). Conta todos os locais, não só os que a busca e os filtros mostram.
 */
export function Progresso({ locais }: Props) {
  const id = useId()
  const total = locais.length
  if (total === 0) return null
  const coletados = locais.filter((local) => local.coletado).length
  return (
    <div className={estilos.progresso}>
      <p id={id} className={estilos.textoDoProgresso}>
        Encontrei <strong>{coletados}</strong> de <strong>{total}</strong>{' '}
        {total === 1 ? 'local' : 'locais'} ({porcentagem(coletados, total)} %).
      </p>
      <progress className={estilos.barra} value={coletados} max={total} aria-labelledby={id} />
    </div>
  )
}
