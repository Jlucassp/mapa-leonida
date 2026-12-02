/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  NIVEL_MAX,
  NIVEL_MIN,
  tamanhoDoBloco,
  tamanhoDoNivel,
  urlDoBloco,
  VERSAO_DOS_BLOCOS,
} from './blocos'

// TU-09 de docs/06-testes.md.

describe('tamanhoDoBloco', () => {
  it.each([
    // Medidos nos arquivos de public/tiles.
    { nivel: 1, coluna: 0, linha: 0, largura: 1152, altura: 1408 },
    { nivel: 2, coluna: 0, linha: 0, largura: 2048, altura: 2048 },
    { nivel: 2, coluna: 1, linha: 1, largura: 256, altura: 768 },
    { nivel: 3, coluna: 2, linha: 2, largura: 512, altura: 1536 },
    { nivel: 4, coluna: 4, linha: 0, largura: 1024, altura: 2048 },
    { nivel: 4, coluna: 0, linha: 5, largura: 2048, altura: 1024 },
    { nivel: 5, coluna: 8, linha: 10, largura: 2048, altura: 2048 },
    { nivel: 6, coluna: 17, linha: 21, largura: 2048, altura: 2048 },
  ])(
    'TU-09: nível $nivel, bloco $coluna_$linha mede $largura × $altura',
    ({ nivel, coluna, linha, largura, altura }) => {
      expect(tamanhoDoBloco(nivel, coluna, linha)).toEqual({ largura, altura })
    },
  )

  it.each([
    { caso: 'coluna além da borda', nivel: 5, coluna: 9, linha: 0 },
    { caso: 'linha além da borda', nivel: 5, coluna: 0, linha: 11 },
    { caso: 'coluna negativa', nivel: 3, coluna: -1, linha: 0 },
    { caso: 'nível 0', nivel: 0, coluna: 0, linha: 0 },
    { caso: 'coluna além da borda no nível 6', nivel: 6, coluna: 18, linha: 0 },
    { caso: 'nível 7', nivel: 7, coluna: 0, linha: 0 },
    { caso: 'nível fracionário', nivel: 2.5, coluna: 0, linha: 0 },
  ])('TU-09: $caso não existe', ({ nivel, coluna, linha }) => {
    expect(tamanhoDoBloco(nivel, coluna, linha)).toBeNull()
  })

  // Blocos só de oceano não são gravados (tools/tiles/). No nível 6, é a última coluna, a 17:
  // o gtadb.org não tem nada a leste dela.
  const soOceano = (nivel: number, coluna: number) => nivel === 6 && coluna === 17

  it('TU-09: a grade de cada nível é exatamente a dos arquivos em public/tiles', () => {
    for (let nivel = NIVEL_MIN; nivel <= NIVEL_MAX; nivel++) {
      // O Vitest roda na raiz do projeto.
      const pasta = join(process.cwd(), 'public', 'tiles', String(nivel))
      const arquivos = readdirSync(pasta).filter((nome) => nome.endsWith('.webp'))

      const esperados: string[] = []
      for (let coluna = 0; tamanhoDoBloco(nivel, coluna, 0); coluna++) {
        for (let linha = 0; tamanhoDoBloco(nivel, coluna, linha); linha++) {
          if (!soOceano(nivel, coluna)) esperados.push(`${coluna}_${linha}.webp`)
        }
      }

      expect(arquivos.sort()).toEqual(esperados.sort())
    }
  })
})

describe('tamanhoDoNivel', () => {
  it('cada nível tem metade da resolução do seguinte', () => {
    expect(tamanhoDoNivel(6)).toEqual({ largura: 36864, altura: 45056 })
    expect(tamanhoDoNivel(5)).toEqual({ largura: 18432, altura: 22528 })
    expect(tamanhoDoNivel(4)).toEqual({ largura: 9216, altura: 11264 })
    expect(tamanhoDoNivel(1)).toEqual({ largura: 1152, altura: 1408 })
  })
})

describe('urlDoBloco', () => {
  it('aponta para public/tiles, servido pelo próprio site, com a versão dos blocos', () => {
    expect(urlDoBloco(3, 2, 1)).toBe(`/tiles/3/2_1.webp?v=${VERSAO_DOS_BLOCOS}`)
  })

  it('o index.html pré-carrega o bloco do nível 1 no mesmo endereço (com a versão)', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

    expect(html).toContain(`href="${urlDoBloco(1, 0, 0)}"`)
  })
})
