# ADR-0002 · Leaflet com CRS.Simple

- **Status:** aceita
- **Data:** 2026-12-01

## Contexto
O protótipo tem um visualizador próprio (transform CSS + blocos). Funciona, mas reimplementa coisas que bibliotecas de mapa já resolvem bem: inércia, pinça, limites, marcadores, acessibilidade dos controles.

## Decisão
Usar **Leaflet** (via `react-leaflet`) com `CRS.Simple`, que trata o mapa como uma imagem plana em pixels.

- Zoom 0 do Leaflet = nível 5 dos blocos (18432 × 22528 px, 1 unidade = 1 px).
- Zoom −1 a −4 = níveis 4 a 1. Zoom +1 amplia o nível 5 (sem bloco novo).
- Camada padrão do Leaflet, sem código especial:

> **Substituído pela [ADR-0006](0006-camada-de-blocos-propria.md):** a camada padrão estica os blocos da borda (menores que 2048 px) e não serve para telas de alta densidade. A configuração abaixo fica só como registro. Hoje os blocos vão até o nível 6 e o zoom, até +3.

```ts
L.tileLayer('/tiles/{z}/{x}_{y}.webp', {
  tileSize: 2048,
  zoomOffset: 5,        // zoom do Leaflet + 5 = nível do bloco
  minNativeZoom: -4,    // nível 1
  maxNativeZoom: 0,     // nível 5
  minZoom: -5,
  maxZoom: 1,
  noWrap: true,
  bounds: [[-22528, 0], [0, 18432]],
  errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', // bloco só de oceano
})
```

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| Visualizador próprio (protótipo) | Já existe, zero dependência | Manter gestos, inércia, acessibilidade sozinho |
| OpenLayers | Muito completo | Mais pesado e mais complexo para uma imagem plana |
| MapLibre GL | WebGL, muito fluido | Feito para mapas vetoriais; blocos de imagem com projeção própria dão trabalho |
| OpenSeadragon | Ótimo para imagens gigantes | Marcadores e interação de mapa mais limitados |

## Consequências
- Coordenadas do Leaflet (`lat` negativa para baixo) são convertidas pelo utilitário de [ADR-0004](0004-coordenadas-normalizadas.md); o resto do app nunca usa `lat/lng` diretamente.
- Pinos viram `L.divIcon`, com o mesmo visual do protótipo.
