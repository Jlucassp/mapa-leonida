# Geração dos blocos do mapa

Gera `public/tiles/` a partir dos blocos do [gtadb.org](https://github.com/rolux/gtadb.org) (CC BY 4.0). Decisão em [ADR-0003](../../docs/adr/0003-blocos-do-mapa-gtadb.md).

## Quando rodar

Só quando o gtadb.org atualizar o mapa, ou para gerar o nível 6. Os blocos já estão versionados.

## Passo a passo

```bash
# 1. Baixar só os blocos necessários (o repositório inteiro é grande)
git clone --depth 1 --filter=blob:none --sparse https://github.com/rolux/gtadb.org.git tools/tiles/fonte
cd tools/tiles/fonte
git sparse-checkout set --no-cone '/maps/tiles/6/day/2/' '/maps/tiles/6/day/3/' '/maps/tiles/6/day/4/' '/maps/tiles/6/day/5/'
cd ../../..

# 2. Gerar (precisa de Python 3.10+ e Pillow com WebP: pip install pillow)
python3 tools/tiles/gerar_blocos.py tools/tiles/fonte/maps/tiles/6/day public/tiles
```

Saída esperada: nível 2 com 4 blocos, 3 com 9, 4 com 30, 5 com 99, mais 1 no nível 1 (143 arquivos, ~10 MB).

A pasta `tools/tiles/fonte/` está no `.gitignore`. Depois de regerar, atualize a data da cópia em [ATTRIBUTION.md](../../ATTRIBUTION.md).

## Formato

| Item | Valor |
|---|---|
| Caminho | `public/tiles/{nível}/{coluna}_{linha}.webp` |
| Tamanho do bloco | 2048 px (os da borda direita e de baixo podem ser menores) |
| Mundo no nível 5 | 18432 × 22528 px (~1 px por metro) |
| Cor do mar (fundo) | `#2f90b0` |
