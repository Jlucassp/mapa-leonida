import { useId } from 'react'
import type { Filtros } from '../../lib/busca'
import type { Categoria } from '../locais/api'
import { IconeDoTipo } from '../locais/IconeDoTipo'
import estilos from './filtros.module.css'

type Props = {
  /** As categorias, na ordem do banco: um botão para cada uma. */
  categorias: readonly Categoria[]
  filtros: Filtros
  /** "Só o que ainda não peguei": só para quem entrou (o "já peguei" é da conta, #80). */
  comNaoPegos?: boolean
  aoMudar: (filtros: Filtros) => void
}

/**
 * Filtros da lista (US-12): cada categoria é um botão liga/desliga com o pino dela em miniatura
 * (RF-32, #75), e "Só o que ainda não peguei" esconde os coletados (RF-33). Combinam com a
 * busca. Visual do protótipo, com alvo de toque de 44 px (RNF-05). O filtro por classe vem com
 * a barra lateral (#81).
 */
export function FiltrosDaLista({ categorias, filtros, comNaoPegos = true, aoMudar }: Props) {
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
          Categorias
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
              <IconeDoTipo className={estilos.icone} icone={categoria.icone} cor={categoria.cor} />
              {categoria.nome}
            </button>
          )
        })}
      </div>
      {comNaoPegos && (
        <label className={estilos.soNaoPegos}>
          <input
            type="checkbox"
            checked={filtros.soNaoPegos}
            onChange={(evento) => aoMudar({ ...filtros, soNaoPegos: evento.target.checked })}
          />
          Só o que ainda não peguei
        </label>
      )}
    </div>
  )
}
