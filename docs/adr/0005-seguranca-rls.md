# ADR-0005 · Autorização no banco com RLS

- **Status:** aceita (em parte substituída pela [ADR-0009](0009-mapa-aberto-admin-e-sugestoes.md): locais e prints são de leitura pública e escrita do admin)
- **Data:** 2026-12-01

## Contexto
Sem servidor próprio, o navegador fala direto com o Supabase usando a chave pública. Qualquer pessoa pode chamar a API com essa chave; a proteção precisa estar no banco.

## Decisão
- **Row Level Security** ligada em todas as tabelas públicas e em `storage.objects`.
- Toda linha de usuário tem `owner_id` com padrão `auth.uid()`; as políticas permitem tudo ao dono e nada aos outros.
- Bucket `prints` privado; a primeira pasta do caminho é o id do dono; leitura por URL assinada.
- Toda migração que mexe em tabela ou política precisa de teste de política (TB-xx) no mesmo PR.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| API própria (Edge Functions) checando permissão | Regra em código TypeScript | Mais código, mais lugar para errar, e o RLS ainda seria recomendado |
| Bucket público com nomes aleatórios | URLs simples | Quem tiver o link vê o print; não dá para revogar |

## Consequências
- Erro numa política expõe dados: por isso os testes TB-01 a TB-06 rodam no CI.
- Compartilhamento público no futuro vira uma política nova (ex.: coluna `publico`), sem mexer no front-end.
