import 'leaflet/dist/leaflet.css'
import {
  CRS,
  type LatLngExpression,
  type Map as MapaLeaflet,
  type Marker as MarcadorLeaflet,
} from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker } from 'react-leaflet'
import type { LocalNaLive } from '../../lib/live'
import { LIMITES_DO_MUNDO, paraLeaflet } from '../../lib/coordenadas'
import { iconeDoPino, pintarPino } from '../locais/pino'
import { CamadaBlocos } from '../mapa/camadaBlocos'
import estilos from './sobreposicao.module.css'

/**
 * Zoom fixo do mapinha: o nível 3 dos blocos, 4 m por pixel. Com 164 px, mostra uns 650 m
 * em volta do local: o bairro, para quem assiste saber onde fica.
 */
export const ZOOM_DO_MINIMAPA = -2

type Props = { x: number; y: number; tipo: LocalNaLive['tipo'] }

/**
 * O mapa em volta do local da live, com o pino no meio. Só para ver: sem arrastar, sem zoom,
 * sem teclado. Os blocos vêm de `public/tiles`, como no app (nada de fora).
 */
export function MiniMapa({ x, y, tipo }: Props) {
  const [mapa, setMapa] = useState<MapaLeaflet | null>(null)
  const centro = paraLeaflet(x, y)

  useEffect(() => {
    if (!mapa) return
    const camada = new CamadaBlocos({
      altaDensidade: window.devicePixelRatio >= 1.5,
      bounds: LIMITES_DO_MUNDO,
      minZoom: ZOOM_DO_MINIMAPA,
      maxZoom: ZOOM_DO_MINIMAPA,
    })
    camada.addTo(mapa)
    return () => {
      camada.remove()
    }
  }, [mapa])

  // Outro local na live: o mapa pula para ele (sem animação, que só gastaria a máquina da live).
  useEffect(() => {
    mapa?.setView(paraLeaflet(x, y), ZOOM_DO_MINIMAPA, { animate: false })
  }, [mapa, x, y])

  return (
    <div className={estilos.miniMapa} aria-hidden="true">
      <MapContainer
        ref={setMapa}
        className={estilos.leaflet}
        crs={CRS.Simple}
        center={centro}
        zoom={ZOOM_DO_MINIMAPA}
        minZoom={ZOOM_DO_MINIMAPA}
        maxZoom={ZOOM_DO_MINIMAPA}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        touchZoom={false}
        doubleClickZoom={false}
        scrollWheelZoom={false}
        boxZoom={false}
        keyboard={false}
        zoomAnimation={false}
        fadeAnimation={false}
        markerZoomAnimation={false}
        inertia={false}
      >
        <PinoDaLive posicao={centro} tipo={tipo} />
      </MapContainer>
    </div>
  )
}

/**
 * O pino, dentro do mapa (como no app, CamadaPinos): o marcador do Leaflet nasce junto, e o
 * efeito daqui já o encontra para pintar.
 */
function PinoDaLive({ posicao, tipo }: { posicao: LatLngExpression; tipo: Props['tipo'] }) {
  const pino = useRef<MarcadorLeaflet>(null)

  // A cor do tipo entra pelo CSSOM, como no app (a CSP bloqueia `style` no HTML do ícone).
  // Trocar de ícone cria outro elemento: por isso o ícone também conta.
  useEffect(() => {
    const elemento = pino.current?.getElement()
    if (elemento) pintarPino(elemento, tipo.cor)
  }, [tipo.cor, tipo.icone])

  return (
    <Marker
      ref={pino}
      position={posicao}
      icon={iconeDoPino(tipo.icone)}
      interactive={false}
      keyboard={false}
    />
  )
}
