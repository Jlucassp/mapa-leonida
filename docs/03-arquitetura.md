# 03 · Arquitetura

## Visão geral

Aplicação de página única (SPA) servida como arquivos estáticos pela Vercel. Os blocos do mapa vão junto com o site, em `public/tiles/`. Login, banco e prints ficam no Supabase. Não existe servidor próprio: as regras de acesso vivem no banco (Row Level Security).

O mapa é aberto ([ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md), US-22): todos veem os locais; o admin (marcado na tabela `admins`) cria, edita e exclui; quem entrou (usuário padrão) marca o próprio "já peguei" e manda sugestões, que só entram no mapa quando o admin aprova.

Uma segunda página, `obs.html`, é a sobreposição para o OBS (US-17, [ADR-0008](adr/0008-sobreposicao-do-obs-com-link-secreto.md)): sem login, ela lê só o local que o João pôs na live, com a chave secreta do link.

```mermaid
flowchart LR
  U[João<br/>PC · Mac · celular] -->|HTTPS| V[Vercel<br/>site estático + blocos do mapa]
  U -->|supabase-js| SA[Supabase Auth<br/>link mágico · GitHub]
  U -->|supabase-js| DB[(Supabase Postgres<br/>locais · categorias · classes · prints<br/>pautas · encontrados · sugestões)]
  U -->|upload / URL assinada| ST[Supabase Storage<br/>buckets prints e sugestoes]
  DB -. RLS por papel: visitante, usuário, admin .- SA
  ST -. RLS: prints públicos, sugestões privadas .- SA
  O[OBS<br/>fonte de navegador · obs.html] -->|chave do link · a cada 5 s| DB
```

## Contêineres

| Contêiner | Responsabilidade | Tecnologia |
|---|---|---|
| Front-end | Interface, mapa, formulários, cache de dados | React 19, TypeScript, Vite, Leaflet |
| Blocos do mapa | Imagens do mapa por nível de zoom | WebP 2048 px em `public/tiles/{nível}/{col}_{lin}.webp` |
| Auth | Contas e sessões | Supabase Auth |
| Banco | Locais, categorias e classes, metadados de prints; pautas (só do admin), "já peguei" (de cada conta), sugestões | Postgres com RLS |
| Storage | Arquivos dos prints e dos prints das sugestões | Bucket `prints` (leitura para todos, por URL assinada; escrita do admin) e bucket privado `sugestoes` (autor e admin) |
| CI/CD | Lint, testes, build e deploy | GitHub Actions + integração Vercel |

## Organização do código

Organização por funcionalidade (feature folders). Cada pasta de `features/` tem seus componentes, hooks e testes.

```text
src/
  main.tsx             # ponto de entrada: estilos globais e montagem do React
  obs.tsx              # ponto de entrada da sobreposição do OBS (obs.html): cliente anônimo, sem sessão
  app/                 # App.tsx (providers: consultas e sessão) e TelaPrincipal.tsx (barra lateral, mapa, botão flutuante, formulário)
  features/
    barra/             # US-23: a barra lateral (BarraLateral; gaveta no celular, useEhCelular), a coluna das categorias com os ícones (iconesDaBarra.ts, os desenhos do João em SVG), as vistas das classes (NavegacaoPorClasses, vista.ts) e o rodapé com o "Menu" (RodapeDaBarra)
    areas/             # US-25: a área dos locais no mapa (CamadaAreas, embaixo dos pinos; estilo.ts), o desenho enquanto se edita (DesenhoDaArea) e a faixa do modo "Área" (EdicaoDaArea)
    mapa/              # MapaLeonida (com o modo de escolher o ponto e o de desenhar a área), camada de blocos (blocos.ts, camadaBlocos.ts), controles, créditos, movimento.ts (zoom ao centralizar, prefers-reduced-motion)
    locais/            # api.ts (Supabase), consultas.ts (TanStack Query), formulário, o cartão do local (CartaoDoLocal; CartaoNoMapa o põe num popup do Leaflet; IconeDaAcao, os ícones dos botões; Caracteristicas, as linhas "título ….. valor"), o campo "Características" do formulário (CampoDeCaracteristicas), o miolo da barra (PainelLocais: busca, progresso e lista), lista (ListaDeLocais), pinos (CamadaPinos, pino.ts, desenhos.ts), o pino em miniatura (IconeDoTipo)
    prints/            # comprimir.ts (reduz no navegador), api.ts (Storage e tabela), consultas.ts, campo do formulário, a capa do cartão (CapaDosPrints), tela cheia
    filtros/           # campo de busca e o atalho "/"
    conta/             # login, sessão, botão sair; papel.ts: visitante, usuário padrão ou admin (eh_admin)
    sugestoes/         # US-22: api.ts (enviar, aprovar, recusar), dados.ts (o JSON da sugestão e o antes e depois), "Ver sugestões" no rodapé da barra, "Relatar problema"
    dados/             # a janela "Exportar e importar" (pelo "Menu"): exportar (baixa o JSON) e a janela "Importar locais"
    obs/               # live: a janela "Na live (OBS)" (pelo "Menu"), "Mostrar na live" no cartão do local, e a página da sobreposição (cartão e mapinha)
  lib/
    supabase.ts        # cliente único
    coordenadas.ts     # normalizado <-> Leaflet (ADR-0004), e o raio da área em metros
    areas.ts           # a área do local (US-25): lê o formato do banco, descreve e guarda o rascunho do modo "Área"
    caracteristicas.ts # as características do local (US-28): lê o formato do banco, os textos (busca), os títulos já usados, os ícones das etiquetas e o formulário
    busca.ts           # busca sem acento e sem maiúsculas (nome, região, itens, detalhes, pauta, classe, características) e os filtros (o que está escondido, por chave de classe ou de categoria)
    classes.ts         # classes da categoria e subclasses: rótulo ("Carros › Coupés"), mãe e listas do formulário
    validacao.ts       # esquemas zod
    exportacao.ts      # monta o JSON do backup (formato em docs/04)
    importacao.ts      # lê o JSON do app ou do protótipo e tira os repetidos
    live.ts            # link da live, chave do fragmento e a resposta de local_na_live
  types/               # database.ts: tipos gerados do banco (npm run db:types; não editar à mão)
  styles/              # global.css: fontes, cores (variáveis CSS), tema escuro; janela.module.css: janelas e formulários; obs.css: a sobreposição (fundo transparente)
  test/                # setup.ts: preparação comum dos testes (Vitest)
e2e/                   # testes ponta a ponta (Playwright), com o Supabase falso
  supabase-local/      # os fluxos principais contra o Supabase local (npm run test:e2e:supabase)
supabase/
  config.jsonc         # configuração do Supabase local (gerada pela CLI)
  migrations/          # SQL versionado (tabelas, RLS, seeds)
  tests/               # testes das políticas de acesso (pgTAP)
public/tiles/          # blocos do mapa (CC BY 4.0, ver ATTRIBUTION.md)
tools/tiles/           # script que gera os blocos a partir do gtadb.org
prototype/             # protótipo original (referência, não é mantido)
```

## Bibliotecas

| Necessidade | Escolha | Por quê |
|---|---|---|
| Mapa | `leaflet` + `react-leaflet` | Maduro, leve, `CRS.Simple` serve para imagens que não são o globo terrestre |
| Dados do servidor | `@tanstack/react-query` | Cache, recarga, atualização otimista. Os locais ficam na chave `['locais', id do usuário]`: trocar de conta não mostra os do outro, e o local criado entra no cache sem recarregar a lista. Editar, mudar a posição e "Já peguei" são otimistas: o pino e o cartão mudam na hora e voltam como estavam se o banco recusar. No "Já peguei", a tela guarda também o valor pedido até o banco responder, para a caixa não piscar de volta antes do cache mudar |
| Formulários | `react-hook-form` + `zod` (`zod/mini`) | Validação tipada, a mesma regra no form e nos testes (`lib/validacao.ts`). O `zod/mini` faz a mesma validação com funções soltas e pesa uns 17 kB (gzip) a menos no app |
| Supabase | `@supabase/supabase-js` | Cliente oficial |
| CLI do Supabase | `supabase` (dependência de desenvolvimento, `npx supabase`) | Banco local com Docker, testes pgTAP e geração dos tipos; a mesma versão para o João, o Claude e o CI |
| Compressão de imagem | Própria, em `features/prints/comprimir.ts`: `createImageBitmap` lê, um `canvas` redesenha com o lado maior até 1920 px e `toBlob` gera WebP (JPEG no Safari, que não gera WebP no canvas) | Reduz o print antes do upload (RF-23) sem dependência. A `browser-image-compression`, prevista antes, pesa 863 KB no pacote e, por padrão, o web worker dela baixa o próprio código do `cdn.jsdelivr.net`, o que vai contra a CSP do M6 |
| Busca | Implementação própria em `lib/busca.ts` | Poucos milhares de locais cabem em memória |
| Estilos | CSS puro: variáveis em `styles/global.css` e CSS Modules (`*.module.css`) por componente | Nativo do Vite, sem dependência; classes com escopo local |
| Fontes | `@fontsource-variable/rubik`, `@fontsource-variable/inter` e `@fontsource-variable/oswald` (a condensada dos títulos da barra lateral, #81; licença OFL) | Servidas pelo próprio site: nada de Google Fonts, e a CSP do M6 fica restrita ao nosso domínio e ao Supabase |
| Lint | ESLint 9 + `typescript-eslint`, `react`, `react-hooks`, `jsx-a11y` | Pega `any`, `console.log`, `dangerouslySetInnerHTML` e problemas de acessibilidade. ESLint 10 ainda não é aceito pelo `eslint-plugin-jsx-a11y` |
| Formatação | Prettier (sem ponto e vírgula, aspas simples, 100 colunas) | `npm run lint` confere e `npm run format` corrige. Não formata Markdown (tabelas alinhadas à mão) nem o protótipo |
| Testes | Vitest + jsdom + Testing Library + `jest-dom`; Playwright | Detalhes em [06-testes.md](06-testes.md#configuração) |
| TypeScript | 6.0 (não 7.0) | O 7.0 não tem mais a API em JavaScript que o `typescript-eslint` usa (aceita só `< 6.1`). Subir quando ele suportar |

## Mapa: como os blocos funcionam

- O "mundo" é o nível 5: **18432 × 22528 px**, cerca de 1 px por metro do jogo.
- Níveis 1 a 6, cada um com metade da resolução do seguinte, em blocos de 2048 px. O nível 6 (0,5 m por pixel) é o mais detalhado que a fonte tem.
- Leaflet com `CRS.Simple`: o nível 5 corresponde ao zoom 0; os níveis menores são zooms negativos. O mapa vai do zoom −6 (ilha inteira num celular) ao +3; do +2 em diante ele amplia o nível 6.
- Uma camada própria (`CamadaBlocos`, sobre o `GridLayer`) monta cada bloco no tamanho real, porque os da borda são menores que 2048 px, e em tela de alta densidade carrega o nível seguinte ([ADR-0006](adr/0006-camada-de-blocos-propria.md)).
- Visão inicial e botão "ver a ilha inteira": o retângulo `ILHA` de `lib/coordenadas.ts`. O arraste fica limitado ao mundo.
- Se um bloco não carrega, aparece o fundo do mapa, na cor do mar (`#2f90b0`).
- No celular (tela de até 480 px), o mapa sempre abre no bloco do nível 1, a ilha inteira. O `index.html` já pede esse bloco (`<link rel="preload">`), e ele baixa junto com o JavaScript, não depois. Sem `fetchpriority="high"`: com prioridade alta, ele disputava a banda com o JavaScript e o mapa demorava mais para aparecer (medido no Lighthouse, [06-testes.md](06-testes.md#lighthouse)).
- O navegador guarda os blocos por 1 ano sem perguntar de novo (`Cache-Control: immutable`, no `vercel.json`). O endereço de cada um termina em `?v=` com `VERSAO_DOS_BLOCOS` (`features/mapa/blocos.ts`): ao regerar os blocos, o número sobe e o navegador busca os novos ([ADR-0007](adr/0007-csp-e-cache-na-vercel.md)).
- **O cartão do local** (US-24, #82) é um `Popup` do Leaflet criado à mão (`CartaoNoMapa`), sem o fechar, o pan e o Esc dele: o app cuida disso. O React desenha o cartão num portal, numa `div` dentro do popup. Essa `div` para a propagação do clique: sem isso, um botão que some com o clique (o "Mudar posição", que esconde o cartão) chegava ao mapa já fora da página, e o Leaflet o tomava por um toque no mapa. O mapa anda só o necessário para o cartão caber e desvia do que fica por cima dele (créditos, controles, botão flutuante), marcados com `data-cartao-desvia`. Perto do alto do mundo, onde o `maxBounds` não deixa subir, ele aproxima o zoom.
- **As áreas** (US-25, #83) são `Circle` e `Polygon` do Leaflet, no `overlayPane`, que fica embaixo dos pinos (`markerPane`). O Leaflet as desenha em SVG, com a cor e o tracejado em atributos (`stroke`, `fill`, `stroke-dasharray`), não em `style`: a CSP aceita. Não pegam toque (`interactive: false`). No `CRS.Simple`, o raio do `L.Circle` é em unidades do mapa, os pixels do nível 5 (≈ 1 m): o raio normalizado vezes a largura do mundo. O react-leaflet só passa `pathOptions` depois de criar o desenho (`setStyle`, que não mexe na classe nem no toque), então o estilo também vai como opção de criação. Ao abrir o modo "Área", o mapa enquadra o desenho abaixo da faixa, se ele estiver pequeno demais na tela ou fora dela.
- Detalhes da origem e da geração em [ADR-0003](adr/0003-blocos-do-mapa-gtadb.md) e [`tools/tiles/`](../tools/tiles/).

## Fluxos principais

### Cadastrar local com print

```mermaid
sequenceDiagram
  actor J as João
  participant UI as Front-end
  participant DB as Postgres
  participant ST as Storage
  J->>UI: "+ Novo local" e toca no mapa
  UI->>UI: converte ponto Leaflet em x,y normalizados
  J->>UI: preenche formulário e escolhe prints
  UI->>UI: reduz cada print ao escolher (canvas, 1920 px, WebP)
  J->>UI: Salvar
  UI->>UI: valida (zod)
  UI->>DB: insert em locais (RLS: só o admin; confere owner_id)
  DB-->>UI: local criado (id)
  opt pauta ou "Já peguei"
    UI->>DB: upsert em pautas / encontrados
  end
  loop cada print, um de cada vez
    UI->>ST: upload em prints/{owner_id do local}/{local_id}/{uuid}.webp
    UI->>DB: insert em prints (caminho, largura, altura, ordem)
  end
  UI-->>J: pino aparece e o cartão abre em cima dele
```

Este é o caminho do admin. O `owner_id` não sai do front-end no cadastro: o banco preenche com `auth.uid()` e a política confere. Os prints ficam sempre na pasta do dono do local (quem o criou), mesmo se outro admin enviar.

- **Nada sai antes do "Salvar".** Os prints são reduzidos ao escolher (para mostrar a miniatura e os avisos de limite na hora), mas só sobem depois que o local está salvo.
- **Um print que falha não desfaz o local.** O formulário fecha e o cartão do local avisa quantos não foram. Se o arquivo subiu e a linha foi recusada (o 11º print, por exemplo), o arquivo é apagado, para não ficar órfão.
- **No "Editar",** os prints marcados para sair são removidos antes dos novos subirem (abre vaga dentro do limite de 10), cada um apagando o arquivo antes da linha, como ao excluir o local.
- **Para ver:** a lista vem de `prints` e cada caminho ganha uma URL assinada de 1 hora (o bucket é privado). A consulta (`['prints', id do local]`) fica fresca por 50 minutos, então reabrir o mesmo local nesse tempo usa as mesmas URLs e o cache do navegador.

### Excluir local

```mermaid
sequenceDiagram
  actor J as João
  participant UI as Front-end
  participant ST as Storage
  participant DB as Postgres
  J->>UI: Excluir e confirma
  UI->>ST: lista prints/{user_id}/{local_id}/
  opt tem arquivos
    UI->>ST: apaga os arquivos
  end
  UI->>DB: delete em locais (RLS; linhas de prints em cascata)
  UI-->>J: o pino some e a barra avisa
```

Arquivos antes do local (RN-05, [04-modelo-de-dados.md](04-modelo-de-dados.md#storage)): se algo falhar, o local continua no mapa e dá para tentar de novo.

### Abrir o app

```mermaid
sequenceDiagram
  actor J as João
  participant UI as Front-end
  participant A as Auth
  participant DB as Postgres
  J->>UI: abre o site
  UI->>UI: desenha o mapa (blocos estáticos)
  UI->>DB: select locais + categorias + classes (todos, com ou sem login)
  UI->>A: recupera sessão
  opt logado
    UI->>DB: eh_admin() e select encontrados (o "já peguei" da conta)
    opt admin
      UI->>DB: select pautas
    end
  end
  UI-->>J: pinos; botões conforme o papel
```

Sem login, o mapa mostra os locais e o cartão de cada um (sem pauta nem "Encontrado") e o botão "Entrar". O app junta o local, o "já peguei" e a pauta (`juntarLocais`); enquanto `eh_admin()` não responde, quem entrou é tratado como usuário padrão (nenhum botão do admin aparece antes da hora).

### Sugerir e aprovar (US-22)

```mermaid
sequenceDiagram
  actor U as Usuário padrão
  actor A as Admin
  participant UI as Front-end
  participant DB as Postgres
  participant ST as Storage
  U->>UI: "Sugerir local novo" (toca no mapa) ou "Sugerir mudança"
  UI->>DB: insert em sugestoes (tipo, dados em JSON)
  loop cada print novo
    UI->>ST: upload em sugestoes/{autor}/{sugestão}/{uuid}.webp
    UI->>DB: insert em prints_sugeridos
  end
  A->>UI: "Sugestões" → abre uma → Aprovar (ou "Ajustar e aprovar")
  UI->>DB: insert ou update em locais
  UI->>DB: update sugestoes set situacao = 'aprovada', local_id
  loop cada print da sugestão
    UI->>ST: baixa de sugestoes/… e envia para prints/{owner_id do local}/{local_id}/…
    UI->>DB: insert em prints; delete em prints_sugeridos (e o arquivo)
  end
```

- "Relatar problema" grava só o texto (`tipo = 'problema'`); o admin marca como resolvido.
- Recusar apaga os arquivos da sugestão e depois a sugestão (os `prints_sugeridos` saem em cascata). Se os arquivos não saírem, a sugestão fica e dá para tentar de novo.
- A mudança mostra ao admin o antes (o local de agora) e o depois (a sugestão) de cada campo. Não mexe na posição; prints novos entram depois dos que o local já tem.

### Mostrar um local na live

```mermaid
sequenceDiagram
  actor J as João
  participant UI as App
  participant DB as Postgres
  participant O as OBS (obs.html)
  J->>UI: "Criar link para o OBS"
  UI->>DB: nova_chave_da_live()
  DB-->>UI: chave (o banco sorteia)
  J->>O: cola /obs.html#chave=… numa fonte de navegador
  J->>UI: "Mostrar na live" num local
  UI->>DB: update sobreposicoes set local_id (RLS: só local dele)
  loop a cada 5 s
    O->>DB: local_na_live(chave), sem login
    DB-->>O: nome, tipo, região, itens, x/y (nada mais)
  end
  O-->>J: o cartão na live (ou vazio, ou "link trocado")
```

A chave vai no fragmento (`#`): o navegador não a manda para a Vercel nem em `Referer`. "Trocar link" sorteia outra chave, e o link antigo passa a receber `null` ([04-modelo-de-dados.md](04-modelo-de-dados.md#sobreposição-do-obs-live)).

## Segurança

- Só a chave pública (`anon` ou *publishable*) vai para o front-end; a `service_role` (ou *secret*) nunca sai do painel do Supabase. Sem as variáveis, o app roda sem login (`lib/supabase.ts` devolve `null`).
- Login no fluxo **PKCE**: a volta do GitHub ou do link mágico traz um código de uso único, trocado pela sessão com uma chave guardada neste navegador. Por isso o link mágico precisa ser aberto no mesmo navegador em que foi pedido. A sessão fica salva no navegador (US-03) e dura até a pessoa clicar em "Sair": o token de acesso vale 1 hora e é renovado em segundo plano com o app aberto; ao reabrir, uma sessão vencida é renovada com o refresh token salvo. Se o Supabase recusar a renovação (sessão encerrada), o app volta ao "Entrar".
- RLS ligada em todas as tabelas e nos buckets `prints` e `sugestoes` (detalhes em [04-modelo-de-dados.md](04-modelo-de-dados.md)).
- Sem login, saem do banco os locais, os prints, as categorias e as classes ([ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md)) e, pela função `local_na_live`, com a chave secreta do link, o local que o admin pôs na live ([ADR-0008](adr/0008-sobreposicao-do-obs-com-link-secreto.md)). Nunca saem sem login a pauta, as sugestões e os prints delas, o "já peguei" de alguém e a lista de admins. A página do OBS usa um cliente do Supabase sem sessão: não lê nem grava o login do navegador.
- O admin é marcado no banco (tabela `admins`, pelo SQL Editor); o app só pergunta `eh_admin()`, que responde sobre quem pergunta. O e-mail do admin não vai para o código.
- React escapa texto por padrão; proibido `dangerouslySetInnerHTML`.
- Prints servidos por URL assinada de curta duração, porque o bucket é privado.
- Cabeçalhos de segurança na Vercel (`vercel.json`, [ADR-0007](adr/0007-csp-e-cache-na-vercel.md)):
  - **CSP** restrita ao próprio domínio e ao Supabase (`https://*.supabase.co`, para os dados e os prints), sem `'unsafe-inline'` nem `'unsafe-eval'`. Imagens aceitam também `data:` (do CSS do Leaflet) e `blob:` (a miniatura do print antes de enviar). Por isso o código não usa `style="…"` em HTML montado como texto (a cor do pino entra por `pintarPino`, pelo CSSOM), `<style>` inline, `eval` nem `new Function`.
  - `X-Content-Type-Options: nosniff` e `Referrer-Policy: strict-origin-when-cross-origin`.
  - Os testes ponta a ponta rodam no build de produção com essa CSP e falham se ela bloquear algo ([06-testes.md](06-testes.md#configuração)).

## Decisões registradas

| ADR | Decisão |
|---|---|
| [0001](adr/0001-stack.md) | React + TypeScript + Vite + Supabase + Vercel |
| [0002](adr/0002-leaflet-crs-simple.md) | Leaflet com `CRS.Simple` em vez de visualizador próprio |
| [0003](adr/0003-blocos-do-mapa-gtadb.md) | Blocos do mapa a partir do gtadb.org (CC BY 4.0) |
| [0004](adr/0004-coordenadas-normalizadas.md) | Coordenadas normalizadas de 0 a 1 |
| [0005](adr/0005-seguranca-rls.md) | Autorização no banco com RLS, sem back-end próprio |
| [0006](adr/0006-camada-de-blocos-propria.md) | Camada de blocos própria sobre o `GridLayer` (blocos da borda e telas de alta densidade) |
| [0007](adr/0007-csp-e-cache-na-vercel.md) | CSP estrita (só o próprio site e o Supabase) e cache imutável dos blocos e do build na Vercel |
| [0008](adr/0008-sobreposicao-do-obs-com-link-secreto.md) | Sobreposição do OBS com link secreto: o app escolhe o local; a página lê só ele, sem login |
| [0009](adr/0009-mapa-aberto-admin-e-sugestoes.md) | Mapa aberto: leitura pública, admin marcado no banco, pauta só do admin, "já peguei" de cada conta e sugestões com aprovação |
