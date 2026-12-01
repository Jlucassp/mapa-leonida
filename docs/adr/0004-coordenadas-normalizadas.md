# ADR-0004 · Coordenadas normalizadas de 0 a 1

- **Status:** aceita
- **Data:** 2026-12-01

## Contexto
A posição de um local precisa sobreviver a mudanças: trocar de biblioteca de mapa, regerar os blocos em outra resolução, ou adicionar o nível 6.

## Decisão
Guardar `x` e `y` como frações (0 a 1) da largura e da altura do mundo (nível 5, 18432 × 22528 px). `(0,0)` é o canto superior esquerdo.

Conversões ficam só em `src/lib/coordenadas.ts`:

```ts
export const MUNDO = { largura: 18432, altura: 22528 } as const

export function paraLeaflet(x: number, y: number): [number, number] {
  return [0 - y * MUNDO.altura, x * MUNDO.largura]     // [lat, lng] no CRS.Simple
}

export function deLeaflet(lat: number, lng: number): { x: number; y: number } | null {
  const x = lng / MUNDO.largura
  const y = 0 - lat / MUNDO.altura
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null
}
```

> `0 - v` em vez de `-v`: com `-v`, a borda de cima (`y = 0`) daria `-0`, que iria parar no banco. A ida e volta tem erro de arredondamento de no máximo ~1e-16 (bilhões de vezes menor que um pixel); os testes TU-01 usam tolerância em vez de igualdade exata.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| Pixels do nível 5 | Simples | Quebra se a resolução da base mudar |
| Coordenadas do jogo (metros) | Compatível com outros mapas | Precisa de calibração com o jogo final; adiar |

## Consequências
- O protótipo já usa este sistema: a importação não precisa converter nada.
- Se um dia houver calibração com as coordenadas do jogo, ela vira uma função a mais neste arquivo.
