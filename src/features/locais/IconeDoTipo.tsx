import { urlDoIcone } from './pino'

type Props = {
  /** O nome do desenho (`categorias.icone` ou `classes.icone`, como no pino do mapa). */
  icone: string | undefined
  /** A cor do tipo: pinta o círculo dos ícones que não são soltos. */
  cor: string | undefined
  className?: string | undefined
}

/**
 * O pino do tipo em miniatura (#75), no lugar da bolinha de cor: no filtro, na lista, no
 * cartão do local e no da live. É enfeite (o nome do tipo vem ao lado, em texto), por isso o
 * `alt` vazio. Um `<img>` com endereço `data:`: a CSP aceita, e o SVG não passa por
 * `dangerouslySetInnerHTML`.
 */
export function IconeDoTipo({ icone, cor, className }: Props) {
  return <img className={className} src={urlDoIcone(icone, cor)} alt="" draggable={false} />
}
