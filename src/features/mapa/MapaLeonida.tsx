import 'leaflet/dist/leaflet.css'
import { CRS, type Map as MapaLeaflet } from 'leaflet'
import { useEffect, useState } from 'react'
import { MapContainer } from 'react-leaflet'
import { ILHA, LIMITES_DO_MUNDO, limitesParaLeaflet } from '../../lib/coordenadas'
import { CamadaBlocos } from './camadaBlocos'
import { ControlesDoMapa } from './ControlesDoMapa'
import { CreditosDoMapa } from './CreditosDoMapa'
import estilos from './mapa.module.css'

// Zoom 0 = nível 5 dos blocos (1 px por unidade). Até -6 para a ilha inteira caber num
// celular de 360 px; até +1 para ampliar o nível 5 (ADR-0002, ADR-0006).
const ZOOM_MIN = -6
const ZOOM_MAX = 1

function prefereMenosMovimento(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function MapaLeonida() {
  const [mapa, setMapa] = useState<MapaLeaflet | null>(null)
  const [animar] = useState(() => !prefereMenosMovimento())

  useEffect(() => {
    if (!mapa) return
    const camada = new CamadaBlocos({
      altaDensidade: window.devicePixelRatio >= 1.5,
      bounds: LIMITES_DO_MUNDO,
      minZoom: ZOOM_MIN,
      maxZoom: ZOOM_MAX,
    })
    camada.addTo(mapa)
    return () => {
      camada.remove()
    }
  }, [mapa])

  return (
    <section className={estilos.mapa} aria-label="Mapa">
      <MapContainer
        ref={setMapa}
        className={estilos.leaflet}
        crs={CRS.Simple}
        bounds={limitesParaLeaflet(ILHA)}
        maxBounds={LIMITES_DO_MUNDO}
        minZoom={ZOOM_MIN}
        maxZoom={ZOOM_MAX}
        zoomSnap={0.25}
        zoomControl={false}
        attributionControl={false}
        zoomAnimation={animar}
        fadeAnimation={animar}
        markerZoomAnimation={animar}
        inertia={animar}
      />
      <ControlesDoMapa mapa={mapa} animar={animar} />
      <CreditosDoMapa />
    </section>
  )
}
