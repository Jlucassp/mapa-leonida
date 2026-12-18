# ADR-0009 · Mapa aberto, admin e sugestões com aprovação

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto
Até aqui o mapa era pessoal: cada conta via e mexia só nos próprios locais ([ADR-0005](0005-seguranca-rls.md)), e sem login só saía do banco o local da live ([ADR-0008](0008-sobreposicao-do-obs-com-link-secreto.md)). O João quer que outras pessoas vejam o mapa e ajudem a completá-lo, sem perder o controle do que entra (issue #80, US-22): ele (admin) cuida dos locais; quem entra (usuário padrão) só sugere; quem não entrou só vê. A pauta (ideia de vídeo) continua só dele.

## Decisão
**O mapa passa a ser um só, aberto para leitura, com um admin marcado no banco e sugestões que só entram ao aprovar.**

- **Admin:** tabela `admins` (só o `user_id`), sem nenhum acesso pela API (nem leitura). O app pergunta com `eh_admin()` (definidor, `stable`), que responde só sobre quem pergunta. O João se marca no SQL Editor ([10-setup.md](../10-setup.md)); o e-mail dele não vai para o código nem para uma migração.
- **Leitura pública:** `locais`, `prints`, `categorias` e `classes` (e os arquivos do bucket `prints`, por URL assinada) para todos, inclusive `anon`. O "como chegar" (desde a #93, a descrição) fica público. Desde a #95, também `sequencias` e `etapas` (a ordem dos locais), que são do mapa; só o admin as grava.
- **Escrita só do admin:** criar, alterar e excluir locais e prints, e a live (só o admin cria o link; `local_na_live` só responde para a linha de um admin). O `owner_id` dos locais continua (quem criou, e a pasta dos prints): os prints de um local ficam sempre em `{owner_id do local}/{id do local}/…`, mesmo se outro admin enviar.
- **A pauta sai de `locais`** para `pautas` (`local_id`, `texto`), que só o admin lê e grava. **O "já peguei" sai de `locais`** para `encontrados` (`user_id`, `local_id`), de cada conta. No app, os dois são juntados ao local (`juntarLocais`), e o resto do código continua lendo `local.pauta` e `local.coletado`.
- **Sugestões:** tabela `sugestoes` com `tipo` (`novo`, `mudanca`, `problema`), `dados` (os campos do local, em JSON, no formato de `locais`; o local novo leva o ponto), `texto` (o problema, até 500 caracteres) e `situacao` (`aguardando`, `aprovada`, `resolvida`). O autor vê as dele; o admin vê todas, aprova, resolve ou recusa (recusar apaga). No máximo 20 aguardando por autor.
- **Prints das sugestões** num bucket privado `sugestoes` (`{autor}/{sugestão}/{arquivo}`) e na tabela `prints_sugeridos`: só o autor e o admin veem. Ao aprovar, o app do admin baixa cada um, envia para a pasta do local no bucket `prints`, grava a linha em `prints` e só então apaga o da sugestão.
- **A aprovação roda no navegador do admin**, em passos: salvar o local (criar ou alterar) → marcar a sugestão como aprovada → passar os prints. O banco garante quem pode cada passo (RLS); um passo que falhar é avisado e pode ser refeito.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| **Admin no banco + sugestões com aprovação** (escolhida) | Nada da sugestão aparece antes de aprovar; o admin pode ajustar antes; tudo protegido pela RLS, sem servidor | Mais tabelas, um bucket e políticas novas; a aprovação tem passos no navegador |
| Admin por e-mail fixo numa política ou variável | Sem tabela | O e-mail iria para o código ou para uma migração (fica no Git); trocar de admin exigiria migração |
| Papéis no `app_metadata` do Supabase Auth | O papel vai no próprio token | Só a chave secreta muda o `app_metadata` (ou um gatilho em `auth.users`); o token velho segue com o papel antigo até renovar |
| Aprovar numa função do banco (`aprovar_sugestao`) | Um passo só, atômico | O banco não copia arquivos entre buckets: os prints precisariam de uma Edge Function com a chave secreta |
| Coluna `publico` por local (ideia da ADR-0005) | Cada um continua com o seu mapa | Não é o que o João quer: um mapa só, que cresce com ajuda |

## Consequências
- Substitui a regra da ADR-0005 "as políticas permitem tudo ao dono e nada aos outros" para locais e prints (as tabelas novas seguem a ideia de "cada um o seu": `encontrados`, sugestões) e a da ADR-0008 "sem login, só sai do banco o que `local_na_live` devolve": agora também saem os locais, os prints, as categorias e as classes. Nunca saem sem login: a pauta, as sugestões, os prints das sugestões, o "já peguei" de alguém e a lista de admins. O `CLAUDE.md` foi atualizado.
- Os testes do banco cobrem cada papel (TB-01 a TB-06 redefinidos, TB-15 a TB-18 novos, em `supabase/tests/`).
- **Locais de outras contas ficam públicos e passam a ser do admin.** Se já houver locais de outra conta em produção, eles aparecem no mapa de todos depois da migração. Conferir antes de aplicar ([10-setup.md](../10-setup.md)).
- Se o admin excluir um local com sugestões aguardando, elas saem em cascata, mas os arquivos dos prints delas ficam no bucket `sugestoes` (o banco não apaga arquivos). São poucos e privados; dá para limpar pelo painel do Supabase.
- Se a passagem de um print falhar ao aprovar, a sugestão fica aprovada, o local fica salvo, e o print continua na sugestão (o aviso diz quantos não foram).
- A migração precisa ser aplicada no SQL Editor (as migrações de produção continuam manuais), e o João precisa se marcar como admin logo depois: sem admin, ninguém cria locais nem usa a live.
