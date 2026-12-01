import { GridLayer, type Coords, type DoneCallback, type LatLngBoundsExpression } from 'leaflet'
import {
  LADO_DO_BLOCO,
  NIVEL_DO_MUNDO,
  NIVEL_MAX,
  NIVEL_MIN,
  tamanhoDoBloco,
  urlDoBloco,
} from './blocos'

/**
 * Zoom do Leaflet + `deslocamento` = nível do bloco; `escala` = px na tela por px da imagem.
 * Em tela de alta densidade (retina), o bloco ocupa metade do lado na tela e o deslocamento
 * sobe 1: o mapa carrega o nível seguinte, com o dobro de detalhe.
 */
export type Ajuste = { deslocamento: number; escala: number }

export function ajusteDaCamada(altaDensidade: boolean): Ajuste {
  return altaDensidade
    ? { deslocamento: NIVEL_DO_MUNDO + 1, escala: 0.5 }
    : { deslocamento: NIVEL_DO_MUNDO, escala: 1 }
}

/**
 * Monta um bloco: uma `div` do tamanho que o Leaflet espera, com a imagem dentro no tamanho
 * real. Os blocos da borda são menores que 2048 px e não podem ser esticados.
 */
export function criarBloco(coords: Coords, done: DoneCallback, ajuste: Ajuste): HTMLElement {
  const bloco = document.createElement('div')
  const nivel = coords.z + ajuste.deslocamento
  const tamanho = tamanhoDoBloco(nivel, coords.x, coords.y)

  if (!tamanho) {
    // Fora do mapa: bloco vazio, aparece o fundo cor do mar. O Leaflet só aceita o aviso
    // depois de receber o bloco, por isso a espera.
    queueMicrotask(() => done(undefined, bloco))
    return bloco
  }

  const imagem = document.createElement('img')
  imagem.alt = ''
  imagem.decoding = 'async'
  imagem.draggable = false
  imagem.style.width = `${tamanho.largura * ajuste.escala}px`
  imagem.style.height = `${tamanho.altura * ajuste.escala}px`
  imagem.addEventListener('load', () => done(undefined, bloco))
  imagem.addEventListener('error', () => {
    imagem.remove() // sem a imagem, o fundo cor do mar cobre o buraco
    done(new Error(`Bloco ${nivel}/${coords.x}_${coords.y} não carregou`), bloco)
  })
  imagem.src = urlDoBloco(nivel, coords.x, coords.y)

  bloco.append(imagem)
  return bloco
}

type OpcoesDaCamada = {
  altaDensidade: boolean
  bounds: LatLngBoundsExpression
  minZoom: number
  maxZoom: number
}

/**
 * Camada dos blocos do mapa (ADR-0006). Não usa `L.tileLayer`, que estica toda imagem para
 * o lado cheio do bloco, nem o `detectRetina` do Leaflet, que não aceita zoom negativo.
 */
export class CamadaBlocos extends GridLayer {
  readonly #ajuste: Ajuste

  constructor({ altaDensidade, ...opcoes }: OpcoesDaCamada) {
    const ajuste = ajusteDaCamada(altaDensidade)
    super({
      ...opcoes,
      tileSize: LADO_DO_BLOCO * ajuste.escala,
      minNativeZoom: NIVEL_MIN - ajuste.deslocamento,
      maxNativeZoom: NIVEL_MAX - ajuste.deslocamento,
      noWrap: true,
    })
    this.#ajuste = ajuste
  }

  protected override createTile(coords: Coords, done: DoneCallback): HTMLElement {
    return criarBloco(coords, done, this.#ajuste)
  }
}
