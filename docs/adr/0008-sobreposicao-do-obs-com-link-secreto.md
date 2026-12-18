# ADR-0008 · Sobreposição do OBS com link secreto

- **Status:** aceita (a regra "só sai do banco sem login o que `local_na_live` devolve" foi trocada pela [ADR-0009](0009-mapa-aberto-admin-e-sugestoes.md): os locais passaram a ser públicos; a live agora é só do admin)
- **Data:** 2026-12-12

## Contexto
O João quer mostrar na live da Twitch o local de que está falando: uma fonte de navegador no OBS com o nome, o tipo, a região, os itens e um mapinha (issue #31, US-17). A fonte de navegador do OBS é um navegador sem ninguém para digitar: não tem como entrar com o link mágico nem com o GitHub, e ele abre a página sozinho a cada cena. Os dados, até aqui, são todos privados (RLS por dono, [ADR-0005](0005-seguranca-rls.md), RNF-08). A troca de local precisa ser rápida durante a live, sem mexer no OBS.

## Decisão
Um **link secreto** por conta, gerado no app, e uma página leve (`obs.html`) que lê **só o local escolhido** com a chave do link:

- **Tabela `sobreposicoes`** (uma linha por dono): `chave` (uuid aleatório do banco) e `local_id` (o local na live, ou nenhum). Só o dono lê a linha (RLS), e só troca o `local_id`, para um local dele.
- **`nova_chave_da_live()`** (definidor, só para quem está logado): cria a linha ou troca a chave. O link antigo para de funcionar na hora.
- **`local_na_live(chave)`** (definidor, também para `anon`): devolve só o que a sobreposição mostra (nome, região, itens, posição e o tipo; desde a #93, também o primeiro print), em JSON. Nunca a pauta, o "como chegar" (desde a #93, a descrição), os outros prints, o id do local ou do dono. Chave desconhecida: `null`; nada na live: `{"local": null}`.
- **O link é `https://…/obs.html#chave=<uuid>`.** A chave vai no fragmento (`#`), que o navegador não manda ao servidor (a Vercel não registra) nem em `Referer`.
- **A página pergunta ao banco a cada 5 s** (`INTERVALO_DA_LIVE_MS`) com um cliente anônimo do Supabase (sem sessão: não lê nem grava nada no navegador). Se uma pergunta falhar, fica o que estava na tela.
- **No app**, "Na live (OBS)" no painel cria, copia e troca o link; "Mostrar na live" no detalhe escolhe o local.
- `obs.html` é uma segunda entrada do build (Vite), no mesmo site: a mesma CSP, os mesmos blocos de `public/tiles` e os mesmos créditos do mapa (CC BY 4.0) embaixo do mapinha.

## Alternativas consideradas
| Opção | Prós | Contras |
|---|---|---|
| **Link secreto + escolher no app** (escolhida) | Nada a fazer no OBS durante a live; troca em até 5 s; o link pode ser trocado se vazar; nenhum outro dado sai do banco | Uma tabela e duas funções novas; quem tiver o link vê o local da live enquanto ele valer |
| O local no próprio endereço (`obs.html?local=<id>`), lido sem login | Sem tabela nova | Precisaria abrir a leitura dos locais para `anon` (todos, com o id); trocar de local na live é trocar a URL no OBS |
| Mapa público somente leitura (ideia do roadmap) e o OBS apontando para ele | Serve também para a audiência | Muito maior: decidir o que fica público, por local; não resolve escolher "o local de agora" |
| Supabase Realtime em vez de perguntar a cada 5 s | Troca na hora | Exigiria liberar o Realtime para `anon` naquela tabela (e ela guarda a chave); 5 s bastam numa live; perguntar é uma consulta leve |

## Consequências
- **#93:** a resposta ganhou `print`, o primeiro print do local (caminho no Storage, largura e altura), para aparecer à direita do texto. Os prints já eram públicos desde a [ADR-0009](0009-mapa-aberto-admin-e-sugestoes.md): a página do OBS pede a URL assinada sem login, uma vez por print (a pergunta de 5 em 5 segundos não recarrega a imagem), e a renova antes de vencer (1 hora). A fonte continua 640 × 240: com o print, cabem menos etiquetas.
- A primeira informação que sai do banco sem login: só por `local_na_live`, só com a chave e só o local que o dono escolheu. Os testes do banco (`supabase/tests/04_live.sql`) conferem os campos exatos da resposta; um campo novo ali muda esta ADR.
- Quem tiver o link vê o local da live (e nada mais). Se vazar (por exemplo, a URL aparecer na tela), "Trocar link" derruba o antigo; o novo precisa ser colado no OBS.
- A chave é aleatória (uuid v4, 122 bits) e não dá para adivinhar; a função não diz se uma chave já existiu.
- A sobreposição abre só no site de produção (e no `npm run dev`); os previews da Vercel pedem login da Vercel, que o OBS não tem. Teste o preview num navegador comum.
- A página do OBS fica aberta a live inteira: 1 pergunta pequena a cada 5 s (720 por hora), dentro do plano gratuito do Supabase (RNF-11).
- Migrações de produção continuam manuais (SQL Editor do Supabase, [10-setup.md](../10-setup.md)): esta precisa ser aplicada antes de usar a sobreposição.
