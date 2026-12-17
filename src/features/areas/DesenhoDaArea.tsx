import { latLngBounds, type LatLngBounds, type Map as MapaLeaflet } from 'leaflet'
import { useEffect, useRef } from 'react'
import { Circle, CircleMarker, Polygon, Polyline, useMap } from 'react-leaflet'
import {
  raioDeMetros,
  paraLeaflet,
  raioParaLeaflet,
  type PontoNormalizado,
} from '../../lib/coordenadas'
import type { Rascunho } from '../../lib/areas'
import { corSegura } from '../locais/pino'
import { prefereMenosMovimento } from '../mapa/movimento'
import { estiloDaArea } from './estilo'

type Props = {
  rascunho: Rascunho
  /** O pino do local: o centro do círculo. */
  centro: PontoNormalizado
  cor: string | undefined
}

/** Em volta do pino, ao abrir: no mínimo 500 m para cada lado, para ver as ruas em volta. */
const ARREDORES_EM_METROS = 500
/** Menor que isso na tela (px), a área não dá para ajustar: o mapa aproxima. */
const MENOR_NA_TELA = 120
const FOLGA = 24

/** O retângulo do que se está desenhando (a região, ou o círculo e os arredores do pino). */
function limitesDoRascunho(rascunho: Rascunho, centro: PontoNormalizado): LatLngBounds {
  if (rascunho.tipo === 'regiao' && rascunho.pontos.length > 0) {
    return latLngBounds(rascunho.pontos.map(({ x, y }) => paraLeaflet(x, y)))
  }
  const metros = Math.max(rascunho.raioEmMetros, ARREDORES_EM_METROS)
  const raio = raioParaLeaflet(raioDeMetros(metros))
  const [lat, lng] = paraLeaflet(centro.x, centro.y)
  return latLngBounds([lat - raio, lng - raio], [lat + raio, lng + raio])
}

/**
 * Ao abrir o modo "Área", o mapa enquadra o desenho, abaixo da faixa, se ele estiver pequeno
 * demais na tela (a ilha inteira à mostra: 200 m cabem embaixo do pino) ou fora dela. Só na
 * abertura: depois, o zoom é de quem desenha.
 */
function enquadrar(mapa: MapaLeaflet, limites: LatLngBounds) {
  const canto = mapa.latLngToContainerPoint(limites.getNorthWest())
  const outroCanto = mapa.latLngToContainerPoint(limites.getSouthEast())
  const naTela = Math.max(Math.abs(outroCanto.x - canto.x), Math.abs(outroCanto.y - canto.y))
  if (mapa.getBounds().contains(limites) && naTela >= MENOR_NA_TELA) return
  const caixa = mapa.getContainer()
  const faixa = caixa.closest('section')?.querySelector('[data-faixa-da-area]')
  const embaixoDaFaixa = faixa
    ? Math.max(0, faixa.getBoundingClientRect().bottom - caixa.getBoundingClientRect().top)
    : 0
  mapa.fitBounds(limites, {
    paddingTopLeft: [FOLGA, embaixoDaFaixa + FOLGA],
    paddingBottomRight: [FOLGA, FOLGA],
    animate: !prefereMenosMovimento(),
  })
}

// O react-leaflet só passa `pathOptions` ao Leaflet depois de criar o desenho (`setStyle`, que
// não mexe na classe nem no toque): o estilo vai também como as opções de quem é criado.

/**
 * O que se está desenhando no modo "Área" (US-25), dentro do mapa: o círculo em volta do pino,
 * que cresce e encolhe com a barra do raio, ou a região ponto a ponto (com os pontos marcados;
 * com dois, só a linha). Nada pega toque: o toque é do mapa, que marca o próximo ponto.
 */
export function DesenhoDaArea({ rascunho, centro, cor }: Props) {
  const mapa = useMap()
  const enquadrado = useRef(false)
  useEffect(() => {
    if (enquadrado.current) return
    enquadrado.current = true
    enquadrar(mapa, limitesDoRascunho(rascunho, centro))
  }, [mapa, rascunho, centro])

  const estilo = { ...estiloDaArea(cor, { aberto: true }), className: 'rascunho-da-area' }
  if (rascunho.tipo === 'circulo') {
    return (
      <Circle
        center={paraLeaflet(centro.x, centro.y)}
        radius={raioParaLeaflet(raioDeMetros(rascunho.raioEmMetros))}
        {...estilo}
        pathOptions={estilo}
      />
    )
  }
  const posicoes = rascunho.pontos.map(({ x, y }) => paraLeaflet(x, y))
  const estiloDoPonto = {
    color: corSegura(cor),
    weight: 2,
    fillColor: '#ffffff',
    fillOpacity: 1,
    interactive: false,
    className: 'ponto-da-area',
  }
  return (
    <>
      {posicoes.length >= 3 && <Polygon positions={posicoes} {...estilo} pathOptions={estilo} />}
      {posicoes.length === 2 && <Polyline positions={posicoes} {...estilo} pathOptions={estilo} />}
      {posicoes.map((posicao, indice) => (
        <CircleMarker
          // A ordem dos pontos só muda no fim (Desfazer tira o último).
          key={indice}
          center={posicao}
          radius={indice === posicoes.length - 1 ? 7 : 5}
          {...estiloDoPonto}
          pathOptions={estiloDoPonto}
        />
      ))}
    </>
  )
}
