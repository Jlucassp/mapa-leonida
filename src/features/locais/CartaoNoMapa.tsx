import { LatLngBounds, Popup, type Map as MapaLeaflet } from 'leaflet'
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { useMap, useMapEvents } from 'react-leaflet'
import { paraLeaflet, type PontoNormalizado } from '../../lib/coordenadas'
import { prefereMenosMovimento, ZOOM_AO_CENTRALIZAR } from '../mapa/movimento'
import estilos from './cartao.module.css'

/**
 * Folga entre o cartão (com o pino) e a borda do mapa. No alto, mais: o botão "Mostrar a barra
 * lateral" (44 px) fica no canto de cima.
 */
const FOLGA = { cima: 64, baixo: 16, lados: 16 }
/** A parte do pino (44 px, com o ponto no meio) abaixo do ponto. */
const MEIO_DO_PINO = 22
/** Distância entre o cartão e o que fica por cima do mapa, embaixo (créditos, zoom, botão). */
const MARGEM = 8

/** Uma abertura do cartão: cada uma é um objeto novo (tocar de novo no pino também conta). */
export type Abertura = {
  /**
   * Veio da lista (RF-34) ou de uma etapa (#95): o mapa voa até o local, aproxima e deixa o
   * cartão à vista.
   */
  centralizar: boolean
  /** O botão do cartão que fica com o foco (o ‹ ou › da etapa); sem ele, o próprio cartão. */
  foco?: string | undefined
}

type Props = {
  posicao: PontoNormalizado
  abertura: Abertura
  /** Tocar no mapa, fora do cartão, fecha (US-24). Arrastar não conta. */
  aoTocarNoMapa: () => void
  /** O cartão (CartaoDoLocal). */
  children: ReactNode
}

/**
 * Põe o cartão do local em cima do pino (US-24), dentro do mapa: um popup do Leaflet, que anda
 * com o mapa e fica abaixo dos créditos, do zoom e do botão flutuante (eles continuam à vista).
 * O Leaflet não fecha o popup sozinho: quem fecha é a tela (X, Esc, toque no mapa). Ao abrir,
 * o mapa anda o mínimo para o cartão caber; aberto pela lista, voa até ele (RF-34).
 */
export function CartaoNoMapa({ posicao, abertura, aoTocarNoMapa, children }: Props) {
  const mapa = useMap()
  const popup = useRef<Popup | null>(null)
  // Onde o React desenha o cartão; entra no miolo do popup quando ele abre.
  const [conteudo] = useState(criarConteudo)
  const latlng = useMemo(() => paraLeaflet(posicao.x, posicao.y), [posicao.x, posicao.y])
  const posicaoInicial = useRef(latlng)

  useMapEvents({ click: aoTocarNoMapa })

  // Um popup por cartão aberto. Sem conteúdo do Leaflet (setContent tiraria o nosso do lugar a
  // cada atualização): o cartão entra no miolo dele, e o Leaflet o mede antes de pintar.
  useLayoutEffect(() => {
    const instancia = new Popup({
      className: estilos.popup,
      autoPan: false,
      closeButton: false,
      autoClose: false,
      closeOnClick: false,
      closeOnEscapeKey: false,
      maxWidth: 480,
      minWidth: 0,
      // A ponta encosta no alto do círculo do pino (34 px, com o ponto no meio).
      offset: [0, -4],
    })
    instancia.setLatLng(posicaoInicial.current).openOn(mapa)
    instancia.getElement()?.querySelector('.leaflet-popup-content')?.appendChild(conteudo)
    instancia.update()
    popup.current = instancia
    return () => {
      instancia.remove()
      popup.current = null
    }
  }, [mapa, conteudo])

  useLayoutEffect(() => {
    popup.current?.setLatLng(latlng)
  }, [latlng])

  return createPortal(
    <>
      {children}
      <AjusteDaVista popup={popup} abertura={abertura} />
    </>,
    conteudo,
  )
}

/**
 * O miolo do cartão. O React trata os cliques do cartão nele (no portal), antes do mapa. Se o
 * clique fecha o cartão ou liga "Mudar posição", o botão já saiu da página quando o clique
 * chega ao mapa, e o Leaflet o tomaria por um toque no mapa (que marcaria o ponto ali): o
 * clique para aqui. O ouvinte fica para sempre: tirado ao fechar, ele sairia antes de rodar,
 * no meio do mesmo clique.
 */
function criarConteudo() {
  const conteudo = document.createElement('div')
  conteudo.addEventListener('click', (evento) => evento.stopPropagation())
  return conteudo
}

type PropsDoAjuste = {
  popup: RefObject<Popup | null>
  abertura: Abertura
}

/**
 * Depois que o cartão está no popup (efeitos comuns: rodam depois do que abre o popup), o mapa
 * anda para ele caber. A cada mudança de tamanho (o print que chega, um aviso), o Leaflet mede
 * o popup de novo e o mapa anda de novo, se precisar.
 */
function AjusteDaVista({ popup, abertura }: PropsDoAjuste) {
  const mapa = useMap()
  const [animar] = useState(() => !prefereMenosMovimento())
  const voando = useRef(false)

  useEffect(() => {
    const instancia = popup.current
    if (!instancia) return
    if (!abertura.centralizar) {
      trazerParaATela(mapa, instancia, animar)
      return
    }
    // Enquanto voa, o tamanho que muda não mexe no mapa; no fim, um último ajuste.
    voando.current = true
    mapa.once('moveend', () => {
      voando.current = false
      if (popup.current) trazerParaATela(mapa, popup.current, animar)
    })
    voarAte(mapa, instancia, animar)
  }, [mapa, popup, abertura, animar])

  useEffect(() => {
    const elemento = popup.current?.getElement()
    if (!elemento || typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(() => {
      const instancia = popup.current
      if (!instancia) return
      instancia.update()
      if (!voando.current) trazerParaATela(mapa, instancia, animar)
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [mapa, popup, animar])

  return null
}

/** Onde o cartão e o pino estão, em pixels do mapa. */
function medir(mapa: MapaLeaflet, instancia: Popup) {
  const elemento = instancia.getElement()
  const latlng = instancia.getLatLng()
  if (!elemento || !latlng) return null
  const caixaDoMapa = mapa.getContainer().getBoundingClientRect()
  const caixa = elemento.getBoundingClientRect()
  const ponto = mapa.latLngToContainerPoint(latlng)
  // O Leaflet guarda o maxBounds já como LatLngBounds (setMaxBounds converte).
  const limites = mapa.options.maxBounds
  return {
    latlng,
    esquerda: caixa.left - caixaDoMapa.left,
    direita: caixa.right - caixaDoMapa.left,
    cima: caixa.top - caixaDoMapa.top,
    // Do ponto do local até o alto do cartão: não muda com o zoom (o cartão não cresce).
    acima: ponto.y - (caixa.top - caixaDoMapa.top),
    baixo: ponto.y + MEIO_DO_PINO,
    // Do alto do mundo até o ponto: o mapa não passa do alto do mundo (maxBounds).
    doAlto:
      limites instanceof LatLngBounds
        ? ponto.y - mapa.latLngToContainerPoint(limites.getNorthWest()).y
        : Infinity,
  }
}

type Caixa = { esquerda: number; direita: number; cima: number }

/**
 * O que fica por cima do mapa, embaixo, marcado com `data-cartao-desvia`: os créditos, o zoom e
 * o botão "+ Novo local". O cartão não fica por baixo deles (os botões do cartão sumiriam).
 */
function obstaculos(mapa: MapaLeaflet): Caixa[] {
  const container = mapa.getContainer()
  const caixaDoMapa = container.getBoundingClientRect()
  const raiz = container.closest('main') ?? document
  return [...raiz.querySelectorAll('[data-cartao-desvia]')].flatMap((elemento) => {
    const caixa = elemento.getBoundingClientRect()
    if (caixa.width === 0 || caixa.height === 0) return []
    return [
      {
        esquerda: caixa.left - caixaDoMapa.left,
        direita: caixa.right - caixaDoMapa.left,
        cima: caixa.top - caixaDoMapa.top,
      },
    ]
  })
}

/** O cartão, de `esquerda` a `direita`, passa por cima (ou por baixo) do obstáculo? */
function emCima(esquerda: number, direita: number, obstaculo: Caixa) {
  return direita + MARGEM > obstaculo.esquerda && esquerda - MARGEM < obstaculo.direita
}

/**
 * Anda o mínimo para o cartão e o pino caberem no mapa, com as folgas, sem ficar por baixo dos
 * créditos, do zoom e do botão flutuante: se der, o cartão sai para o lado (no computador);
 * senão, sobe (no celular, o cartão ocupa a largura). Perto do alto do mundo (com a ilha
 * inteira na tela), não há como descer o mapa: ele aproxima só o bastante para o cartão caber
 * em cima do pino.
 */
function trazerParaATela(mapa: MapaLeaflet, instancia: Popup, animar: boolean) {
  const medida = medir(mapa, instancia)
  if (!medida) return
  const precisa = medida.acima + FOLGA.cima
  if (medida.doAlto < precisa) {
    const passo = 4 // o zoom anda de 0,25 em 0,25 (zoomSnap)
    const falta = Math.ceil(Math.log2(precisa / Math.max(medida.doAlto, 1)) * passo) / passo
    voarAte(mapa, instancia, animar, Math.min(mapa.getZoom() + falta, mapa.getMaxZoom()))
    return
  }
  const { x: largura, y: altura } = mapa.getSize()
  const { esquerda, direita, cima, baixo } = medida
  // Quanto o mapa anda até o cartão caber entre `limite` (embaixo) e a folga de cima.
  const subir = (limite: number) => {
    const dy = Math.max(baixo - limite, 0)
    return cima - dy < FOLGA.cima ? cima - FOLGA.cima : dy // o alto do cartão vale mais
  }
  let dx = 0
  if (direita + FOLGA.lados > largura) dx = direita + FOLGA.lados - largura
  if (esquerda - dx < FOLGA.lados) dx = esquerda - FOLGA.lados
  let limite = altura - FOLGA.baixo
  for (const obstaculo of obstaculos(mapa)) {
    if (!emCima(esquerda - dx, direita - dx, obstaculo)) continue
    if (baixo - subir(limite) <= obstaculo.cima - MARGEM) continue
    const paraAEsquerda = direita - dx + MARGEM - obstaculo.esquerda
    const paraADireita = obstaculo.direita + MARGEM - (esquerda - dx)
    if (esquerda - dx - paraAEsquerda >= FOLGA.lados) dx += paraAEsquerda
    else if (direita - dx + paraADireita <= largura - FOLGA.lados) dx -= paraADireita
    else limite = Math.min(limite, obstaculo.cima - MARGEM)
  }
  const dy = subir(limite)
  if (dx !== 0 || dy !== 0) mapa.panBy([Math.round(dx), Math.round(dy)], { animate: animar })
}

/**
 * Voa até o local e aproxima (sem afastar, se já estiver mais perto), com o cartão e o pino no
 * meio do espaço livre do mapa. Com `prefers-reduced-motion`, vai direto.
 */
function voarAte(
  mapa: MapaLeaflet,
  instancia: Popup,
  animar: boolean,
  zoom = Math.max(mapa.getZoom(), ZOOM_AO_CENTRALIZAR),
) {
  const medida = medir(mapa, instancia)
  if (!medida) return
  const { x: largura, y: altura } = mapa.getSize()
  const ponto = mapa.project(medida.latlng, zoom)
  // No fim, o cartão fica no meio, na horizontal; embaixo, o espaço acaba no que ele cobriria.
  const metade = (medida.direita - medida.esquerda) / 2
  const limite = obstaculos(mapa)
    .filter((obstaculo) => emCima(largura / 2 - metade, largura / 2 + metade, obstaculo))
    .reduce((menor, obstaculo) => Math.min(menor, obstaculo.cima - MARGEM), altura - FOLGA.baixo)
  // O conjunto (cartão em cima, pino embaixo) no meio do espaço livre; se não couber, o alto do
  // cartão fica na folga de cima.
  const meioDoConjunto = ponto.y + (MEIO_DO_PINO - medida.acima) / 2
  const meioDoEspaco = (FOLGA.cima + limite) / 2
  const cabe = medida.acima + MEIO_DO_PINO <= limite - FOLGA.cima
  const centroY = cabe
    ? meioDoConjunto - (meioDoEspaco - altura / 2)
    : ponto.y - medida.acima - FOLGA.cima + altura / 2
  const alvo = mapa.unproject([ponto.x, centroY], zoom)
  if (animar) mapa.flyTo(alvo, zoom, { duration: 0.6 })
  else mapa.setView(alvo, zoom, { animate: false })
}
