"""Gera public/tiles/ a partir dos blocos do gtadb.org (CC BY 4.0).

Entrada: pasta maps/tiles/6/day do repositório rolux/gtadb.org (blocos JPEG 256 px,
         nome "{z}/{z},{linha},{coluna}.jpg").
Saída:   public/tiles/{nivel}/{coluna}_{linha}.webp, blocos de 2048 px, níveis 1 a 5.

O "mundo" é o retângulo que o nível 2 cobre (colunas e linhas 2 a 10 / 2 a 12 em
blocos de 256 px), escalado para cada nível. No nível 5 ele mede 18432 x 22528 px.

Uso:
    python3 tools/tiles/gerar_blocos.py <pasta .../maps/tiles/6/day> [pasta de saída]
"""

import math
import sys
from pathlib import Path

from PIL import Image

ORIGEM = 256          # tamanho dos blocos do gtadb.org
BLOCO = 2048          # tamanho dos blocos gerados
MAR = (47, 144, 176)  # cor do oceano, usada nas bordas sem bloco
QUALIDADE = 80
NIVEL2 = {"largura": 2304, "altura": 2816, "col0": 2, "lin0": 2}  # recorte do mundo no nível 2


def dimensoes(nivel: int) -> tuple[int, int, int, int]:
    """Largura, altura e origem (em blocos de 256) do mundo num nível."""
    f = 2 ** (nivel - 2)
    return (
        int(NIVEL2["largura"] * f),
        int(NIVEL2["altura"] * f),
        int(NIVEL2["col0"] * f),
        int(NIVEL2["lin0"] * f),
    )


def gerar_nivel(fonte: Path, saida: Path, nivel: int) -> int:
    largura, altura, col0, lin0 = dimensoes(nivel)
    por_bloco = BLOCO // ORIGEM
    destino = saida / str(nivel)
    destino.mkdir(parents=True, exist_ok=True)
    criados = 0
    for c in range(math.ceil(largura / BLOCO)):
        for r in range(math.ceil(altura / BLOCO)):
            w = min(BLOCO, largura - c * BLOCO)
            h = min(BLOCO, altura - r * BLOCO)
            img = Image.new("RGB", (w, h), MAR)
            achou = False
            for i in range(por_bloco):
                for j in range(por_bloco):
                    col = col0 + c * por_bloco + i
                    lin = lin0 + r * por_bloco + j
                    arq = fonte / str(nivel) / f"{nivel},{lin},{col}.jpg"
                    if arq.exists():
                        img.paste(Image.open(arq).convert("RGB"), (i * ORIGEM, j * ORIGEM))
                        achou = True
            if achou:  # bloco só de oceano não é gravado; o fundo do mapa cobre
                img.save(destino / f"{c}_{r}.webp", "WEBP", quality=QUALIDADE, method=5)
                criados += 1
    return criados


def gerar_nivel1(saida: Path) -> None:
    """Nível 1 = nível 2 reduzido pela metade (a origem dele não cai em bloco inteiro)."""
    largura, altura, _, _ = dimensoes(2)
    mosaico = Image.new("RGB", (largura, altura), MAR)
    for arq in (saida / "2").glob("*.webp"):
        c, r = (int(n) for n in arq.stem.split("_"))
        mosaico.paste(Image.open(arq), (c * BLOCO, r * BLOCO))
    reduzido = mosaico.resize((largura // 2, altura // 2), Image.LANCZOS)
    (saida / "1").mkdir(parents=True, exist_ok=True)
    reduzido.save(saida / "1" / "0_0.webp", "WEBP", quality=QUALIDADE, method=5)


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    fonte = Path(sys.argv[1])
    saida = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("public/tiles")
    for nivel in range(2, 6):
        n = gerar_nivel(fonte, saida, nivel)
        print(f"nível {nivel}: {n} blocos")
    gerar_nivel1(saida)
    print("nível 1: 1 bloco")


if __name__ == "__main__":
    main()
