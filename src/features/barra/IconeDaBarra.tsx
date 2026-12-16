import { ICONES_DA_BARRA, type NomeDoIconeDaBarra } from './iconesDaBarra'

interface Props {
  nome: NomeDoIconeDaBarra
  className?: string
}

/**
 * Um ícone da coluna da barra lateral, em SVG pintado com a cor do texto (`currentColor`).
 * É decorativo: quem o usa põe o nome no botão (aria-label).
 */
export function IconeDaBarra({ nome, className }: Props) {
  const desenho: (typeof ICONES_DA_BARRA)[NomeDoIconeDaBarra] = ICONES_DA_BARRA[nome]
  const arredondar = 'arredondar' in desenho && desenho.arredondar
  const transform = 'transform' in desenho ? desenho.transform : undefined
  return (
    <svg
      className={className}
      viewBox="0 0 512 512"
      width="28"
      height="28"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
    >
      <g
        transform={transform}
        stroke={arredondar ? 'currentColor' : undefined}
        strokeWidth={arredondar ? 40 : undefined}
        strokeLinejoin={arredondar ? 'round' : undefined}
      >
        {desenho.caminhos.map((d) => (
          <path key={d.slice(0, 24)} d={d} />
        ))}
      </g>
    </svg>
  )
}
