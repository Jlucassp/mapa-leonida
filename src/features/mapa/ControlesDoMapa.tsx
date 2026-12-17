import type { Map as MapaLeaflet } from 'leaflet'
import { useCallback, useSyncExternalStore } from 'react'
import { ILHA, limitesParaLeaflet } from '../../lib/coordenadas'
import estilos from './mapa.module.css'

type Props = {
  /** `null` enquanto o Leaflet não terminou de montar o mapa. */
  mapa: MapaLeaflet | null
  animar: boolean
}

/** Botões + e − (zoom no centro) e "ver a ilha inteira" (RF-02, RF-05). */
export function ControlesDoMapa({ mapa, animar }: Props) {
  const zoom = useZoom(mapa)
  const noMaximo = mapa === null || zoom === null || zoom >= mapa.getMaxZoom()
  const noMinimo = mapa === null || zoom === null || zoom <= mapa.getMinZoom()

  return (
    <div className={estilos.controles} role="group" aria-label="Zoom do mapa" data-cartao-desvia="">
      <button
        type="button"
        aria-label="Aproximar"
        title="Aproximar"
        disabled={noMaximo}
        onClick={() => mapa?.zoomIn(1, { animate: animar })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Afastar"
        title="Afastar"
        disabled={noMinimo}
        onClick={() => mapa?.zoomOut(1, { animate: animar })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Ver a ilha inteira"
        title="Ver a ilha inteira"
        disabled={mapa === null}
        onClick={() => mapa?.fitBounds(limitesParaLeaflet(ILHA), { animate: animar })}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      </button>
    </div>
  )
}

/** Zoom atual do mapa, atualizado a cada `zoomend`. */
function useZoom(mapa: MapaLeaflet | null): number | null {
  const assinar = useCallback(
    (avisar: () => void) => {
      mapa?.on('zoomend', avisar)
      return () => {
        mapa?.off('zoomend', avisar)
      }
    },
    [mapa],
  )
  return useSyncExternalStore(assinar, () => mapa?.getZoom() ?? null)
}
