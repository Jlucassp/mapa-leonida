# ADR-0003 · Blocos do mapa a partir do gtadb.org

- **Status:** aceita
- **Data:** 2026-12-01

## Contexto
O jogo não permite afastar o mapa até ver Leonida inteira, e montar o mapa com prints do PS5 daria dezenas de imagens com interface por cima. Usar a arte oficial ou copiar mapas de sites sem licença não é aceitável.

O repositório [rolux/gtadb.org](https://github.com/rolux/gtadb.org), que alimenta o map.gtadb.org, publica os blocos do mapa de GTA VI sob **CC BY 4.0** e convida a usá-los para fins próprios, pedindo que não se busque nada ao vivo no site deles (usar `git pull`).

## Decisão
- Usar o conjunto de blocos **`day`** (o padrão do site), níveis 2 a 6. O 6 (0,5 m por pixel) é o mais detalhado que o gtadb.org publica; entrou na #32.
- Recombinar os blocos originais de 256 px em blocos de **2048 px**, converter para **WebP** (qualidade 80) e gerar o nível 1 reduzindo o nível 2.
- Guardar os blocos no repositório em `public/tiles/` e servir pelo próprio site (nunca buscar do gtadb.org).
- Crédito permanente no mapa e em [ATTRIBUTION.md](../../ATTRIBUTION.md), informando a alteração feita.
- O processo é reproduzível pelo script de [`tools/tiles/`](../../tools/tiles/).

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| Mosaico de prints do PS5 | Fiel ao jogo final | Trabalho manual grande, HUD por cima, costuras visíveis |
| Mapa do State of Leonida | Bonito | Sem licença de reuso declarada |
| Parar no nível 5 (1 m/pixel) | Repositório menor (~11 MB) | Ruas borradas no zoom máximo; foi a escolha inicial, trocada pelo nível 6 na #32 |

## Consequências
- 517 arquivos, ~28 MB no repositório (o nível 6 sozinho: 374 arquivos, ~17 MB); cacheados pelo navegador, e cada um só é baixado quando aparece na tela.
- Se o mapa da comunidade divergir do jogo, as coordenadas normalizadas permitem trocar a base (R-01).
