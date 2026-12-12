// Os testes ponta a ponta rodam com a CSP da Vercel (vercel.json, docs/03-arquitetura.md):
// a página do build de produção (playwright.config.ts) chega com o mesmo cabeçalho, só com
// o Supabase dos testes (o falso, ou o local) no lugar do de verdade. Se a CSP bloquear
// qualquer coisa no teste (estilo ou script inline, eval, endereço de fora), ele falha.
import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'
import { SUPABASE_FALSO } from './supabase-falso.ts'

export { expect }

/** Opção dos testes: o endereço do Supabase para o qual o build aponta. */
export type OpcoesDaCsp = { supabaseUrl: string }

type ConfigDaVercel = {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

function cspDaVercel(): string {
  const arquivo = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')
  const config = JSON.parse(arquivo) as ConfigDaVercel
  const csp = config.headers
    .find((regra) => regra.source === '/(.*)')
    ?.headers.find((cabecalho) => cabecalho.key === 'Content-Security-Policy')?.value
  if (!csp) throw new Error('O vercel.json não tem a Content-Security-Policy em "/(.*)".')
  return csp
}

/** A CSP de produção, com o Supabase dos testes no lugar de `https://*.supabase.co`. */
export function cspDosTestes(supabaseUrl: string): string {
  return cspDaVercel().replaceAll('https://*.supabase.co', new URL(supabaseUrl).origin)
}

type ComAviso = Window & { __violacaoDaCsp?: (texto: string) => Promise<void> }

export const test = base.extend<OpcoesDaCsp & { csp: void }>({
  supabaseUrl: [SUPABASE_FALSO, { option: true }],
  csp: [
    async ({ page, baseURL, supabaseUrl }, use) => {
      if (!baseURL) throw new Error('Falta o baseURL no playwright.config.ts.')
      const origem = new URL(baseURL).origin
      const csp = cspDosTestes(supabaseUrl)

      // Cada bloqueio vira um evento na página, que avisa o teste (vale depois de navegar).
      const violacoes: string[] = []
      await page.exposeFunction('__violacaoDaCsp', (texto: string) => {
        violacoes.push(texto)
      })
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (evento) => {
          const origem = evento.sourceFile ? ` em ${evento.sourceFile}:${evento.lineNumber}` : ''
          void (window as ComAviso).__violacaoDaCsp?.(
            `${evento.effectiveDirective} bloqueou ${evento.blockedURI || 'inline'}${origem}`,
          )
        })
      })

      // As páginas (a do app e a da sobreposição do OBS, obs.html) ganham o cabeçalho da
      // Vercel; só os documentos, porque a CSP vale para eles.
      await page.route(
        (url) => url.origin === origem && (url.pathname === '/' || url.pathname.endsWith('.html')),
        async (route) => {
          if (route.request().resourceType() !== 'document') return route.fallback()
          const resposta = await route.fetch()
          await route.fulfill({
            response: resposta,
            headers: { ...resposta.headers(), 'content-security-policy': csp },
          })
        },
      )

      await use()
      expect(
        [...new Set(violacoes)], // o mesmo bloqueio aparece uma vez (um por pino, por exemplo)
        'A CSP bloqueou algo (vercel.json, docs/03-arquitetura.md).',
      ).toEqual([])
    },
    { auto: true },
  ],
})
