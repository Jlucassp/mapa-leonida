import { ID_DA_BUSCA } from './foco'
import estilos from './filtros.module.css'

type Props = {
  valor: string
  aoMudar: (valor: string) => void
}

/**
 * Busca da lista (US-11): sempre no alto do painel (docs/05-ux.md, "consultar no meio da
 * jogatina"). O atalho "/" traz o foco para cá; Esc, dentro do campo, apaga.
 */
export function CampoDeBusca({ valor, aoMudar }: Props) {
  return (
    <input
      id={ID_DA_BUSCA}
      className={estilos.busca}
      type="search"
      aria-label="Buscar"
      placeholder="Buscar local, item, região…"
      autoComplete="off"
      enterKeyHint="search"
      value={valor}
      onChange={(evento) => aoMudar(evento.target.value)}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && valor !== '') {
          evento.preventDefault()
          aoMudar('')
        }
      }}
    />
  )
}
