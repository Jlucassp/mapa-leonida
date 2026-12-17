import { Circle, Polygon } from 'react-leaflet'
import { lerArea } from '../../lib/areas'
import { paraLeaflet, raioParaLeaflet } from '../../lib/coordenadas'
import type { Categoria, Local } from '../locais/api'
import { estiloDaArea } from './estilo'

type Props = {
  /** Os locais à mostra (a busca e os filtros já passaram): a área vai e volta com o pino. */
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  selecionadoId: string | null
  /** O local cuja área está sendo desenhada: no lugar dela, fica o rascunho (DesenhoDaArea). */
  escondidoId?: string | null | undefined
}

/** As áreas dos locais à mostra, abaixo dos pinos (US-25). Só de quem tem posição. */
export function CamadaAreas({ locais, categorias, selecionadoId, escondidoId }: Props) {
  return (
    <>
      {locais.map((local) => {
        if (local.x === null || local.y === null || local.id === escondidoId) return null
        const area = lerArea(local.area)
        if (!area) return null
        const forma = area.tipo === 'circulo' ? 'area-circulo' : 'area-regiao'
        // O estilo vai como opções (na criação: a classe e o toque) e em `pathOptions` (o que
        // muda depois, como abrir o local ou marcá-lo como encontrado).
        const estilo = {
          ...estiloDaArea(categorias.get(local.categoria_id)?.cor, {
            coletado: local.coletado,
            aberto: local.id === selecionadoId,
          }),
          className: `area-do-local ${forma}`,
        }
        return area.tipo === 'circulo' ? (
          <Circle
            key={local.id}
            center={paraLeaflet(local.x, local.y)}
            radius={raioParaLeaflet(area.raio)}
            {...estilo}
            pathOptions={estilo}
          />
        ) : (
          <Polygon
            key={local.id}
            positions={area.pontos.map(([x, y]) => paraLeaflet(x, y))}
            {...estilo}
            pathOptions={estilo}
          />
        )
      })}
    </>
  )
}
