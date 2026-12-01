"""Gera public/tiles/ a partir dos blocos do gtadb.org (CC BY 4.0).

Entrada: pasta maps/tiles/6/day do repositório rolux/gtadb.org (blocos JPEG 256 px,
         nome "{z}/{z},{linha},{coluna}.jpg").
Saída:   public/tiles/{nivel}/{coluna}_{linha}.webp, blocos de 2048 px, níveis 1 a 6.

O "mundo" é o retângulo que o nível 2 cobre (colunas e linhas 2 a 10 / 2 a 12 em
blocos de 256 px), escalado para cada nível. No nível 5 ele mede 18432 x 22528 px;
no nível 6, 36864 x 45056 px (0,5 m por pixel, o mais detalhado que o gtadb.org tem).

Uso:
    python3 tools/tiles/gerar_blocos.py <pasta .../maps/tiles/6/day> [pasta de saída]
    python3 tools/tiles/gerar_blocos.py <pasta> [pasta de saída] --niveis 6

Sem --niveis, gera todos (1 a 6). O nível 1 sai do nível 2, então só é gerado junto com ele.
"""

import argparse
import math
from pathlib import Path

from PIL import Image

ORIGEM = 256          # tamanho dos blocos do gtadb.org
BLOCO = 2048          # tamanho dos blocos gerados
MAR = (47, 144, 176)  # cor do oceano, usada nas bordas sem bloco
QUALIDADE = 80
NIVEL2 = {"largura": 2304, "altura": 2816, "col0": 2, "lin0": 2}  # recorte do mundo no nível 2
NIVEIS = range(2, 7)  # níveis que vêm direto do gtadb.org (o 1 é reduzido do 2)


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
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("fonte", type=Path, help="pasta .../maps/tiles/6/day do gtadb.org")
    args.add_argument("saida", type=Path, nargs="?", default=Path("public/tiles"))
    args.add_argument("--niveis", type=int, nargs="+", choices=list(NIVEIS), help="só estes níveis")
    opcoes = args.parse_args()

    niveis = opcoes.niveis or list(NIVEIS)
    for nivel in niveis:
        n = gerar_nivel(opcoes.fonte, opcoes.saida, nivel)
        print(f"nível {nivel}: {n} blocos")
    if 2 in niveis:
        gerar_nivel1(opcoes.saida)
        print("nível 1: 1 bloco")


if __name__ == "__main__":
    main()
