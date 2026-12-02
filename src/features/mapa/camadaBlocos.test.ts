import { Point, type Coords } from 'leaflet'
import { describe, expect, it, vi } from 'vitest'
import { LIMITES_DO_MUNDO } from '../../lib/coordenadas'
import { CamadaBlocos, ajusteDaCamada, criarBloco } from './camadaBlocos'

function coordenadas(x: number, y: number, z: number): Coords {
  return Object.assign(new Point(x, y), { z })
}

const NORMAL = ajusteDaCamada(false)
const ALTA_DENSIDADE = ajusteDaCamada(true)

describe('criarBloco', () => {
  it('zoom 0 do Leaflet mostra o nível 5', () => {
    const imagem = criarBloco(coordenadas(3, 7, 0), vi.fn(), NORMAL).querySelector('img')

    expect(imagem?.getAttribute('src')).toBe('/tiles/5/3_7.webp?v=1')
    expect(imagem?.style.width).toBe('2048px')
    expect(imagem?.style.height).toBe('2048px')
    expect(imagem?.alt).toBe('')
  })

  it('zoom 1 do Leaflet mostra o nível 6, o mais detalhado', () => {
    const imagem = criarBloco(coordenadas(12, 15, 1), vi.fn(), NORMAL).querySelector('img')

    expect(imagem?.getAttribute('src')).toBe('/tiles/6/12_15.webp?v=1')
    expect(imagem?.style.width).toBe('2048px')
  })

  it('bloco da borda fica no tamanho real, sem esticar', () => {
    const imagem = criarBloco(coordenadas(1, 1, -3), vi.fn(), NORMAL).querySelector('img')

    expect(imagem?.getAttribute('src')).toBe('/tiles/2/1_1.webp?v=1')
    expect(imagem?.style.width).toBe('256px')
    expect(imagem?.style.height).toBe('768px')
  })

  it('em alta densidade carrega o nível seguinte, na metade do tamanho', () => {
    const imagem = criarBloco(coordenadas(4, 5, -2), vi.fn(), ALTA_DENSIDADE).querySelector('img')

    expect(imagem?.getAttribute('src')).toBe('/tiles/4/4_5.webp?v=1')
    expect(imagem?.style.width).toBe('512px') // a imagem tem 1024 × 1024 px
    expect(imagem?.style.height).toBe('512px')
  })

  it('avisa o Leaflet quando a imagem carrega', () => {
    const pronto = vi.fn()
    const bloco = criarBloco(coordenadas(0, 0, -4), pronto, NORMAL)

    bloco.querySelector('img')?.dispatchEvent(new Event('load'))

    expect(pronto).toHaveBeenCalledWith(undefined, bloco)
  })

  it('se a imagem falha, tira a imagem e avisa o erro', () => {
    const pronto = vi.fn()
    const bloco = criarBloco(coordenadas(0, 0, -4), pronto, NORMAL)

    bloco.querySelector('img')?.dispatchEvent(new Event('error'))

    expect(bloco.querySelector('img')).toBeNull()
    expect(pronto).toHaveBeenCalledWith(expect.any(Error), bloco)
  })

  it('bloco fora do mapa sai vazio, sem pedir imagem', async () => {
    const pronto = vi.fn()
    const bloco = criarBloco(coordenadas(20, 0, 0), pronto, NORMAL)

    expect(bloco.querySelector('img')).toBeNull()
    await Promise.resolve()
    expect(pronto).toHaveBeenCalledWith(undefined, bloco)
  })
})

describe('CamadaBlocos', () => {
  const opcoes = { bounds: LIMITES_DO_MUNDO, minZoom: -6, maxZoom: 3 }

  it('usa blocos de 2048 px e zooms nativos de -4 (nível 1) a 1 (nível 6)', () => {
    const camada = new CamadaBlocos({ altaDensidade: false, ...opcoes })

    expect(camada.getTileSize().x).toBe(2048)
    expect(camada.options).toMatchObject({ minNativeZoom: -4, maxNativeZoom: 1, noWrap: true })
  })

  it('em alta densidade usa meio bloco e zooms nativos de -5 a 0', () => {
    const camada = new CamadaBlocos({ altaDensidade: true, ...opcoes })

    expect(camada.getTileSize().x).toBe(1024)
    expect(camada.options).toMatchObject({ minNativeZoom: -5, maxNativeZoom: 0 })
  })
})
