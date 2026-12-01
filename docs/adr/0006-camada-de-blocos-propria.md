# ADR-0006 · Camada de blocos própria sobre o GridLayer

- **Status:** aceita (substitui a configuração da camada da [ADR-0002](0002-leaflet-crs-simple.md))
- **Data:** 2026-12-01

## Contexto
A [ADR-0002](0002-leaflet-crs-simple.md) previa a camada padrão do Leaflet (`L.tileLayer`) sem código especial. Ao implementar a US-01 apareceram dois problemas:

1. **Blocos da borda esticados.** O `L.tileLayer` força toda imagem a ter `tileSize × tileSize` (`GridLayer._initTile`). Nos níveis 1 a 4, os blocos da borda direita e de baixo são menores que 2048 px (o nível 1 inteiro é um bloco de 1152 × 1408). Eles sairiam esticados e desalinhados; na visão inicial, o mapa inteiro ficaria distorcido.
2. **Telas de alta densidade (retina).** O `detectRetina` do Leaflet faz `minZoom = Math.max(0, minZoom)` e quebra os zooms negativos do `CRS.Simple`. Sem ele, no celular o mapa fica mais borrado que no protótipo, que carregava o nível seguinte nessas telas.

Além disso, num celular de 360 px a ilha inteira só cabe abaixo do zoom −5 previsto.

## Decisão
Uma camada própria, `CamadaBlocos` (`src/features/mapa/camadaBlocos.ts`), que estende o `GridLayer` do Leaflet:

- Cada bloco é uma `div` do tamanho que o Leaflet espera, com a imagem dentro **no tamanho real** (calculado por `tamanhoDoBloco` em `blocos.ts`).
- Zoom do Leaflet + deslocamento = nível do bloco; o zoom 0 é o nível 5, em que o mapa mede `MUNDO`. Normal: blocos de 2048 px, deslocamento 5 (zooms nativos −4 a +1, níveis 1 a 6). **Alta densidade** (`devicePixelRatio ≥ 1,5`): blocos de 1024 px na tela, deslocamento 6 (zooms nativos −5 a 0), ou seja, o nível seguinte com o dobro de detalhe.
- Zoom do mapa de **−6** (ilha inteira cabe em 360 px) a **+3**. O nível 6 (0,5 m por pixel, o máximo da fonte) aparece sem ampliar no +1; o +2 e o +3 o ampliam 2× e 4×.
- Bloco que não carrega some e deixa aparecer o fundo cor do mar.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| `L.tileLayer` (ADR-0002) | Zero código | Estica os blocos da borda; sem alta densidade |
| Regerar os blocos da borda com 2048 px (preenchendo com transparência) | Camada padrão funcionaria | Mexe nos 143 arquivos e no script de geração; ainda sem alta densidade |
| `L.tileLayer` + CSS `width: auto` nas imagens | Pouco código | Depende do tamanho natural da imagem; não combina com a alta densidade |

## Consequências
- Um arquivo pequeno de código nosso (`camadaBlocos.ts`), com testes de unidade (TU-09) e ponta a ponta (E2E-01).
- Em tela de alta densidade o mapa baixa até 4× mais pixels por área. Os blocos são WebP pequenos (o nível 5 inteiro tem ~6 MB) e só os visíveis carregam.
- O nível 6 (#32) entrou separando, em `blocos.ts`, o nível de referência do mundo (`NIVEL_DO_MUNDO = 5`) do nível máximo (`NIVEL_MAX = 6`). As coordenadas normalizadas não mudaram (ADR-0004).
