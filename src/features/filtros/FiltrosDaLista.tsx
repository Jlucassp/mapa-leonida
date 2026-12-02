import { useId } from 'react'
import type { Filtros } from '../../lib/busca'
import type { Categoria } from '../locais/api'
import { corSegura } from '../locais/pino'
import estilos from './filtros.module.css'

type Props = {
  /** Os tipos, na ordem do banco: um botão para cada um. */
  categorias: readonly Categoria[]
  filtros: Filtros
  aoMudar: (filtros: Filtros) => void
}

/**
 * Filtros da lista (US-12): cada tipo é um botão liga/desliga com a cor dele (RF-32), e
 * "Só o que ainda não peguei" esconde os coletados (RF-33). Combinam com a busca. Visual do
 * protótipo, com alvo de toque de 44 px (RNF-05).
 */
export function FiltrosDaLista({ categorias, filtros, aoMudar }: Props) {
  const idDoGrupo = useId()

  function alternarTipo(id: string) {
    const desligados = new Set(filtros.tiposDesligados)
    if (desligados.has(id)) desligados.delete(id)
    else desligados.add(id)
    aoMudar({ ...filtros, tiposDesligados: desligados })
  }

  return (
    <div className={estilos.filtros}>
      <div className={estilos.tipos} role="group" aria-labelledby={idDoGrupo}>
        <span id={idDoGrupo} className={estilos.rotulo}>
          Tipos
        </span>
        {categorias.map((categoria) => {
          const ligado = !filtros.tiposDesligados.has(categoria.id)
          return (
            <button
              key={categoria.id}
              type="button"
              className={estilos.tipo}
              aria-pressed={ligado}
              onClick={() => alternarTipo(categoria.id)}
            >
              <span
                className={estilos.bolinha}
                style={{ background: corSegura(categoria.cor) }}
                aria-hidden="true"
              />
              {categoria.nome}
            </button>
          )
        })}
      </div>
      <label className={estilos.soNaoPegos}>
        <input
          type="checkbox"
          checked={filtros.soNaoPegos}
          onChange={(evento) => aoMudar({ ...filtros, soNaoPegos: evento.target.checked })}
        />
        Só o que ainda não peguei
      </label>
    </div>
  )
}
