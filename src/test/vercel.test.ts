/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// TU-12 de docs/06-testes.md: os cabeçalhos que a Vercel põe (vercel.json, ADR-0007). Que o
// app funciona com essa CSP, os testes ponta a ponta conferem (e2e/csp.ts); aqui, que ela
// continua estrita e que o cache longo fica só no que nunca muda de conteúdo.

type Regra = { source: string; headers: { key: string; value: string }[] }

const { headers: regras } = JSON.parse(
  readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'),
) as { headers: Regra[] }

function cabecalhos(source: string): Record<string, string> {
  const regra = regras.find((item) => item.source === source)
  return Object.fromEntries((regra?.headers ?? []).map((item) => [item.key, item.value]))
}

/** "default-src 'self'; img-src 'self' data:" → { default-src: ['self'], img-src: [...] } */
function diretivas(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(';')
      .map((diretiva) => diretiva.trim().split(/\s+/))
      .filter(([nome]) => nome)
      .map(([nome = '', ...fontes]) => [nome, fontes]),
  )
}

const SUPABASE = 'https://*.supabase.co'
const UM_ANO = 31536000

describe('vercel.json (TU-12)', () => {
  const doSite = cabecalhos('/(.*)')
  const csp = diretivas(doSite['Content-Security-Policy'] ?? '')

  it('CSP: scripts e estilos só do próprio site, sem inline nem eval', () => {
    expect(csp.get('default-src')).toEqual(["'self'"])
    expect(csp.get('script-src')).toEqual(["'self'"])
    expect(csp.get('style-src')).toEqual(["'self'"])
    expect(doSite['Content-Security-Policy']).not.toContain('unsafe-')
  })

  it('CSP: de fora, só o Supabase (dados e prints); data: e blob: só em imagens', () => {
    expect(csp.get('connect-src')).toEqual(["'self'", SUPABASE])
    expect(csp.get('img-src')).toEqual(["'self'", 'data:', 'blob:', SUPABASE])
    for (const [diretiva, fontes] of csp) {
      for (const fonte of fontes) {
        if (diretiva === 'img-src' || diretiva === 'connect-src') continue
        expect(["'self'", "'none'"], `${diretiva} ${fonte}`).toContain(fonte)
      }
    }
  })

  it('CSP: sem plugins, sem <base> de fora e sem o site dentro de iframe de outro', () => {
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('base-uri')).toEqual(["'self'"])
    expect(csp.get('form-action')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'none'"])
  })

  it('nosniff e Referrer-Policy em todas as respostas', () => {
    expect(doSite['X-Content-Type-Options']).toBe('nosniff')
    expect(doSite['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
  })

  it('cache de 1 ano, imutável, só para os blocos (com versão no endereço) e os assets', () => {
    const imutavel = `public, max-age=${UM_ANO}, immutable`
    expect(cabecalhos('/tiles/(.*)')['Cache-Control']).toBe(imutavel)
    expect(cabecalhos('/assets/(.*)')['Cache-Control']).toBe(imutavel)
    // A página (index.html) não: cada versão nova do app precisa chegar na hora.
    expect(doSite['Cache-Control']).toBeUndefined()
    expect(regras.map((regra) => regra.source).sort()).toEqual([
      '/(.*)',
      '/assets/(.*)',
      '/tiles/(.*)',
    ])
  })
})
