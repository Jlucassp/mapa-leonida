# Geração dos blocos do mapa

Gera `public/tiles/` a partir dos blocos do [gtadb.org](https://github.com/rolux/gtadb.org) (CC BY 4.0). Decisão em [ADR-0003](../../docs/adr/0003-blocos-do-mapa-gtadb.md).

## Quando rodar

Só quando o gtadb.org atualizar o mapa. Os blocos já estão versionados, do nível 1 ao 6 (o 6 é o mais detalhado que o gtadb.org tem).

## Passo a passo

```bash
# 1. Baixar só os blocos necessários (o repositório inteiro é grande)
git clone --depth 1 --filter=blob:none --sparse https://github.com/rolux/gtadb.org.git tools/tiles/fonte
cd tools/tiles/fonte
git sparse-checkout set --no-cone '/maps/tiles/6/day/2/' '/maps/tiles/6/day/3/' '/maps/tiles/6/day/4/' '/maps/tiles/6/day/5/' '/maps/tiles/6/day/6/'
cd ../../..

# 2. Gerar (precisa de Python 3.10+ e Pillow com WebP: pip install pillow)
python3 tools/tiles/gerar_blocos.py tools/tiles/fonte/maps/tiles/6/day public/tiles

# Ou só alguns níveis (o nível 1 sai junto com o 2):
python3 tools/tiles/gerar_blocos.py tools/tiles/fonte/maps/tiles/6/day public/tiles --niveis 6
```

A fonte do nível 6 tem ~23 mil arquivos (~110 MB); a geração dele leva alguns minutos.

Saída esperada: nível 2 com 4 blocos, 3 com 9, 4 com 30, 5 com 99, 6 com 374, mais 1 no nível 1 (517 arquivos, ~28 MB). No nível 6 falta a última coluna (17), só de oceano.

A pasta `tools/tiles/fonte/` está no `.gitignore`. Depois de regerar:

- Suba `VERSAO_DOS_BLOCOS` em [`src/features/mapa/blocos.ts`](../../src/features/mapa/blocos.ts) e o mesmo número no `preload` do [`index.html`](../../index.html) (o `blocos.test.ts` confere os dois). O navegador guarda cada bloco por 1 ano sem perguntar de novo (`immutable`, no `vercel.json`); sem a versão nova no endereço, ele continua mostrando os antigos ([ADR-0007](../../docs/adr/0007-csp-e-cache-na-vercel.md)).
- Atualize a data da cópia em [ATTRIBUTION.md](../../ATTRIBUTION.md).

## Formato

| Item | Valor |
|---|---|
| Caminho | `public/tiles/{nível}/{coluna}_{linha}.webp` (no app, com `?v={VERSAO_DOS_BLOCOS}` no fim) |
| Tamanho do bloco | 2048 px (os da borda direita e de baixo podem ser menores) |
| Mundo no nível 5 | 18432 × 22528 px (~1 px por metro): é o zoom 0 do mapa |
| Mundo no nível 6 | 36864 × 45056 px (0,5 m por pixel) |
| Cor do mar (fundo) | `#2f90b0` |
