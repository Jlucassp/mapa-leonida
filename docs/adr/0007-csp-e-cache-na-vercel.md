# ADR-0007 · CSP estrita e cache imutável na Vercel

- **Status:** aceita
- **Data:** 2026-12-02

## Contexto
O app é só front-end, servido pela Vercel, e o navegador fala direto com o Supabase. O texto do usuário já é sempre texto (o React escapa; `dangerouslySetInnerHTML` é proibido), mas uma Content Security Policy é a segunda barreira: se um dia algo conseguir injetar HTML, o navegador não roda script, não aplica estilo injetado e não manda dados para outro endereço. A issue #23 pede também cache longo para os blocos do mapa (~28 MB, que não mudam entre versões do app).

## Decisão
O `vercel.json` põe em todas as respostas:

- **CSP:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self'; connect-src 'self' https://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. Sem `'unsafe-inline'` e sem `'unsafe-eval'`.
- **`X-Content-Type-Options: nosniff`** e **`Referrer-Policy: strict-origin-when-cross-origin`** (para outro site vai só a origem, nunca o endereço com o `?code=` da volta do login).

Por que cada endereço:

| Fonte | Para quê |
|---|---|
| `'self'` | O app, as fontes (`@fontsource`, servidas pelo próprio site) e os blocos do mapa (`public/tiles`) |
| `https://*.supabase.co` em `connect-src` | Banco, login e Storage |
| `https://*.supabase.co` em `img-src` | Os prints, por URL assinada |
| `data:` em `img-src` | Imagens pequenas do CSS do Leaflet, que o Vite embute no build |
| `blob:` em `img-src` | A miniatura do print escolhido, antes de enviar (`URL.createObjectURL`) |

Para o código caber nessa CSP:

- **Sem estilo inline em HTML montado como texto.** React e Leaflet mudam estilos pelo CSSOM (`elemento.style`), que a CSP permite; ela bloqueia `style="…"` dentro de um HTML em texto (o `html` de um `divIcon`, `innerHTML`) e `<style>` inline. A cor do tipo no pino entra por `pintarPino` (`style.setProperty('--cor-do-tipo', …)`), e não mais no `html` do ícone.
- **Sem eval.** O `zod/mini` não compila validadores. O `zod` completo testa `new Function` ao criar um esquema de objeto; se um dia for usado, precisa de `z.config({ jitless: true })`.

Cache:

- `public, max-age=31536000, immutable` (1 ano, sem nem perguntar ao servidor) em `/assets/*`, que o Vite gera com o hash do conteúdo no nome, e em `/tiles/*`.
- Os blocos não têm hash no nome: o endereço leva `?v=` com `VERSAO_DOS_BLOCOS` (`features/mapa/blocos.ts`), que sobe quando os blocos forem regerados.
- A página (`index.html`) fica com o padrão da Vercel (sempre confere se mudou), para cada versão nova do app chegar na hora.

Verificação:

- Os testes ponta a ponta rodam no build de produção, com a CSP do `vercel.json` (o Supabase falso, ou o local, no lugar do de verdade). Qualquer bloqueio reprova o teste (`e2e/csp.ts`).
- O TU-12 confere que o `vercel.json` continua estrito.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| Endereço exato do projeto (`https://<id>.supabase.co`) | Mais estrito: os dados não poderiam ir para outro projeto do Supabase | O `vercel.json` não lê variáveis de ambiente: o endereço iria para o repositório e a CSP quebraria o app se o projeto mudasse. Com script só do próprio site, o ganho é pequeno |
| `style-src 'unsafe-inline'` | Nenhuma mudança no pino | Abre espaço para CSS injetado (que consegue vazar dados por seletores) |
| CSP só em produção (condição de domínio no `vercel.json`) | A barra de ferramentas da Vercel funciona nos previews | O preview, onde o João testa cada PR, deixaria de testar a CSP |
| Cache imutável sem versão nos blocos | Nada a lembrar | Blocos regerados só chegariam depois de 1 ano (ou limpando o cache do navegador) |

## Consequências
- Código novo não usa `style="…"` em HTML montado como texto, `<style>` inline, `eval` nem `new Function`, e não busca nada de outro domínio. Um serviço de fora novo muda o `vercel.json`, o TU-12 e esta ADR.
- O `npm run dev` põe estilos e scripts inline (é assim que o Vite recarrega o código na hora), então a CSP vale só no build: na Vercel e nos testes ponta a ponta. Por isso o `npm run test:e2e` faz um build antes (1 a 2 s).
- Nos previews, a Vercel injeta a barra de ferramentas dela (comentários), de `vercel.live`; a CSP bloqueia, e o console mostra esses erros só lá. O app não depende dela.
- Regerar os blocos exige subir `VERSAO_DOS_BLOCOS` ([`tools/tiles/README.md`](../../tools/tiles/README.md)).
