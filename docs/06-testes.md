# 06 · Estratégia de testes

## Pirâmide

| Nível | Ferramenta | O que cobre | Onde roda |
|---|---|---|---|
| Unidade | Vitest | `src/lib/*`: coordenadas, busca, validação, importação | Cada push e PR |
| Componente | Vitest + Testing Library | Formulário, lista, filtros, detalhe (Supabase simulado) | Cada push e PR |
| Políticas do banco | Supabase CLI (`supabase test db`, pgTAP) | RLS: um usuário não lê nem altera dados de outro | PR que mexe em `supabase/` |
| Ponta a ponta | Playwright | Fluxos completos num navegador real: todos com o Supabase falso (falhas simuladas); os principais (E2E-01 a E2E-05) também contra o Supabase local | Cada push e PR |
| Manual | Checklist abaixo | Celular real, Safari, PS5 → print → cadastro | Antes de cada versão |

Meta de cobertura: **≥ 70 %** em `src/lib` (RNF-10). Componentes visuais não têm meta de cobertura; têm testes dos comportamentos.

## Configuração

- **Unidade e componente:** Vitest com jsdom, Testing Library e os matchers do `jest-dom` (`toBeInTheDocument` etc.). A configuração fica na seção `test` do `vite.config.ts` e a preparação comum em `src/test/setup.ts`. Os testes ficam ao lado do código: `Arquivo.test.ts(x)`.
- **Cobertura:** `npm test -- --run --coverage` mostra o resumo no terminal e gera o relatório em `coverage/index.html`. O limite de 70 % vale para cada métrica (linhas, funções, ramos, instruções) em `src/lib`, e um arquivo de lá que nenhum teste importa conta como 0 %. Abaixo disso, o CI falha.
- **Ponta a ponta:** Playwright, com os testes em `e2e/`. Eles rodam no build de produção (`vite build` e `vite preview`, na porta 5180), com a CSP do `vercel.json`: `e2e/csp.ts` põe o cabeçalho nas páginas (a do app e a da sobreposição do OBS, `obs.html`), com o Supabase falso no lugar do de verdade, e reprova o teste se a CSP bloquear qualquer coisa (estilo ou script inline, eval, endereço de fora). Os testes importam `test` e `expect` de `./csp.ts`, não de `@playwright/test`. O servidor de desenvolvimento não serve para isso: põe estilos e scripts inline. O Supabase é falso: cada teste responde aos pedidos de login (`e2e/suporte.ts`), do banco (`/rest/v1/…`) e do Storage (`e2e/banco-falso.ts`, que guarda os arquivos enviados e os devolve pela URL assinada, e simula a live: a linha de `sobreposicoes` e as duas funções) no lugar dele, então nada depende do `.env.local` nem de rede. Assim dá para ver o que o app manda e simular falhas (sem internet, arquivo recusado).
- **Ponta a ponta contra o Supabase local:** `npm run test:e2e:supabase` (config `playwright.supabase-local.config.ts`, testes em `e2e/supabase-local/`, porta 5181). Precisa do Supabase local no ar (`npm run db:start`, com o Docker aberto); o config lê o endereço e a chave pública dele com `supabase status`. Os mesmos fluxos E2E-01 a E2E-05 e o E2E-15 (a live), com login, banco, Storage e RLS de verdade: confere o que o Supabase falso não tem como conferir, se o que o app pede funciona no Supabase e se o que ele salva fica salvo (cada teste lê o banco e o Storage com o login da conta e recarrega a página). Cada teste cria a própria conta, com um e-mail novo, então um não vê os locais do outro; o E2E-02 entra pelo link mágico, que chega na caixa de e-mails do Supabase local (Mailpit). Qualquer pedido ao Supabase que dê erro (4xx, 5xx) reprova o teste. O link do e-mail volta para `http://localhost:5181/`, liberado em `supabase/config.jsonc` (`additional_redirect_urls`). O teste entrega a página com a CSP, e o Chromium deixa de vê-la como "local": a permissão `local-network-access` libera os pedidos dela ao Supabase em `127.0.0.1`.
- **No CI:** o workflow `Ponta a ponta` roda as duas suítes em cada push e PR, em paralelo; a do Supabase local sobe só o que o app usa (banco, login, API, Storage e Mailpit). Se falhar, os rastros (*traces*) das falhas ficam nos artefatos da execução por 7 dias: baixe o zip e abra com `npx playwright show-trace <arquivo>`.
- **Banco:** pgTAP em `supabase/tests/`, rodados pela CLI do Supabase contra o banco local (`npm run db:start` e depois `npm run test:db`; precisa de Docker). Cada arquivo roda numa transação desfeita no fim e não depende de o banco estar vazio: o que ele confere é só dos usuários que ele mesmo cria (os testes ponta a ponta e o `npm run dev` deixam dados no banco local). Para agir como um usuário, o teste troca o papel para `authenticated` e preenche o login nas duas formas que o `auth.uid()` lê (`request.jwt.claim.sub` e `request.jwt.claims`). No CI, o workflow `Banco` roda os testes e confere se `src/types/database.ts` está em dia com as migrações, sempre que algo em `supabase/` muda.

## Casos de teste principais

### Unidade

| ID | Caso | Requisito |
|---|---|---|
| TU-01 | `paraLeaflet(0,0)` e `paraLeaflet(1,1)` caem nos cantos do mundo; ida e volta não perde precisão | RN-01 |
| TU-02 | Ponto fora do mapa retorna `null` | RN-01 |
| TU-03 | Busca ignora acento e caixa: "pistola" acha "Pístola", "VICE" acha "Vice City". Em `src/lib/busca.test.ts` | RF-31 |
| TU-04 | Busca procura em nome, região, itens, detalhes e pauta; com várias palavras, exige todas; vazia devolve tudo | RF-31 |
| TU-05 | Filtros de tipo e "não peguei" combinam com a busca. Em `src/lib/busca.test.ts` | RF-32, RF-33 |
| TU-06 | Validação rejeita nome vazio, nome > 120, mais de 50 itens, item > 120; itens um por linha, sem linhas vazias; editar sem mexer devolve o mesmo local (ida e volta do formulário). Em `src/lib/validacao.test.ts` | RN-03 |
| TU-07 | Importador converte o formato do protótipo (`a-confirmar` → `a_confirmar`), aplica as regras do formulário, tira os repetidos; o arquivo do "Exportar" importa de volta sem perder nada; num backup antigo, "Missões e atividades" vira Atividades (#70) e um local de "Carros do Wyman" entra com o carro do nome como classe (#75; desde a #79, subclasse em Exploração). Em `src/lib/importacao.test.ts` e `src/lib/exportacao.test.ts` | RF-43, RF-44 |
| TU-08 | Importador rejeita JSON inválido (e de outro formato ou versão) com mensagem clara | RF-44 |
| TU-09 | Tamanho e endereço dos blocos: os da borda são menores que 2048 px; a grade de cada nível bate com os arquivos de `public/tiles` | RF-03 |
| TU-10 | Excluir apaga os arquivos da pasta do local antes do local; se não listar ou não apagar os arquivos, o local fica. Em `src/features/locais/api.test.ts` | RN-05 |
| TU-11 | Prints: lado maior até 1920 px sem distorcer nem aumentar; enviar grava o arquivo na pasta do local e depois a linha (e apaga o arquivo se a linha for recusada); sincronizar remove antes de enviar e conta as falhas. Em `src/features/prints/prints.test.tsx` | RF-20, RF-22, RF-23, RN-04 |
| TU-12 | O `vercel.json` continua estrito: scripts, estilos e fontes só do próprio site, sem `unsafe-`; de fora, só o Supabase; `data:` e `blob:` só em imagens; `nosniff` e `Referrer-Policy`; cache imutável só em `/tiles` e `/assets`. Em `src/test/vercel.test.ts` | ADR-0007 |
| TU-13 | Live: o link é `<origem>/obs.html#chave=<uuid>`; a chave sai do fragmento (sem chave, ou que não é uuid: nenhuma); a resposta de `local_na_live` vira local, vazio ou link inválido, e um formato inesperado é erro; até 5 itens e "e mais N". Em `src/lib/live.test.ts` | RF-50, RF-51 |
| TU-14 | Classes: rótulo "Carros › Coupés" (com a mãe) ou só o nome (classe de cima); as classes de cima de uma categoria, na ordem, e as subclasses de uma classe; a mãe de uma subclasse; a busca acha pelo nome da classe sem acento e pelo da mãe, e só com a lista de classes; o formulário leva a classe e devolve `null` sem ela; exportar leva `classe` (formato na versão 2) e importar mantém a classe que existe, levando o local para a categoria dela; `missao` de um arquivo antigo (protótipo, versão 1 ou sem versão) entra como `atividade`, e na versão 2 fica `missao` (#70). Em `src/lib/classes.test.ts`, `src/lib/busca.test.ts`, `src/lib/validacao.test.ts`, `src/lib/importacao.test.ts` e `src/lib/exportacao.test.ts` | RF-60, RF-61, RN-06, RN-08 |
| TU-15 | Categorias em 3 níveis (#79): um local numa subclasse abre o formulário com a mãe em "Classe" e ela em "Subclasse", e volta igual ao banco; sem subclasse, fica na classe · importar: as categorias que saíram (`evento`, `segredo`, `dinheiro`, `wyman`, `animal`) e as classes de Animais (`caca`, `pesca`) vão para onde a migração levou os locais; as classes que mudaram de categoria levam o local junto; com as antigas ainda no banco, fica como veio. Em `src/lib/classes.test.ts`, `src/lib/validacao.test.ts` e `src/lib/importacao.test.ts` | RF-64, RN-06, RN-08 |

### Componente

| ID | Caso | Requisito |
|---|---|---|
| TC-01 | Formulário não envia sem nome e mostra o erro no campo. Em `src/features/locais/locais.test.tsx`, com o salvar (campos arrumados), o erro sem internet (RNF-09), o painel e os pinos | US-04 |
| TC-02 | Sugestões de região listam regiões já usadas (sem repetir, em ordem alfabética) | RF-19 |
| TC-03 | Detalhe mostra "Nada anotado ainda" sem itens; texto com tags aparece como texto; ao abrir, o foco vai para o detalhe | US-05 |
| TC-04 | Caixa "Já peguei" mostra o estado e chama a atualização ao marcar e ao desmarcar; enquanto salva, outro clique espera e a caixa não perde o foco. Em `src/features/locais/locais.test.tsx` | US-10 |
| TC-05 | Confirmação de exclusão mostra o nome do local; o foco começa em "Manter"; "Excluindo…" ignora cliques repetidos; erro deixa tentar de novo. Em `src/features/locais/locais.test.tsx` | US-07 |
| TC-06 | Mapa mostra os créditos (links do gtadb.org e da CC BY 4.0) e os botões Aproximar, Afastar e Ver a ilha inteira | RF-04, RF-05 |
| TC-07 | Entrar: sem login mostra "Entrar"; e-mail vazio ou errado não envia e mostra o erro no campo; com e-mail certo pede o link e explica o próximo passo; "Entrar com GitHub"; logado mostra só "Sair", sem o e-mail nem o usuário do GitHub (a tela vai para a live) | US-02 |
| TC-08 | Pinos dentro do mapa: um por local com posição, com o nome (e "já peguei") para leitores de tela; classe de coletado; o aberto com `aria-current`, sem classe de destaque (#74); tocar, Enter ou Espaço abre o detalhe; o ícone da classe, quando ela tem um, senão o do tipo; as cartas são um ícone solto (sem o círculo), com as cores em atributos do SVG, sem `style` (#72). Em `src/features/locais/locais.test.tsx` | RF-12, RF-13, RF-62 |
| TC-09 | Editar abre o formulário preenchido com o local e salva o que mudou; "Mudar posição" fica pressionado enquanto espera o toque; o aviso de posição vem como status (ou alerta, no erro). Em `src/features/locais/locais.test.tsx` | US-06 |
| TC-10 | Locais sem posição numa seção própria, em ordem alfabética, e fora da contagem do mapa; tocar no item abre o detalhe; o detalhe sem posição avisa e oferece "Posicionar no mapa". Em `src/features/locais/locais.test.tsx` | US-08 |
| TC-11 | Campo de prints: escolher vários, tirar um novo, marcar um que existe para sair; acima de 10, acima de 5 MB ou arquivo que não abre mostram a mensagem no campo. Em `src/features/prints/prints.test.tsx` | US-09 |
| TC-12 | Galeria e tela cheia: miniaturas, anterior e próximo pelos botões, pelas setas e deslizando, Fechar e Esc; carregando e erro | US-09 |
| TC-13 | "Seus dados": exportar avisa o nome do arquivo (ou o erro); a janela "Importar locais" confere o texto colado ou o arquivo, mostra quantos serão criados, repetidos e inválidos, e só importa ao confirmar. Em `src/features/dados/dados.test.tsx` | US-15 |
| TC-14 | Lista: todos os locais em ordem alfabética com a contagem; a busca filtra e diz quantos achou; "Nada com essa busca." e "Limpar busca"; Esc no campo apaga. Em `src/features/locais/locais.test.tsx` | US-11 |
| TC-15 | Filtros: um botão por tipo, na ordem do banco, com o pino do tipo em miniatura (#75), liga e desliga; "Só o que ainda não peguei"; combinados com a busca; "Nada com esses filtros." e o botão de limpar com o texto certo. Em `src/features/locais/locais.test.tsx` | US-12 |
| TC-16 | Progresso: "Já peguei N de M locais (X %)." com a barra (`progress`), singular, 100 % só quando pegou tudo, some sem locais e não muda com a busca. Em `src/features/locais/locais.test.tsx` | US-13 |
| TC-17 | "Na live (OBS)": sem link, explica e cria; com o link, o campo (só leitura) e copiar (sem permissão, seleciona e pede Ctrl+C); qual local está na live e "Tirar da live"; trocar o link; erro ao carregar e tentar de novo; enquanto cria, outro clique espera · "Mostrar na live" no detalhe: só com o link, pressionado quando o local está na live, liga, desliga e avisa (também o erro), entre "Mudar posição" e "Excluir". Em `src/features/obs/obs.test.tsx` e `src/features/locais/locais.test.tsx` | US-17 |
| TC-18 | Sobreposição: o pino em miniatura e tipo · região (#75), nome, até 5 itens e "e mais N", mapinha e créditos (sem posição, nem um nem outro); texto do local como texto; pergunta de novo a cada intervalo (troca de local, aguenta um erro sem sumir, some sem local); chave nova no fragmento; para de perguntar ao fechar; avisos de link trocado, sem chave e sem Supabase. Em `src/features/obs/obs.test.tsx` | US-17 |
| TC-19 | Classe: o campo só aparece para uma categoria com classes, com "Sem classe" e as classes de cima na ordem; salva a escolhida · a lista mostra o nome da classe e a busca acha pela classe e pela mãe · o detalhe mostra "Carros › Coupés" logo depois da categoria · importar mantém a classe que existe (e a categoria dela) · cada ícone das categorias e das classes do banco tem desenho próprio; os que saíram (`paw`, `eye`) viram o círculo de "Outros". Em `src/features/locais/locais.test.tsx` e `src/features/dados/dados.test.tsx` | US-18, US-19 |
| TC-20 | Ícones do jogo (#75, #77): pistola, carro, carro lilás, exclamação, cofre e meditação são soltos, como os das classes da #77 (laboratório, livro, Ahol, saque, salto, Scoop, música e cabide), cada um diferente dos outros, com a cor do desenho e o contorno preto, em atributos (sem `style`); os nomes antigos (`crosshair`, `car`, `banknote`) viram o círculo de "Outros" · o mini pino é o desenho solto ou o círculo na cor do tipo (cor fora do formato vira o cinza), um SVG com `xmlns` que vale sozinho · `urlDoIcone` dá esse SVG como imagem `data:`, guardada por ícone e cor · o filtro, a lista e o detalhe mostram o mini pino (o da classe; senão, o da mãe; senão, o da categoria, #79), com `alt` vazio; o cartão da live, o do tipo que a função devolve. Em `src/features/locais/locais.test.tsx` e `src/features/obs/obs.test.tsx` | US-20 |
| TC-21 | Subclasse (#79): escolher uma classe com subclasses mostra "Subclasse", com "Sem subclasse" e as dela, na ordem; uma classe sem subclasses não mostra; trocar a classe tira a subclasse; salva as duas · Editar um local numa subclasse abre com as duas, e trocar a categoria tira as duas. Em `src/features/locais/locais.test.tsx` | US-21 |

### Políticas do banco

| ID | Caso |
|---|---|
| TB-01 | Usuário A não vê locais de B |
| TB-02 | Usuário A não altera nem exclui locais de B |
| TB-03 | Usuário A não cria print apontando para local de B |
| TB-04 | Usuário A não lê arquivos da pasta de B no Storage |
| TB-05 | Anônimo não lê nada de `locais` e `prints` |
| TB-06 | 11º print do mesmo local é recusado (também num pedido com vários de uma vez) |
| TB-07 | Live, anônimo: não lê `sobreposicoes` nem cria chave; `local_na_live` devolve só nome, tipo, região, itens e posição (nunca pauta, "como chegar" ou ids), `{"local": null}` sem local na live e nulo com chave desconhecida ou trocada |
| TB-08 | Live, logado: cria e troca a própria chave (a antiga para de valer, o local fica); põe na live só um local dele; não escreve a chave, não cria nem apaga a linha direto e não mexe na de outro; excluir o local tira da live e excluir a conta apaga a linha |
| TB-09 | Classes: as 46 de veículos (desde a #79, 6 de cima, 3 delas mães das outras 40), na ordem do jogo; logado só lê, anônimo nem isso; um local aceita uma classe da própria categoria ou nenhuma, e recusa classe de outra categoria, que não existe ou que ficaria de outra categoria ao trocar a categoria; classe em uso não é apagada |
| TB-10 | Categorias e classes (#70, #79): as 10 categorias na ordem, com cores diferentes; Atividades com a cor e a bandeira de antes, Missões com o alvo; o gatilho de `atualizado_em` religado; quantas classes cada categoria tem (Missões 2, Roubos 10, Atividades 33, Exploração 30, Coleções 36, Armas 4, Veículos de destaque 46) e Lojas, Comida e Outros sem nenhuma; as de Armas, na ordem; nenhuma `ordem` repetida entre irmãs; `grupo` vazio em todas; `esporte-pesca` vale em Atividades e não em Exploração; um fliperama vale em Exploração |
| TB-11 | Ícone por classe (#72, #79): `classes.icone` é opcional; as cartas só na mãe (Cartas Colecionáveis), e quantas classes por ícone (13 ícones, um em cada); logado lê e não troca, anônimo continua sem ler `classes`; na live, `local_na_live` devolve o ícone da classe, o da mãe numa subclasse sem ícone, e o da categoria sem nenhum (ou sem classe), com os mesmos campos de antes, e continua chamável por anônimo, como o dono e com `search_path` vazio |
| TB-12 | Ícones do jogo (#75, #79): Armas com a pistola e Veículos de destaque com o carro, soltos; um ícone diferente em cada categoria; os desenhos da #75 nas classes que ficaram no lugar das categorias (exclamação em Eventos aleatórios, cofre em Cofres, carro lilás na mãe dos carros do Wyman); os 5 carros do Wyman como subclasses, na ordem; as categorias antigas fora; um local num carro do Wyman é aceito em Exploração; na live, o Riata com {Exploração, `#0e9b9b`, `carro-lilas`} e a meditação com o ícone da classe |
| TB-13 | Ícones das classes (#77, #79): as classes de cima de Coleções na ordem; Laboratórios de bala-gato em Roubos; os ícones `livro`, `musica`, `salto`, `cabide` (na mãe, Revistas de estilo) e `ahol` (na mãe, Ahol Sniffs Glue); Ponte aérea continua sem; um local no laboratório é aceito em Roubos; na live, o laboratório com {Roubos, `#2f9e66`, `laboratorio`} e, trocado para Saltos acrobáticos, com a rampa |
| TB-14 | Categorias em 3 níveis (#79): a coluna `classes.pai_id` e a chave estrangeira da mãe na mesma categoria; a função do gatilho de dois níveis fora do alcance de `anon` e `authenticated`; as categorias novas e renomeadas, e as que saíram; as classes de cima de Missões, Roubos, Atividades e Exploração, na ordem; as mães e quantas filhas cada uma tem; as filhas de Revistas de estilo · o banco recusa uma neta e uma mãe que vira filha (P0001) e uma mãe de outra categoria (23503) · um local numa mãe e numa subclasse é aceito; mudar uma classe e uma mãe de categoria leva os locais junto · logado lê `pai_id` · na live, sem ícone na classe nem na mãe, o da categoria; numa subclasse sem ícone, o da mãe |

TB-01 a TB-03, TB-05 e TB-06 estão em `supabase/tests/02_politicas.sql`; o TB-04, com o resto das regras dos arquivos (enviar só para locais próprios, mover, apagar, bucket), em `supabase/tests/03_storage.sql`; TB-07 e TB-08, com os privilégios e as funções da live, em `supabase/tests/04_live.sql`. TB-09, com a tabela `classes` e a chave estrangeira composta da classe do local, em `supabase/tests/05_classes.sql`; TB-10, com as categorias e as classes, em `supabase/tests/06_tipos_e_classes.sql`; TB-11, com o ícone por classe e a função da live trocada, em `supabase/tests/07_icone_da_classe.sql`; TB-12, com os tipos e os ícones da migração da #75, em `supabase/tests/08_icones_e_tipos_do_jogo.sql`; TB-13, com as classes e os ícones da migração da #77, em `supabase/tests/09_icones_das_classes.sql`; TB-14, com as categorias em 3 níveis da #79, em `supabase/tests/10_categorias_em_tres_niveis.sql`. Os de TB-09 a TB-13 conferem o banco como a #79 deixou. `supabase/tests/01_estrutura.sql` confere o resto da migração: RLS ligada, privilégios, categorias padrão, restrições (RN-01 a RN-04), gatilhos e exclusões em cascata.

### Ponta a ponta

| ID | Fluxo |
|---|---|
| E2E-01 | Abrir o site → mapa aparece com créditos → aproximar → blocos detalhados carregam (só os visíveis) → ver a ilha inteira. Em `e2e/mapa.spec.ts`, com o teste de teclado e o de celular de 360 px · no celular (360 e 480 px, densidades 1 a 3), o mapa abre no bloco que o `index.html` pré-carrega, baixado uma vez só · no celular, arrastar com um dedo move o mapa e a pinça aproxima (toques de verdade, pelo protocolo do Chromium) · contra o Supabase local, sem login: em `e2e/supabase-local/mapa.spec.ts` |
| E2E-02 | Entrar → Novo local (Esc cancela, atalho N) → tocar no mapa → nome vazio não salva → preencher → salvar → pino aparece e o detalhe abre · sem internet ao salvar, o formulário fica com o que foi digitado. Em `e2e/locais.spec.ts` · contra o Supabase local, entrando pelo link do e-mail: o local fica no banco com o dono certo e volta ao recarregar; outra conta não o vê (RLS). Em `e2e/supabase-local/locais.spec.ts` |
| E2E-03 | Buscar "pistola" → lista e mapa só com o resultado → escolher na lista → o mapa centraliza no local → abrir o print em tela cheia → Voltar devolve o foco ao item · "/" com um local aberto volta para a lista e foca a busca · "Limpar busca". Em `e2e/busca.spec.ts` (US-11) · contra o Supabase local, o print vem do Storage pela URL assinada: em `e2e/supabase-local/busca.spec.ts` |
| E2E-04 | Editar → formulário preenchido → salvar → detalhe e pino mudam, foco volta para Editar · Mudar posição (Esc cancela) → tocar no mapa → o pino vai para lá e só `x`/`y` vão para o banco · sem internet, o pino volta · Excluir → confirmação com o nome (Esc mantém) → confirmar → arquivos da pasta do local, depois o local; o pino some e o foco vai para o mapa · sem internet, a janela avisa e o local fica. Em `e2e/locais.spec.ts` · contra o Supabase local, editando com um print novo: o nome, a posição, a linha do print e o arquivo (WebP de 1920 px) ficam gravados; excluir apaga os três. Em `e2e/supabase-local/locais.spec.ts` |
| E2E-05 | Exportar (o arquivo baixado tem o formato e os caminhos dos prints) → excluir um local → importar o mesmo arquivo → só ele volta · colar o texto do protótipo cria os locais com `a_confirmar`. Em `e2e/dados.spec.ts` (US-15) · contra o Supabase local, o Posto volta ao banco com tudo o que tinha (outro `id`, sem o print): em `e2e/supabase-local/dados.spec.ts` |
| E2E-06 | Entrar → pedir link mágico (PKCE) · Entrar com GitHub · logado → Sair · link expirado abre o aviso. Em `e2e/conta.spec.ts` |
| E2E-07 | Entrar pelo link → fechar e reabrir o navegador → continua logado · sessão vencida se renova ao abrir · app aberto por muito tempo renova antes de vencer · renovação recusada volta ao "Entrar". Em `e2e/sessao.spec.ts` (US-03) |
| E2E-08 | Cada pino com o desenho do tipo: o carro solto, sem o círculo, em Veículos de destaque (#75); o círculo com a cor do tipo em Outros (sem `style` inline) · tocar no pino → detalhe; pino aberto por cima, sem anel (#74); coletado esmaecido (também aberto); Voltar devolve o foco ao pino e Enter abre de novo · escolhendo o ponto do local novo, tocar num pino marca o ponto ali. Em `e2e/locais.spec.ts` (US-05) |
| E2E-09 | + Novo local → Cadastrar sem posição → salvar (`x`/`y` nulos) → detalhe sem pino → Voltar devolve o foco ao item da seção "Sem posição" → Posicionar no mapa → tocar → vira pino e sai da seção · só pelo teclado, Tab chega em "Cadastrar sem posição". Em `e2e/locais.spec.ts` (US-08) |
| E2E-10 | Detalhe → marcar "Já peguei" → a caixa e o pino esmaecem na hora e só `coletado` vai para o banco → na lista, o progresso passa de 0 para 1 de 1 (US-13) → desmarcar volta · sem internet, volta como estava e o detalhe avisa. Em `e2e/locais.spec.ts` (US-10) |
| E2E-11 | Novo local → escolher 2 prints → Salvar → primeiro o local, depois arquivo e linha de cada print → o 4K vira 1920 × 1080 em WebP → miniaturas → tela cheia (a imagem chega com 1920 px), próximo, ← e Esc · Editar: remover um e pôr outro · limite de 10 · print não gravado: o local fica, o arquivo é apagado e o detalhe avisa. Em `e2e/prints.spec.ts` (US-09) |
| E2E-12 | Cada botão do filtro e cada item da lista com o pino em miniatura, uma imagem `data:` que o navegador desenha (a CSP aceita) (#75) · desligar "Veículos de destaque" (o ícone fica apagado) e marcar "Só o que ainda não peguei" tiram os pinos (e os itens da lista); com a busca, nada sobra; "Limpar busca e filtros" volta tudo. Em `e2e/busca.spec.ts` (US-12) |
| E2E-13 | Só pelo teclado (RNF-05), sem login, logado com a lista e com um local aberto: o Tab passa por todo elemento focável da tela, um por um, e cada um mostra o contorno de foco (`:focus-visible`, 2 px ou mais) · Esc fecha "Entrar", "Editar", "Excluir", a tela cheia do print, "Importar" e o "Novo local", e o foco volta para quem abriu (aberto por "Cadastrar sem posição", que some, volta para "+ Novo local"). Em `e2e/teclado.spec.ts` |
| E2E-14 | Créditos do mapa (RF-04) em 13 tamanhos de tela, de 320 × 568 a 1920 × 1080, em pé e deitado: sem login, logado e escolhendo o ponto do local novo, os links do gtadb.org e da CC BY 4.0 ficam inteiros na tela, sem nada por cima e sem encostar nos botões de zoom. Em `e2e/mapa.spec.ts` |
| E2E-15 | Live (US-17): sem link, o detalhe não tem "Mostrar na live" → "Criar link para o OBS" → copiar (o link vai para a área de transferência) → "Mostrar na live" no detalhe (pressionado) → a seção diz qual está na live → a página do OBS, com o link: o cartão com tipo · região, nome, itens, o mapinha (blocos de `/tiles`, o pino com a cor do tipo) e os créditos; trocado o local, o pino do tipo em miniatura ao lado de "Veículos de destaque · Vice City" (#75), fundo transparente → "Trocar link" → "Tirar da live" → o link antigo avisa que foi trocado · a página troca de local sozinha em 5 s, some sem local e avisa do link trocado · em 640 × 240 (o tamanho sugerido no OBS), com nome comprido e 7 itens, o cartão e os créditos cabem inteiros · sem chave, avisa. Em `e2e/obs.spec.ts` · contra o Supabase local: a chave sai do banco, a tabela fica fechada sem login, a função devolve só o que a sobreposição mostra (sem pauta nem "como chegar"), a página pergunta sem o login da conta e trocar o link derruba o antigo: em `e2e/supabase-local/obs.spec.ts` |
| E2E-16 | Classes (US-18, US-21): novo local → categoria Veículos de destaque → aparece "Classe" (só as de cima) → "Carros" → aparece "Subclasse" → "Coupés" → salva → o detalhe mostra "Carros › Coupés" → a lista mostra "Coupés" → buscar "coupe", "carros" e "distintos" → Editar um Retrô abre com Distintos e Retrôs → trocar a categoria tira as duas. Em `e2e/classes.spec.ts` · contra o Supabase local: as 6 classes de cima de Veículos de destaque e as 40 subclasses, a subclasse gravada no banco e a recusa de uma classe de outra categoria; as 10 categorias no formulário, as classes de Missões e de Coleções, Lojas sem classe e um local de Exploração › Máquinas de fliperama › Tenebrae Lux gravado no banco (#79); o pino das Cartas Colecionáveis, herdado da mãe, é o próprio desenho (amarelo com contorno preto, 34 px, sem o círculo), a estrela numa classe sem ícone, e as cartas também no mapinha da live (#72); um carro do Wyman como subclasse de Exploração, gravado com o carro, o pino lilás, e a meditação com o pino próprio, os dois em miniatura na lista (#75); as classes de Roubos, o laboratório (lilás) e a rampa dos Saltos acrobáticos (branca) com o pino próprio, os dois em miniatura na lista (#77): em `e2e/supabase-local/classes.spec.ts` |

## Lighthouse

Meta (RNF-01, RNF-05): **Desempenho ≥ 85 e Acessibilidade ≥ 95** no modo celular do Lighthouse, que imita um celular médio (Moto G Power) em 4G lento e com o processador 4 vezes mais lento. Medir antes de cada versão.

Como medir:

- **Sem login, na produção:** [PageSpeed Insights](https://pagespeed.web.dev/) com o endereço do site, aba *Celular*.
- **Logado, com os seus locais:** no Chrome, *DevTools → Lighthouse*, modo *Navigation*, aparelho *Mobile*, categorias *Performance* e *Accessibility*, *Analyze page load*. Extensões do navegador entram na conta e baixam a nota: use um perfil do Chrome sem extensões.
- A nota de desempenho varia de uma rodada para outra: rode 3 vezes e fique com a do meio.

Resultado da #24 (2026-12-02, v0.6.0): build de produção servido como na Vercel (brotli e os cabeçalhos do `vercel.json`), com um Supabase falso de 60 locais nos 8 tipos; mediana de 5 rodadas.

| Tela | Desempenho | Acessibilidade |
|---|---|---|
| Abertura sem login | 95 | 100 |
| Abertura logado | 92 | 97 |
| Logado: um tipo desligado; detalhe aberto | — | 97 |
| Formulário, "Importar", escolhendo o ponto do local novo, "Entrar" | — | 100 |

Nas telas depois de tocar em algo, o Lighthouse mede só a acessibilidade (modo *Snapshot*).

Resultado da #27 (2026-12-12, v1.0.0), do mesmo jeito: abertura sem login com **95** de desempenho (rodadas de 94 a 95) e **100** de acessibilidade; logado, **93** (de 90 a 94) e **97**. O relatório aponta as mesmas três coisas abaixo.

O que ainda aparece no relatório:

- **Alvos de toque dos pinos** (*Touch targets do not have sufficient size or spacing*): com dezenas de locais, os pinos se encostam com a ilha inteira na tela do celular, e o Lighthouse aponta os que ficam em parte cobertos por outro pino. Cada pino tem 44 px, aproximar o mapa os separa, e todo local também está na lista do painel, com alvo de 44 px. É a exceção "equivalente" do WCAG 2.5.8. Agrupar pinos próximos em zoom baixo resolveria de vez.
- **JavaScript não usado na abertura** (~115 KiB): o formulário, a importação e a tela cheia vêm no mesmo arquivo do resto. Carregar cada um só quando abre é o próximo ganho de desempenho, se a nota cair.
- **CSS que bloqueia a primeira pintura** (~150 ms): a CSP ([ADR-0007](adr/0007-csp-e-cache-na-vercel.md)) não deixa pôr o CSS crítico inline no HTML.

## Checklist manual antes de uma versão

Os itens de aparelho só dá para ver num aparelho de verdade: vão no PR da versão, para o João conferir no preview antes de mesclar. Os outros também são conferidos pelos testes ponta a ponta a cada PR; antes da versão, basta ver que passaram.

- [ ] Abrir no iPhone (Safari) e num Android: pinça, arraste, formulário, câmera/galeria no campo de prints.
- [ ] Abrir no Mac (Safari) e no PC (Chrome).
- [ ] Tirar um print no PS5, passar pro celular e cadastrar um local com ele em menos de 60 s.
- [ ] Navegação só por teclado: Tab chega em tudo, foco visível, Esc fecha modais (E2E-13).
- [ ] Lighthouse no celular: Desempenho ≥ 85, Acessibilidade ≥ 95 ([como medir](#lighthouse)).
- [ ] Créditos do mapa visíveis em todas as larguras (E2E-14).

### Resultado da v1.0.0 (#27, 2026-12-12)

- **Teclado:** virou o E2E-13. Achou um problema, corrigido: cancelar o "Novo local" aberto por "Cadastrar sem posição" deixava o foco perdido no corpo da página, porque o botão que o abriu some; agora o foco vai para "+ Novo local".
- **Créditos:** virou o E2E-14. Achou um problema, corrigido: com 414 px de largura, o "CC BY 4.0" quebrava em duas linhas, e o link virava dois pedaços pequenos; agora não quebra.
- **Lighthouse:** 95 e 100 sem login, 93 e 97 logado ([acima](#lighthouse)).
- **Toque:** arrastar com um dedo e a pinça, emulados no Chromium (360 × 740, tela de toque), funcionam; viraram parte do E2E-01. Não substituem o Safari do iPhone.
- **Campo de prints:** aceita JPEG, PNG e WebP, vários de uma vez, sem `capture`, então o celular oferece a câmera e a galeria.
- **No aparelho** (iPhone, Android, Mac, PC e o print do PS5): o João, no preview do PR da versão.
