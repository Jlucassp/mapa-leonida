# ADR-0003 · Blocos do mapa a partir do gtadb.org

- **Status:** aceita
- **Data:** 2026-12-01

## Contexto
O jogo não permite afastar o mapa até ver Leonida inteira, e montar o mapa com prints do PS5 daria dezenas de imagens com interface por cima. Usar a arte oficial ou copiar mapas de sites sem licença não é aceitável.

O repositório [rolux/gtadb.org](https://github.com/rolux/gtadb.org), que alimenta o map.gtadb.org, publica os blocos do mapa de GTA VI sob **CC BY 4.0** e convida a usá-los para fins próprios, pedindo que não se busque nada ao vivo no site deles (usar `git pull`).

## Decisão
- Usar o conjunto de blocos **`day`** (o padrão do site), níveis 2 a 5.
- Recombinar os blocos originais de 256 px em blocos de **2048 px**, converter para **WebP** (qualidade 80) e gerar o nível 1 reduzindo o nível 2.
- Guardar os blocos no repositório em `public/tiles/` e servir pelo próprio site (nunca buscar do gtadb.org).
- Crédito permanente no mapa e em [ATTRIBUTION.md](../../ATTRIBUTION.md), informando a alteração feita.
- O processo é reproduzível pelo script de [`tools/tiles/`](../../tools/tiles/).

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| Mosaico de prints do PS5 | Fiel ao jogo final | Trabalho manual grande, HUD por cima, costuras visíveis |
| Mapa do State of Leonida | Bonito | Sem licença de reuso declarada |
| Nível 6 (0,5 m/pixel) | Mais detalhe | ~4× mais arquivos e tamanho; fica como melhoria futura |

## Consequências
- 143 arquivos, ~10 MB no repositório; cacheados pelo navegador.
- Se o mapa da comunidade divergir do jogo, as coordenadas normalizadas permitem trocar a base (R-01).
