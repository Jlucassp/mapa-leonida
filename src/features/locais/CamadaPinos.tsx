import { Marker } from 'react-leaflet'
import { paraLeaflet } from '../../lib/coordenadas'
import type { Categoria, Local } from './api'
import { iconeDoPino } from './pino'

type Props = {
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
}

/**
 * Pinos dos locais com posição (RF-12), dentro do MapContainer. Tocar num pino para abrir
 * o detalhe, destacar o selecionado e esmaecer os coletados vêm na US-05 (#13).
 */
export function CamadaPinos({ locais, categorias }: Props) {
  return (
    <>
      {locais.map((local) =>
        local.x === null || local.y === null ? null : (
          <Marker
            key={local.id}
            position={paraLeaflet(local.x, local.y)}
            icon={iconeDoPino(categorias.get(local.categoria_id))}
            title={local.nome}
            interactive={false}
            keyboard={false}
          />
        ),
      )}
    </>
  )
}
