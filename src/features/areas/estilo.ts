import type { PathOptions } from 'leaflet'
import { corSegura } from '../locais/pino'

/**
 * O estilo da área (US-25): translúcida, com a borda tracejada, na cor da categoria. O Leaflet
 * põe tudo em atributos do SVG (`stroke`, `fill`, `stroke-dasharray`), não em `style`: a CSP
 * aceita. Não pega toque (`interactive: false`): tocar nela é tocar no mapa, e o pino fica por
 * cima (os pinos têm um painel acima).
 */
export function estiloDaArea(
  cor: string | undefined,
  { coletado = false, aberto = false }: { coletado?: boolean; aberto?: boolean } = {},
): PathOptions {
  const segura = corSegura(cor)
  return {
    color: segura,
    fillColor: segura,
    weight: aberto ? 3 : 2,
    opacity: coletado ? 0.45 : 0.9,
    fillOpacity: coletado ? 0.08 : aberto ? 0.26 : 0.16,
    dashArray: '8 6',
    lineCap: 'round',
    interactive: false,
  }
}
