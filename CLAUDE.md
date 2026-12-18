# CLAUDE.md

Guia para o Claude trabalhar neste repositório. Leia inteiro no começo de cada sessão.

## O projeto

Mapa interativo pessoal de GTA VI (Leonida) do João Lucas (Jlucassp): cadastrar locais com itens, prints e ideias de vídeo para o canal. Interface em **português do Brasil**.

Documentação completa em `docs/` (comece por `docs/README.md`). Antes de implementar, leia a issue e os documentos que ela cita.

## Stack

React 19 + TypeScript estrito + Vite · Leaflet (`CRS.Simple`) via react-leaflet · Supabase (Postgres, Auth, Storage, RLS) · TanStack Query · react-hook-form + zod · Vitest + Testing Library · Playwright · Vercel.

## Comandos

```bash
npm run dev          # servidor local
npm run lint         # ESLint + Prettier (só confere)
npm run format       # Prettier corrige a formatação
npm run typecheck    # tsc -b (os tsconfig têm noEmit; `tsc --noEmit` na raiz não confere nada)
npm test             # Vitest
npm run test:e2e     # Playwright (Supabase falso)
npm run test:e2e:supabase  # Playwright contra o Supabase local (precisa do db:start)
npm run build        # build de produção
npm run db:start     # Supabase local (precisa de Docker)
npm run test:db      # testes das políticas do banco (pgTAP)
npm run db:types     # regera src/types/database.ts depois de uma migração
```

Antes de abrir um PR, rode `lint`, `typecheck`, `test` e `build`. Todos precisam passar.

## Como trabalhar

1. **Antes de mudar qualquer coisa, leia todos os arquivos relevantes** da área afetada (componentes, hooks, testes, migrações). O João pediu isso explicitamente.
2. Uma issue por vez, numa branch `feat/<n>-<resumo>` ou `fix/<n>-<resumo>`.
3. Commits no padrão Conventional Commits, em português (`feat(locais): ...`).
4. Abra o PR com `Closes #<n>` e o checklist do template preenchido.
5. **Depois de cada mudança, mostre o código atualizado na conversa** sem perguntar antes (preferência do João).
6. Mudou comportamento, dados ou decisão? Atualize o documento em `docs/` no mesmo PR. Decisão de arquitetura nova = ADR nova.
7. Atualize `CHANGELOG.md` na seção "Não lançado".

## Regras do código

- Coordenadas: sempre `x`/`y` normalizados (0 a 1). Conversão para o Leaflet só em `src/lib/coordenadas.ts` (ADR-0004).
- Blocos do mapa: servidos de `public/tiles/`. **Nunca** buscar nada de gtadb.org em tempo de execução.
- Os créditos do mapa (CC BY 4.0) ficam sempre visíveis. Não remover.
- Texto do usuário é sempre texto: proibido `dangerouslySetInnerHTML`.
- CSP estrita (`vercel.json`, ADR-0007): nada de `style="…"` em HTML montado como texto, `<style>` inline, `eval`/`new Function` nem endereço de fora além do Supabase. Os testes ponta a ponta falham se a CSP bloquear algo.
- Nunca colocar a chave `service_role` do Supabase no código nem no `.env` do front-end.
- Toda migração em `supabase/migrations/` que toca tabela ou política vem com teste de política em `supabase/tests/`.
- O mapa é aberto (ADR-0009): sem login saem do banco os locais, os prints, as categorias, as classes, as sequências e as etapas (e o que `local_na_live` devolve). Nunca saem sem login a pauta (tabela `pautas`, só do admin), as sugestões e os prints delas, o "já peguei" (`encontrados`) e a lista de admins.
- Só o admin (tabela `admins`, marcado no SQL Editor) cria, edita e exclui locais (e as etapas) e usa a live. O e-mail do admin nunca vai para o código.
- Sem `any`. Sem `console.log` em código mesclado.
- Acessibilidade: foco visível, alvos de toque ≥ 44 px, rótulos em todos os campos.

## O que o Claude não faz sozinho

- Criar contas (Supabase, Vercel) ou digitar senhas: o João faz.
- Mesclar PR na `main`: o João testa o preview e mescla.
- Alterar a licença ou os créditos do mapa.

## Protótipo

`prototype/index.html` é o protótipo original (página do Claude, usa APIs próprias da plataforma). Serve de referência visual e de comportamento; não é mantido nem importado pelo app.
