import { textoDaEtiqueta, type Etiqueta } from '../../lib/itens'

type Props = {
  etiquetas: readonly Etiqueta[]
  /** Quantas ficaram de fora (na live, que tem pouco espaço): vira a etiqueta "e mais N". */
  deFora?: number
  className?: string
  classeDoMais?: string
}

/**
 * Os itens do local em etiquetas (#93), como no mapa do jogo: "Cofre ×2". Serve ao cartão do
 * local e ao cartão da live, cada um com o seu estilo. Sem itens, não mostra nada. Texto do
 * usuário é sempre texto.
 */
export function Etiquetas({ etiquetas, deFora = 0, className, classeDoMais }: Props) {
  if (etiquetas.length === 0) return null
  return (
    <ul className={className} aria-label="Itens">
      {etiquetas.map((etiqueta, indice) => (
        <li key={indice}>{textoDaEtiqueta(etiqueta)}</li>
      ))}
      {deFora > 0 && <li className={classeDoMais}>e mais {deFora}</li>}
    </ul>
  )
}
