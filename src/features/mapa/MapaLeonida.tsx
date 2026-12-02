import 'leaflet/dist/leaflet.css'
import { CRS, type Map as MapaLeaflet } from 'leaflet'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MapContainer, useMapEvents } from 'react-leaflet'
import {
  deLeaflet,
  ILHA,
  LIMITES_DO_MUNDO,
  limitesParaLeaflet,
  paraLeaflet,
  type PontoNormalizado,
} from '../../lib/coordenadas'
import { CamadaBlocos } from './camadaBlocos'
import { ControlesDoMapa } from './ControlesDoMapa'
import { CreditosDoMapa } from './CreditosDoMapa'
import estilos from './mapa.module.css'

// Zoom 0 = nível 5 dos blocos (1 px por metro). Até -6 para a ilha inteira caber num
// celular de 360 px. O +1 mostra o nível 6 sem ampliar; +2 e +3 ampliam o nível 6
// (2x e 4x), porque a fonte não tem mais detalhe que isso (ADR-0002, ADR-0006).
const ZOOM_MIN = -6
const ZOOM_MAX = 3
/** Ao escolher um local na lista (RF-34): perto o bastante para ver as ruas em volta. */
const ZOOM_AO_CENTRALIZAR = -1

function prefereMenosMovimento(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

type Props = {
  /** Camadas por cima dos blocos (os pinos), dentro do mapa do Leaflet. */
  children?: ReactNode
  /** Modo "toque no mapa": + Novo local (US-04) e Mudar posição (US-06). */
  escolhendoPonto?: boolean
  /** O que a faixa do modo diz; o "Esc cancela." vem depois. */
  dicaDaEscolha?: string
  /** Um botão a mais na faixa, antes do "Cancelar" (ex.: "Cadastrar sem posição"). */
  acaoDaEscolha?: { texto: string; aoEscolher: () => void }
  /**
   * Pedido para centralizar e aproximar num ponto (RF-34). Cada pedido é um objeto novo:
   * escolher o mesmo local de novo também centraliza.
   */
  centralizarEm?: PontoNormalizado | null
  aoEscolherPonto?: (ponto: PontoNormalizado) => void
  aoCancelarEscolha?: () => void
}

/** No modo de escolher o ponto, um toque (não um arraste) vira coordenada normalizada. */
function CapturaDoToque({ aoTocar }: { aoTocar: (ponto: PontoNormalizado) => void }) {
  useMapEvents({
    click: (evento) => {
      const ponto = deLeaflet(evento.latlng.lat, evento.latlng.lng)
      if (ponto) aoTocar(ponto) // fora do mapa, não faz nada
    },
  })
  return null
}

export function MapaLeonida({
  children,
  escolhendoPonto = false,
  dicaDaEscolha = 'Toque no mapa onde fica o novo local.',
  acaoDaEscolha,
  centralizarEm = null,
  aoEscolherPonto,
  aoCancelarEscolha,
}: Props) {
  const [mapa, setMapa] = useState<MapaLeaflet | null>(null)
  const [animar] = useState(() => !prefereMenosMovimento())
  const secao = useRef<HTMLElement>(null)

  // O Leaflet só percebe mudança de tamanho da janela; o painel ao lado também muda o mapa.
  useEffect(() => {
    const elemento = secao.current
    if (!mapa || !elemento || typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(() => mapa.invalidateSize())
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [mapa])

  // No celular, "Mudar posição" fica no painel, embaixo do mapa: ao ligar o modo, o mapa
  // volta para a tela (só rola o que faltar).
  useEffect(() => {
    const elemento = secao.current
    if (!escolhendoPonto || !elemento || typeof elemento.scrollIntoView !== 'function') return
    elemento.scrollIntoView({ block: 'nearest', behavior: animar ? 'smooth' : 'auto' })
  }, [escolhendoPonto, animar])

  // Voa até o local escolhido na lista e aproxima (sem afastar, se já estiver mais perto).
  // Com `prefers-reduced-motion`, vai direto, sem animação.
  useEffect(() => {
    if (!mapa || !centralizarEm) return
    const alvo = paraLeaflet(centralizarEm.x, centralizarEm.y)
    const zoom = Math.max(mapa.getZoom(), ZOOM_AO_CENTRALIZAR)
    if (animar) mapa.flyTo(alvo, zoom, { duration: 0.6 })
    else mapa.setView(alvo, zoom, { animate: false })
  }, [mapa, centralizarEm, animar])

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
    <section
      ref={secao}
      className={`${estilos.mapa} ${escolhendoPonto ? estilos.escolhendo : ''}`}
      aria-label="Mapa"
    >
      {/* Antes do mapa no DOM: o Tab chega na faixa logo depois da barra superior. */}
      {escolhendoPonto && (
        <div className={estilos.dica} role="status">
          <span>
            {dicaDaEscolha} <kbd>Esc</kbd> cancela.
          </span>
          <div className={estilos.botoesDaDica}>
            {acaoDaEscolha && (
              <button type="button" onClick={acaoDaEscolha.aoEscolher}>
                {acaoDaEscolha.texto}
              </button>
            )}
            <button type="button" onClick={aoCancelarEscolha}>
              Cancelar
            </button>
          </div>
        </div>
      )}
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
      >
        {children}
        {escolhendoPonto && aoEscolherPonto && <CapturaDoToque aoTocar={aoEscolherPonto} />}
      </MapContainer>
      <ControlesDoMapa mapa={mapa} animar={animar} />
      <CreditosDoMapa />
    </section>
  )
}
