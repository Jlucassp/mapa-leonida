# ADR-0001 · React + TypeScript + Vite + Supabase + Vercel

- **Status:** aceita
- **Data:** 2026-12-01

## Contexto
O protótipo foi uma página única do Claude, com dados guardados na plataforma do Claude. Para virar projeto próprio, de portfólio e com processo de engenharia completo, precisa de código versionado, hospedagem própria, login e banco. Restrições: uma pessoa desenvolvendo, custo zero, e o João já domina React e JavaScript.

## Decisão
- **Front-end:** React 19 + TypeScript (estrito) + Vite.
- **Back-end:** Supabase (Postgres, Auth, Storage), sem servidor próprio; autorização por RLS (ADR-0005).
- **Hospedagem:** Vercel, com preview por PR.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| React + Node/Express + MongoDB | Stack que o João já usa | Servidor para hospedar e manter; login, upload e permissões feitos à mão |
| Firebase | Tudo integrado | Banco de documentos dificulta consultas; regras próprias; mais preso ao fornecedor |
| Manter página do Claude | Zero infraestrutura | Sem repositório próprio, sem CI, pouco valor de portfólio |
| Next.js | SSR, rotas | Desnecessário: app atrás de login, sem SEO; mais complexidade |

## Consequências
- Login, banco e arquivos saem prontos; o esforço vai para o produto.
- Segurança depende de políticas RLS corretas, por isso elas têm testes obrigatórios.
- Projeto gratuito do Supabase pausa após 7 dias sem uso (R-04 em [riscos](../09-riscos.md)).
- Postgres em vez de MongoDB: oportunidade de aprendizado de SQL relacional, útil na faculdade.
