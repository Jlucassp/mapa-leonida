import type { Categoria } from '../locais/api'
import { corSegura } from '../locais/pino'
import { IconeDaBarra } from './IconeDaBarra'
import { iconeDaCategoria } from './iconesDaBarra'
import estilos from './barra.module.css'

type Props = {
  /** As categorias, na ordem do banco. */
  categorias: readonly Categoria[]
  /** A categoria aberta ao lado. */
  aberta: string
  /** As categorias com algum pino à mostra no mapa: ganham a barrinha colorida. */
  comAlgoAMostra: ReadonlySet<string>
  aoAbrir: (id: string) => void
}

/**
 * A coluna de ícones da barra lateral (US-23), como no mapa do jogo: um botão por categoria,
 * com o desenho dela (iconesDaBarra.ts). A aberta fica em destaque (caixa clara); a barrinha
 * na cor da categoria marca as que têm algo à mostra no mapa. O nome vai no rótulo (o ícone é
 * enfeite) e no `title`, para quem passa o mouse.
 */
export function ColunaDeCategorias({ categorias, aberta, comAlgoAMostra, aoAbrir }: Props) {
  return (
    <nav className={estilos.coluna} aria-label="Categorias">
      <ul className={estilos.listaDaColuna}>
        {categorias.map((categoria) => (
          <li key={categoria.id} className={estilos.itemDaColuna}>
            {comAlgoAMostra.has(categoria.id) && (
              // Cor em atributo do SVG, não em `style` (CSP, ADR-0007).
              <svg className={estilos.marca} viewBox="0 0 4 32" aria-hidden="true">
                <rect width="4" height="32" rx="2" fill={corSegura(categoria.cor)} />
              </svg>
            )}
            <button
              type="button"
              className={estilos.categoria}
              aria-label={categoria.nome}
              title={categoria.nome}
              aria-current={categoria.id === aberta ? 'true' : undefined}
              onClick={() => aoAbrir(categoria.id)}
            >
              <IconeDaBarra
                nome={iconeDaCategoria(categoria.id)}
                className={estilos.iconeDaColuna}
              />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
