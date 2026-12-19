# 04 · Modelo de dados

## Diagrama

```mermaid
erDiagram
  AUTH_USERS ||--o{ LOCAIS : "dono"
  CATEGORIAS ||--o{ LOCAIS : "categoria"
  CATEGORIAS ||--o{ CLASSES : "divide"
  CLASSES |o--o{ CLASSES : "subclasse"
  CLASSES |o--o{ LOCAIS : "classe"
  LOCAIS ||--o{ PRINTS : "tem"
  AUTH_USERS ||--o{ PRINTS : "dono"
  AUTH_USERS ||--o| SOBREPOSICOES : "dono"
  LOCAIS |o--o{ SOBREPOSICOES : "na live"
  AUTH_USERS ||--o| ADMINS : "é admin"
  LOCAIS ||--o| PAUTAS : "pauta"
  AUTH_USERS ||--o{ ENCONTRADOS : "já peguei"
  LOCAIS ||--o{ ENCONTRADOS : "pego por"
  AUTH_USERS ||--o{ SUGESTOES : "autor"
  LOCAIS |o--o{ SUGESTOES : "sobre"
  SUGESTOES ||--o{ PRINTS_SUGERIDOS : "tem"
  SEQUENCIAS ||--|{ ETAPAS : "em ordem"
  LOCAIS ||--o{ ETAPAS : "é etapa"

  CATEGORIAS {
    text id PK "arma, veiculo..."
    text nome
    text cor "hex"
    text icone "nome do ícone"
    int ordem
  }
  CLASSES {
    text id PK "carros, coupe..."
    text categoria_id FK "a categoria da classe"
    text pai_id FK "a classe-mãe, ou nulo"
    text grupo "título de seção na barra lateral (US-23), ou nulo"
    text nome
    int ordem
    text icone "nulo: o da mãe ou o da categoria"
  }
  LOCAIS {
    uuid id PK
    uuid owner_id FK
    text nome
    text categoria_id FK
    text classe_id FK "nula, ou da mesma categoria"
    text regiao
    text_array itens
    text detalhes
    text status "confirmado | a_confirmar"
    float8 x "0..1 ou nulo"
    float8 y "0..1 ou nulo"
    jsonb area "círculo ou região (US-25), ou nulo"
    jsonb caracteristicas "lista de título e valor (US-28)"
    timestamptz criado_em
    timestamptz atualizado_em
  }
  PRINTS {
    uuid id PK
    uuid local_id FK
    uuid owner_id FK
    text caminho "{owner_id}/{local_id}/{arquivo} no bucket prints"
    int largura
    int altura
    int ordem
    timestamptz criado_em
  }
  SOBREPOSICOES {
    uuid owner_id PK "um por usuário"
    uuid chave "segredo do link do OBS"
    uuid local_id FK "o local na live, ou nulo"
    timestamptz atualizado_em
  }
  ADMINS {
    uuid user_id PK "marcado no SQL Editor"
    timestamptz criado_em
  }
  PAUTAS {
    uuid local_id PK "uma por local"
    text texto "até 2000"
    timestamptz atualizado_em
  }
  ENCONTRADOS {
    uuid user_id PK "o já peguei de cada conta"
    uuid local_id PK
    timestamptz criado_em
  }
  SUGESTOES {
    uuid id PK
    uuid autor_id FK
    text tipo "novo | mudanca | problema"
    uuid local_id FK "a mudança, o problema ou o local criado"
    jsonb dados "os campos do local"
    text texto "o problema, até 500"
    text situacao "aguardando | aprovada | resolvida"
    timestamptz criado_em
    timestamptz atualizado_em
  }
  PRINTS_SUGERIDOS {
    uuid id PK
    uuid sugestao_id FK
    uuid autor_id FK
    text caminho "{autor}/{sugestao}/{arquivo} no bucket sugestoes"
    int largura
    int altura
    int ordem
    timestamptz criado_em
  }
  SEQUENCIAS {
    uuid id PK
    text nome "único, sem olhar a caixa"
    timestamptz criado_em
    timestamptz atualizado_em
  }
  ETAPAS {
    uuid sequencia_id PK
    uuid local_id PK
    int ordem "0, 1, 2..."
    timestamptz criado_em
  }
```

## Migração e o que o banco garante

O SQL oficial é [`supabase/migrations/20261201124913_inicial.sql`](../supabase/migrations/20261201124913_inicial.sql), mais as migrações que vieram depois na mesma pasta (o bucket dos prints, a live, as classes, o mapa aberto com as sugestões, as áreas, as etapas e as características); os tipos TypeScript saem dele (`npm run db:types` → `src/types/database.ts`). Toda mudança no banco é uma migração nova, nunca edição de uma já aplicada.

| Regra | Onde | Requisito |
|---|---|---|
| Nome obrigatório, sem ser só espaços, até 120 caracteres | `check` em `locais.nome` | RN-03 |
| Até 50 itens; cada item com 1 a 120 caracteres | `check` + função `itens_validos` | RN-03 |
| `x` e `y` entre 0 e 1, os dois ou nenhum | `check` em `locais` | RN-01, RN-02 |
| Situação `confirmado` ou `a_confirmar` | `check` em `locais.status` | RN-07 |
| Área: `{"tipo":"circulo","raio":…}` (raio maior que 0 e até 0.2) ou `{"tipo":"regiao","pontos":[[x,y],…]}` (3 a 100 pontos, cada um com `x` e `y` de 0 a 1), sem outras chaves; só com posição (tirar a posição de um local com área é recusado) | `check` com a função `area_valida`; `check` `locais_area_com_posicao` | RF-77, ADR-0004 |
| Características: uma lista de até 10 linhas, cada uma `{"titulo","tipo":"texto","texto"}` ou `{"titulo","tipo":"etiquetas","etiquetas":[{"nome","icone"},…]}` (título de 1 a 40 caracteres, texto de 1 a 120, de 1 a 10 etiquetas de 1 a 40, o ícone nulo ou um nome de desenho), sem outras chaves; padrão `[]` | `check` com a função `caracteristicas_validas` | RF-82 |
| Categoria precisa existir; padrão `outro` | chave estrangeira para `categorias` | RN-06 |
| 11 categorias padrão (as do jogo desde a #79, mais Pessoal na #93) | `insert`, `update` e `delete` nas migrações | RN-06 |
| Classe opcional, e só uma da categoria do local (trocar a categoria sem tirar a classe é recusado) | chave estrangeira composta `(categoria_id, classe_id)` para `classes (categoria_id, id)` | RN-08 |
| A subclasse é da categoria da mãe; no máximo dois níveis | chave estrangeira `(categoria_id, pai_id)` para `classes (categoria_id, id)`; gatilho `classes_dois_niveis` | RN-08 |
| Mudar uma classe de categoria leva junto os locais e as subclasses | `on update cascade` nas duas chaves estrangeiras | RN-08 |
| As classes: 191 (71 de cima, 120 subclasses): Pessoal 2, Missões 2, Roubos 22, Atividades 33, Exploração 31, Coleções 36, Armas 7, Veículos de destaque 46, Estilo 6, Comidas e Bebidas 6 | `insert` e `update` nas migrações das classes | US-18 a US-21 |
| `atualizado_em` muda sozinho a cada alteração | gatilho `locais_atualizado_em` | — |
| Até 10 prints por local, inclusive em envios simultâneos ou em lote | gatilho `prints_limite` (trava o local antes de contar) | RN-04 |
| Caminho do print = `{owner_id}/{local_id}/{arquivo}`, sem o nome do bucket; o `owner_id` do print é o do local | `check` em `prints.caminho`; política `prints: admin envia` | ADR-0005, ADR-0009 |
| Excluir local exclui as linhas dos prints; excluir a conta exclui tudo dela | `on delete cascade` | RN-05 |
| Uma sobreposição do OBS por usuário; a chave é única | chave primária `owner_id`; `unique` em `chave` | RF-51 |
| Excluir o local que está na live só tira da live | `on delete set null` em `sobreposicoes.local_id` | RF-51 |
| Pauta com texto (sem ser só espaços), até 2000 caracteres; uma por local | `check` e chave primária em `pautas` | RN-03 |
| Um "já peguei" por conta e local | chave primária `(user_id, local_id)` em `encontrados` | RF-26 |
| Sugestão: local novo com `dados` e sem local; mudança com local e `dados`; problema com local e `texto` (até 500); `dados` é um objeto de até 20 000 bytes | `check` em `sugestoes` | RN-09 |
| Situação: `aguardando`; `aprovada` (local novo e mudança, com o local); `resolvida` (problema) | `check` em `sugestoes` | RN-09 |
| Até 20 sugestões aguardando por autor; até 10 prints por sugestão | gatilhos `sugestoes_limite` e `prints_sugeridos_limite` (travam antes de contar) | RN-09 |
| Excluir o local exclui a pauta, os "já peguei" e as sugestões sobre ele; excluir a sugestão exclui as linhas dos prints dela | `on delete cascade` | RN-05, RN-09 |
| Sequência com nome (sem ser só espaços, até 120 caracteres), sem repetir o nome (nem com outra caixa ou espaços nas pontas) | `check` e índice único `sequencias_nome_unico` em `lower(btrim(nome))` | RF-81 |
| Um local entra uma vez em cada sequência; a ordem não é negativa | chave primária `(sequencia_id, local_id)` e `check` em `etapas.ordem` | RF-80 |
| Excluir o local tira ele das sequências; a sequência que fica sem etapas some; excluir a sequência exclui as etapas | `on delete cascade` e gatilho `etapas_sequencia_vazia` | RF-81 |

As funções da migração fixam `search_path = ''` (proteção recomendada pelo Supabase contra troca de esquema).

## Políticas de acesso (RLS)

RLS ligada nas doze tabelas (ADR-0005, [ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md)). Nas políticas, `(select auth.uid())` em vez de `auth.uid()`: o Postgres calcula uma vez por consulta, não por linha.

O mapa é aberto (US-22): há três papéis. **Visitante** (sem login) só lê o mapa; **usuário padrão** (logado) também marca o próprio "já peguei" e manda sugestões; **admin** (o `user_id` dele está em `admins`) cria, edita e exclui locais e prints, lê e grava as pautas, decide as sugestões e usa a live. `eh_admin()` é `security definer`: responde se quem pergunta está em `admins`, sem abrir a tabela.

| Tabela | Política | Quem | O que permite |
|---|---|---|---|
| `admins` | (nenhuma) | ninguém pela API | nada: nem ler (só `eh_admin()`, sobre quem pergunta). O João se marca no SQL Editor ([10-setup.md](10-setup.md)) |
| `categorias` | `categorias: leitura para todos` | todos | só ler |
| `classes` | `classes: leitura para todos` | todos | só ler |
| `locais` | `locais: todos veem` | todos | ler |
| `locais` | `locais: admin cria` / `admin altera` / `admin exclui` | admin | criar (com `owner_id` dele), alterar (sem mudar o dono nem o id) e excluir qualquer local |
| `prints` | `prints: todos veem` | todos | ler |
| `prints` | `prints: admin envia` / `admin altera` / `admin apaga` | admin | criar a linha (com o `owner_id` do local), mudar só a `ordem` e apagar |
| `pautas` | `pautas: só o admin` | admin | tudo |
| `encontrados` | `encontrados: cada um os seus` | logado | ler, marcar e desmarcar os dele |
| `sugestoes` | `sugestoes: autor e admin veem` | logado | o autor lê as dele; o admin, todas |
| `sugestoes` | `sugestoes: quem entrou envia` | logado | criar, como autor, aguardando (só `id`, `tipo`, `local_id`, `dados` e `texto`) |
| `sugestoes` | `sugestoes: admin decide` / `admin recusa` | admin | mudar só `situacao` e `local_id` (aprovar, resolver); excluir (recusar) |
| `prints_sugeridos` | `autor e admin veem` / `autor envia` / `admin apaga` | logado / autor / admin | ler; o autor envia para a própria sugestão aguardando (não num problema); o admin apaga |
| `sequencias` | `sequencias: todos veem` / `admin cria` / `admin altera` / `admin exclui` | todos / admin | ler; o admin cria (só o `nome`; o id vem do banco), renomeia e exclui |
| `etapas` | `etapas: todos veem` / `admin cria` / `admin altera` / `admin exclui` | todos / admin | ler; o admin põe, muda a ordem (o app regrava a sequência inteira com `upsert`) e tira |
| `sobreposicoes` | `sobreposicoes: admin lê e troca o local` | admin | ler a linha dele e trocar o `local_id` para qualquer local ou nenhum (só essa coluna; detalhes [abaixo](#sobreposição-do-obs-live)) |

Além da RLS:

- **Anônimo (sem login) só tem `select`** em `categorias`, `classes`, `locais`, `prints`, `sequencias` e `etapas`. Nas outras tabelas, nenhum privilégio (`revoke all ... from anon`): o pedido nem chega na RLS.
- **Colunas:** o usuário logado só altera as colunas que o app altera (`grant update (…)`): em `locais`, os campos do formulário (com as características), a posição e a área (nunca `owner_id` ou `id`); em `prints`, a `ordem`; em `sugestoes`, `situacao` e `local_id`; em `sequencias`, o `nome`; em `etapas`, `sequencia_id`, `local_id` e `ordem` (o `upsert` do PostgREST manda as três).
- **Ninguém de fora pode `TRUNCATE`**, que apaga a tabela inteira ignorando a RLS (`revoke truncate ... from authenticated`).

Os testes ficam em [`supabase/tests/`](../supabase/tests/) (TB-01 a TB-24 em [06-testes.md](06-testes.md#políticas-do-banco)).

## Áreas (US-25)

Migração: [`supabase/migrations/20261217060000_areas.sql`](../supabase/migrations/20261217060000_areas.sql). A coluna `locais.area` (`jsonb`, opcional) guarda a área em volta do pino, normalizada como a posição (ADR-0004):

```json
{ "tipo": "circulo", "raio": 0.0136 }
{ "tipo": "regiao", "pontos": [[0.41, 0.36], [0.5, 0.37], [0.49, 0.44]] }
```

- **Círculo:** o centro é o pino (`x`, `y`), então anda com ele. O `raio` é uma fração da **largura** do mundo (18432 px do nível 5, ≈ 1 m por pixel): `0.0136` ≈ 250 m. O app desenha de 10 m a 2 km; o banco aceita até `0.2` (uns 3,7 km).
- **Região:** os cantos, em ordem, cada um `[x, y]` de 0 a 1. De 3 a 100 pontos. Não anda com o pino: fica onde foi desenhada.
- `area_valida(area jsonb)` (imutável, `search_path = ''`) confere o formato no `check` da coluna; o que não for exatamente isso é recusado (erro 23514). O app lê com a mesma regra (`lerArea`, em `src/lib/areas.ts`): fora do formato, o local fica sem área.
- Área só com posição (`locais_area_com_posicao`): sem `x`, a área é recusada, e tirar a posição de um local com área também.
- Quem lê e quem grava é o mesmo da posição: todos leem (o mapa é aberto); só o admin altera (`grant update (area)` e a política `locais: admin altera`). A live e as sugestões não levam a área.

## Etapas (US-27)

Migração: [`supabase/migrations/20261218150000_etapas.sql`](../supabase/migrations/20261218150000_etapas.sql). Uma **sequência** (`sequencias`) tem um nome ("Letal por Natureza", "Missão do farol"); cada **etapa** (`etapas`) é um local numa sequência, com a `ordem` (0, 1, 2…). Um local pode estar em várias sequências; o app limita a 10 por local, no formulário.

- **Ordem:** o app lê as etapas ordenadas por `ordem` (e, no empate, pelo `local_id`) e mostra "N de M" pela posição na lista, não pelo número guardado: um buraco (uma etapa excluída) não aparece. Ao mudar, regrava a sequência inteira, de 0 em diante, num `upsert` só (`on conflict (sequencia_id, local_id)`).
- **Nome:** o formulário procura a sequência pelo nome, sem olhar a caixa nem os espaços das pontas (`nomeComparavel`, em `src/lib/etapas.ts`), como o índice único do banco. Nome novo cria a sequência ao salvar; se outra aba criou a mesma ao mesmo tempo (erro 23505), o app usa a de lá.
- **Sequência vazia some:** o gatilho `etapas_sequencia_vazia` (depois de apagar etapas, ao fim do comando) apaga a sequência que ficou sem etapas, também quando a etapa sai em cascata, ao excluir o local.
- Quem lê e quem grava: todos leem (o mapa é aberto, ADR-0009); só o admin cria, muda e exclui. A live e as sugestões não levam as etapas.
- O formulário só mostra o campo "Etapas" depois de ler as sequências do banco; se a leitura falhar, o campo não aparece e salvar não mexe nas etapas do local.

## Características (US-28)

Migração: [`supabase/migrations/20261219120000_caracteristicas_e_lojas.sql`](../supabase/migrations/20261219120000_caracteristicas_e_lojas.sql). A coluna `locais.caracteristicas` (`jsonb`, obrigatória, padrão `[]`) guarda as linhas "título ….. valor" do cartão, em ordem:

```json
[
  { "titulo": "Estilo", "tipo": "texto", "texto": "Lembrancinhas" },
  {
    "titulo": "Destaques",
    "tipo": "etiquetas",
    "etiquetas": [
      { "nome": "Camisas", "icone": "camiseta" },
      { "nome": "Bonés", "icone": null }
    ]
  }
]
```

- **Título:** livre, de 1 a 40 caracteres (sem ser só espaços). O formulário sugere os já usados nos outros locais, sem olhar a caixa.
- **Texto:** de 1 a 120 caracteres. **Etiquetas:** de 1 a 10, cada uma com o `nome` (de 1 a 40) e o `icone`: `null` ou o nome de um desenho do app (`desenhos.ts` ou `pino.ts`, os das categorias e das classes). Só a chave do tipo escolhido vai para o banco.
- `caracteristicas_validas(caracteristicas jsonb)` (imutável, `search_path = ''`) confere o formato no `check` da coluna; o que não for exatamente isso é recusado (erro 23514). O app lê com uma regra mais branda (`lerCaracteristicas`, em `src/lib/caracteristicas.ts`): uma linha fora do formato fica de fora, e um ícone estranho vira "sem ícone".
- Quem lê e quem grava é o mesmo dos outros campos do local: todos leem (o mapa é aberto); só o admin altera (`grant update (caracteristicas)` e a política `locais: admin altera`). As sugestões levam as características (nos `dados`); a live não.
- A busca procura também no título e no valor de cada linha (o texto ou o nome das etiquetas).

## Pautas, "já peguei" e sugestões (US-22)

Migração: [`supabase/migrations/20261216211749_admin_e_sugestoes.sql`](../supabase/migrations/20261216211749_admin_e_sugestoes.sql). Decisão em [ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md).

- **A pauta saiu de `locais`** para `pautas` (uma linha por local com pauta; sem pauta, sem linha). A migração levou as que tinham texto. Só o admin lê e grava.
- **O "já peguei" saiu de `locais`** para `encontrados` (uma linha por conta e local pego). A migração levou os marcados, para o dono de cada local. Cada conta lê e grava só as dela; sem login, ninguém pegou nada.
- O app junta os dois ao local (`juntarLocais`, em `src/features/locais/consultas.ts`): o resto do código continua usando `local.pauta` e `local.coletado`.
- **Sugestão de local novo** (`tipo = 'novo'`): `dados` tem os campos do local no formato de `locais` (`nome`, `categoria_id`, `classe_id`, `regiao`, `itens`, `detalhes`, `status`) e o ponto (`x`, `y`, ou nulos); `local_id` fica nulo até aprovar, quando passa a ser o local criado.
- **Sugestão de mudança** (`tipo = 'mudanca'`): `local_id` é o local, e `dados` tem os mesmos campos, sem o ponto (a mudança não mexe na posição).
- **Problema** (`tipo = 'problema'`): `local_id` e `texto`; sem `dados` e sem prints.
- **Prints das sugestões**: bucket privado `sugestoes` ([abaixo](#storage)) e tabela `prints_sugeridos`. Ao aprovar, cada um vai para a pasta do local no bucket `prints` (com a linha em `prints`) e sai da sugestão.
- **Recusar apaga**: os arquivos (pelo front-end, antes) e a sugestão (as linhas dos prints em cascata). A sugestão recusada some da lista do autor.
- O banco só confere que `dados` é um objeto (de até 20 000 bytes); o app lê com um esquema (`esquemaDosDados`, em `src/features/sugestoes/dados.ts`) e, se não reconhecer, o admin só pode recusar.

## Categorias e classes (US-18 a US-21)

Desde a #79, o que o app chamava de "tipo" se chama **categoria**, como no mapa do jogo: Categoria › Classe › Subclasse ("Veículos de destaque › Carros › Coupés"). No banco, a tabela continua `categorias` e a coluna, `categoria_id`.

### Categorias

São 11, nesta ordem (RN-06):

| Ordem | Categoria | id | Cor | Ícone (`categorias.icone`) |
|---|---|---|---|---|
| 1 | Pessoal | `pessoal` | `#be4bdb` | `seta`: a seta de navegação, no círculo |
| 2 | Missões | `missao` | `#4c51bf` | `target`: alvo, no círculo |
| 3 | Roubos | `roubo` | `#2f9e66` | `saco-de-dinheiro`: saco de dinheiro, no círculo |
| 4 | Atividades | `atividade` | `#8e5bd6` | `flag`: bandeira, no círculo |
| 5 | Exploração | `exploracao` | `#0e9b9b` | `lupa`: lupa, no círculo |
| 6 | Coleções | `colecionavel` | `#d9a106` | `star`: estrela, no círculo |
| 7 | Armas | `arma` | `#e4572e` | `pistola`: a pistola amarela, solto |
| 8 | Veículos de destaque | `veiculo` | `#2a7de1` | `carro`: o carro amarelo, solto |
| 9 | Estilo | `servico` | `#d6406f` | `shopping-bag`: sacola, no círculo |
| 10 | Comidas e Bebidas | `comida` | `#9c6b30` | `talheres`: garfo e faca, no círculo |
| 11 | Outros | `outro` | `#6b7280` | `circle`: ponto, no círculo |

Pessoal (#93) não é uma categoria do jogo: guarda os lugares do Jason e da Lucia (os refúgios de cada capítulo, com o capítulo na descrição) e as garagens. Fica no alto da coluna e, por ser a primeira, é a que a barra lateral abre.

"Solto" é o pino que é o próprio desenho, com as cores dele, sem o círculo da cor da categoria (#72); os outros são o ícone em traço branco no círculo da cor da categoria. Os desenhos ficam em [`src/features/locais/desenhos.ts`](../src/features/locais/desenhos.ts) (soltos) e [`pino.ts`](../src/features/locais/pino.ts) (do círculo). Os ícones do círculo de Roubos, Exploração e Comidas e Bebidas continuam provisórios nos pinos (o de uma loja de Estilo sem classe continua a sacola). A coluna da barra lateral (#81) usa outros desenhos, os do João, em [`src/features/barra/iconesDaBarra.ts`](../src/features/barra/iconesDaBarra.ts): a seta (Pessoal, desenhada na #81 e usada desde a #93), o mapa (Missões), o saco de dinheiro (Roubos), o haltere (Atividades), a lupa (Exploração), a estrela (Coleções), a pistola (Armas), o carro (Veículos de destaque), a camisa (Estilo), os talheres (Comidas e Bebidas) e os três pontinhos (Outros, e qualquer categoria nova até ganhar desenho).

Desde a #97, Estilo (o antigo Lojas: roupas, calçados, tatuagem, cabelo e estética) e Comidas e Bebidas (o antigo Comida) têm classes; só Outros não tem.

### Como chegou aqui

- **#70** ([`20261215190529_classes_dos_outros_tipos.sql`](../supabase/migrations/20261215190529_classes_dos_outros_tipos.sql)): "Colecionáveis" virou **Coleções**; "Missões e atividades" se dividiu em **Atividades** (com os locais) e **Missões**; entrou Animais.
- **#75** ([`20261215231309_icones_e_tipos_do_jogo.sql`](../supabase/migrations/20261215231309_icones_e_tipos_do_jogo.sql)): os ícones soltos do jogo; "Veículos" virou **Veículos de destaque**; entraram "Ache carros para o Wyman" (com os 5 carros) e "Eventos aleatórios"; "Dinheiro" virou "Cofres".
- **#77** ([`20261216183957_icones_das_classes.sql`](../supabase/migrations/20261216183957_icones_das_classes.sql)): ícone em mais classes e três classes novas (Laboratórios de bala-gato, Caixas de saque amarelas, Contêineres da Scoop).
- **#79** ([`20261216203252_categorias_em_tres_niveis.sql`](../supabase/migrations/20261216203252_categorias_em_tres_niveis.sql)): as classes ganharam um segundo nível (`pai_id`) e as categorias ficaram como as do jogo:
  - entraram **Roubos**, **Exploração** e **Comida**; "Lojas e serviços" virou **Lojas** (o id continua `servico`);
  - saíram 5 categorias, e os locais foram junto, sem mexer no `atualizado_em`: Eventos aleatórios → Missões › Eventos aleatórios; Segredos → Missões › Easter Eggs; Cofres → Roubos › Cofres; Ache carros para o Wyman → Exploração › Ache carros para o Wyman (com o carro como subclasse); Animais → Atividades › Locais de Caça ou Locais de Pesca (os de Caça e Pesca) ou Outros (o resto: os animais do jogo andam, como os veículos, e as áreas de busca vêm com a US-25);
  - classes mudaram de categoria levando os locais: Laboratórios de bala-gato foi para Roubos; Meditação, Saltos acrobáticos, Ponte aérea, Voos de faca, Base jumps, Basquete, Sinuca, os fliperamas, o WAiNK, o Ahol, as Descobertas subaquáticas e os Murais do 1010 foram para Exploração;
  - os grupos viraram classes-mães ("Carros", "Cartas Colecionáveis", "Corridas"…), com os ids antigos das filhas mantidos (os backups continuam valendo); `grupo` ficou vazio, reservado para os títulos de seção da barra lateral (US-23);
  - os ícones das filhas iguais subiram para a mãe (`cards`, `ahol`, `cabide`, `carro-lilas`), e os das categorias que saíram foram para a classe que ficou no lugar (`exclamacao`, `cofre`).
- **#81** ([`20261216235000_secoes_de_roubos.sql`](../supabase/migrations/20261216235000_secoes_de_roubos.sql)): as seções de Roubos, como no jogo (`grupo`): "Alvos" (Operações ilegais a Assaltos) e "Locais de entrega" (Receptadores, que foi para o fim); Cofres e Laboratórios de bala-gato ficam no alto, sem seção. Receptadores ganhou 3 subclasses: Randy, Moses e Pay 'n' Sprays. Nenhum local muda.
- **#89** ([`20261217150000_icones_e_gangues.sql`](../supabase/migrations/20261217150000_icones_e_gangues.sql)): desenhos novos nos pinos e as gangues:
  - os pinos de Easter Eggs (o ovo de Páscoa, nosso), Operações ilegais (a máscara no octógono), Locais de WAiNK (a flor), Cestas de basquete (a tabela) e Flamingos de cocaína (o flamingo);
  - a exclamação dos Eventos aleatórios ficou com o contorno mais fino;
  - Operações ilegais ganhou 9 subclasses, as gangues: Kingfishers, Kolt e Associados, M7, La Polilla Negra, Capítulo Final, San4San, PTT Youngin$, Irmãos Guardia e Outros criminosos;
  - cada gangue tem o desenho dela no octógono da máscara, e Outros criminosos herda a máscara;
  - nenhum local muda.
- **#93** ([`20261218120000_pessoal_e_print_na_live.sql`](../supabase/migrations/20261218120000_pessoal_e_print_na_live.sql)):
  - a categoria **Pessoal** entrou em primeiro (as outras desceram uma posição), com duas classes: Refúgios (`refugio`: a casa no quadrado verde) e Garagens (`garagem`: a garagem no mesmo quadrado), os desenhos do João;
  - Locais de WAiNK ganhou a subclasse Marcas Sem Descarga, depois de Esculturas, com a flor da mãe;
  - "Direitasa: Herói Americano" virou "DireitAsa: Herói Americano" (o id é o mesmo);
  - `local_na_live` passou a devolver o primeiro print ([abaixo](#sobreposição-do-obs-live));
  - nenhum local muda.
- **#97** ([`20261219120000_caracteristicas_e_lojas.sql`](../supabase/migrations/20261219120000_caracteristicas_e_lojas.sql)):
  - "Lojas" virou **Estilo** e "Comida" virou **Comidas e Bebidas** (os ids continuam `servico` e `comida`), com 6 classes cada, como no jogo;
  - Armas ganhou **Lojas de armas** (a pistola no quadrado rosa, depois de Variantes), com as subclasses **Regular** e **Premium**: o mesmo desenho com um "R" ou um "P" no canto de cima, à direita;
  - os pinos de Locais de Pesca (o peixe), Campos de Golfe (a bandeira no buraco; as subclasses herdam) e Academias (o halter);
  - a coluna `locais.caracteristicas` ([acima](#características-us-28));
  - nenhum local muda.

Importar um backup de antes faz o mesmo (`src/lib/importacao.ts`, [abaixo](#formato-de-exportação-rf-43)).

### Classes

Uma divisão dentro da categoria, em até dois níveis, como as do jogo. Uma migração nova (um `insert` em `classes`) dá classes a uma categoria sem mudar o app.

- **Uma por local, ou nenhuma** (`locais.classe_id`, nulo por padrão), de qualquer nível: o local fica na classe ("Aeronaves", "Carros") ou numa subclasse ("Coupés"). A chave estrangeira composta `(categoria_id, classe_id)` → `classes (categoria_id, id)` só confere quando há classe (`match simple`): com ela, a classe precisa ser da categoria do local. O formulário tira a classe e a subclasse ao trocar a categoria, e a subclasse ao trocar a classe.
- **Dois níveis, e só dois** (`classes.pai_id`, #79): `pai_id` nulo é classe de cima; com ele, é subclasse daquela classe. A chave estrangeira `classes_pai_da_mesma_categoria` `(categoria_id, pai_id)` → `classes (categoria_id, id)` não deixa a mãe ser de outra categoria; o gatilho `classes_dois_niveis` recusa uma subclasse de subclasse e uma mãe que vira filha.
- **Mudar uma classe de categoria leva junto os locais e as filhas** (`on update cascade` nas duas chaves estrangeiras): é só um `update` na mãe e nas filhas, numa migração.
- **O id é único entre todas as categorias**: os Locais de Pesca são `esporte-pesca`.
- **A lista é do jogo, não do usuário**: como `categorias`, `classes` é lida por todos, até sem login (ADR-0009), e ninguém de fora escreve nela.
- **A `ordem` é a do jogo** e recomeça em cada categoria (nas de cima) e em cada mãe (nas filhas). O que acontece dentro do mesmo lugar vai nos itens do local: os 6 estandes de cada rancho, as conquistas de cada fliperama.
- **Sem contagem**: quantos itens o jogo tem em cada classe não fica no banco. Os carros que aparecem por acaso nas ruas, por exemplo, mudam com a hora e o jogador; só os fixos viram local.
- **Busca**: o nome da classe e o da mãe entram no texto em que a busca procura ("coupe" acha os Coupés, "distintos" acha todos os Distintos).
- **Filtros** (US-23, #81): na barra lateral, cada classe pode ser escondida do mapa; esconder a mãe esconde as filhas. Um local sem classe (ou com uma classe que o app não conhece) conta como "Sem classe" da categoria. Fica só na tela (`src/lib/busca.ts`), não no banco.
- **Seções** (`classes.grupo`, #81): nas classes de cima, o título da seção em que a classe aparece na barra lateral, como no jogo; nulo, sem seção (vem antes das seções). As subclasses não têm. Por enquanto só Roubos tem: "Alvos" e "Locais de entrega".
- **Ícone: o da classe, senão o da mãe, senão o da categoria** (`classes.icone`, #72 e #79). Como `categorias.icone`, é o nome de um desenho de `desenhos.ts` (soltos) ou `pino.ts` (do círculo); uma classe ganha ícone com uma migração (um `update` em `classes`) e o desenho novo lá. Uma subclasse sem ícone herda o da mãe: as 16 Cartas Colecionáveis têm as cartas; os 5 carros do Wyman, o carro lilás; Outros criminosos, a máscara de Operações ilegais. O mesmo ícone aparece, em miniatura, nas linhas das classes da barra lateral, na lista, no cartão do local e no cartão da live (#75).
- **A live não mostra a classe**: `local_na_live` não devolve o nome dela (ADR-0008); só o `icone` é o do pino, com a mesma herança (classe, mãe, categoria).

Os ids estão nas migrações; aqui, os nomes (191 classes: 71 de cima e 120 subclasses), com o ícone, quando têm, e a seção (`grupo`), quando têm:

| Categoria | Classe | Subclasses |
|---|---|---|
| Pessoal | Refúgios (`refugio`) | — |
| Pessoal | Garagens (`garagem`) | — |
| Missões | Eventos aleatórios (`exclamacao`) | — |
| Missões | Easter Eggs (`ovo-de-pascoa`) | — |
| Roubos | Cofres (`cofre`) | — |
| Roubos | Laboratórios de bala-gato (`laboratorio`) | — |
| Roubos | Operações ilegais (`mascara`, seção "Alvos") | Kingfishers (`kingfishers`), Kolt e Associados (`kolt-e-associados`), M7 (`m7`), La Polilla Negra (`la-polilla-negra`), Capítulo Final (`capitulo-final`), San4San (`san4san`), PTT Youngin$ (`ptt-youngins`), Irmãos Guardia (`irmaos-guardia`), Outros criminosos |
| Roubos | Assaltos a banco ("Alvos") | — |
| Roubos | Assaltos a bancos grandes ("Alvos") | — |
| Roubos | Agências de empréstimo ("Alvos") | — |
| Roubos | Roubos rápidos ("Alvos") | — |
| Roubos | Caixas eletrônicos rebocáveis ("Alvos") | — |
| Roubos | Assaltos ("Alvos") | — |
| Roubos | Receptadores (seção "Locais de entrega") | Randy, Moses, Pay 'n' Sprays |
| Atividades | Locais de Pesca (`peixe`) | — |
| Atividades | Locais de Caça | — |
| Atividades | Animais notáveis | — |
| Atividades | Animais raros | — |
| Atividades | Receptador da caça (Provisões Killtelligence) | — |
| Atividades | Campos de Golfe (`golfe`) | Minigolfe King Gator, Minigolfe Frontier, Desafio de golfe - Minigolfe Dino, Desafio de golfe - Leaf Links, Desafio de golfe - Monte Hailes |
| Atividades | Academias (`halter`) | — |
| Atividades | Corridas de drone | — |
| Atividades | Boates | — |
| Atividades | Estandes de Tiro | Rancho e Estande de Tiro Rodgers, Estande de Tiro Griffin |
| Atividades | Corridas | VC Corre Solto, Biscoiteiros Animais, Pista Internacional de Gellhorn, Circuito Boone, Clube de Lama Caipiração, Desafio do Circuito Boone, Desafio da Pista de Gellhorn, Desafio de Ciclismo no Kalaga, Percurso de manobras de Tempo Aéreo do Clube de Lama, Desafio de Arrancada do Clube de Lama, Desafio de Subida de Colina do Clube de Lama, Desafio de Pista de Terra do Clube de Lama, Desafio Oval do Clube de Lama, Desafio de Corrida no Pântano do Clube de Lama, Percurso de Manobras de Motocross de Areias Poentes |
| Exploração | Locais de meditação (`meditacao`) | — |
| Exploração | Saltos acrobáticos (`salto`) | — |
| Exploração | Ponte aérea | — |
| Exploração | Voos de faca | — |
| Exploração | Base jumps | — |
| Exploração | Cestas de basquete (`basquete`) | — |
| Exploração | Mesas de sinuca | — |
| Exploração | Máquinas de fliperama | Bang For Your Buck, Street Trash 3: Dezombifier, Tenebrae Lux, Time Jackers: Rewind |
| Exploração | Locais de WAiNK (`waink`) | Pontos de Interesse, Curiosidades, Esculturas, Marcas Sem Descarga |
| Exploração | Ahol Sniffs Glue (`ahol`) | Pneus, Aros, Baldes, Cadeiras |
| Exploração | Descobertas subaquáticas | — |
| Exploração | Ache carros para o Wyman (`carro-lilas`) | Transgressor (1967), Riata (1970), Mamba GT (1964), Reynolds Kit Car, Deviant (1972) |
| Exploração | Encontre os murais do 1010 | — |
| Exploração | Ache Outdoors do Peewees | — |
| Coleções | Tesouros do Kenton | Nuestra Señora del Ocio, Nuestra Señora de la Ética Laxa, Nuestra Señora de la Noche, Urca de Cinco Torres, Nuestra Señora Lujuriosa, Urca de Santa Sierra, Estreito de Belpoint, Local de Mergulho de Bobcat |
| Coleções | Cartas Colecionáveis (`cards`) | Vice City Narcos, Vice City Manatees, Vice City Club de Fútbol, Liberty City Penetrators, Liberty City Wrath, Los Santos Corkers, Los Santos Panic, Los Santos Pounders, Luta de Quintal, America's Next Top Hooker, Artistas do Delights, Dançarinas do Jack of Hearts, Dançarinas da NINE1NINE, Lendas do Ratface, DireitAsa: Herói Americano, Universo da ED Comics |
| Coleções | Revistas, livros e gibis (`livro`) | — |
| Coleções | Flamingos de cocaína (`flamingo`) | — |
| Coleções | Playlists notáveis (`musica`) | — |
| Coleções | Revistas de estilo (`cabide`) | Jason, Lucia, Tatuagens |
| Coleções | Relógios de luxo | — |
| Coleções | Caixas de saque amarelas (`saque`) | — |
| Coleções | Contêineres da Scoop (`scoop`) | — |
| Armas | Armas | — |
| Armas | Corpo a corpo | — |
| Armas | Explosivos | — |
| Armas | Variantes | — |
| Armas | Lojas de armas (`loja-de-armas`) | Regular (`loja-de-armas-r`), Premium (`loja-de-armas-p`) |
| Veículos de destaque | Carros | Coupés, Carros potentes, Veículos off-road, Picapes, Sedans, Carros esportivos, Supercarros, SUVs, Vans |
| Veículos de destaque | Motos e outros | — |
| Veículos de destaque | Veículos aquáticos | — |
| Veículos de destaque | Aeronaves | — |
| Veículos de destaque | Serviço | Caminhões, Veículos utilitários, Veículos de emergência, Veículos militares, Veículos industriais, Veículos de transporte |
| Veículos de destaque | Distintos | Ultraluxuosos, Corrida de rua, Stock car, Motos de corrida, Corrida de demolição, Lamaceiros, Donks, Lowriders, Hot rods, Poderosos e turbinados, Retrôs, Todos os terrenos, Famosos da Driveshaft, Choppers, Promocionais, Ostentação, Poder rosa, Patriotas, Estilo do pântano, Homem de Leonida, Belas artes, Lei e ordem, Sede de fama, Pedaladas potentes, Saudosistas |
| Estilo | Casual e urbano (`camiseta`) | — |
| Estilo | Lembrancinhas e moda praia (`camisa-havaiana`) | — |
| Estilo | Brechós (`camiseta-rasgada`) | — |
| Estilo | Calçados (`tenis`) | — |
| Estilo | Cabelo e estética (`tesoura`) | — |
| Estilo | Tatuagens (`tatuagem`) | — |
| Comidas e Bebidas | Lojas de conveniência (`cesta`) | — |
| Comidas e Bebidas | Fast-food (`hamburguer`) | — |
| Comidas e Bebidas | Cafés e comida para viagem (`garfo-e-faca`) | — |
| Comidas e Bebidas | Lojas de bebidas (`garrafa`) | — |
| Comidas e Bebidas | Bares (`taca`) | — |
| Comidas e Bebidas | Comida de rua (`food-truck`) | — |

## Sobreposição do OBS (live)

Migração: [`supabase/migrations/20261212223000_live_obs.sql`](../supabase/migrations/20261212223000_live_obs.sql). Decisão em [ADR-0008](adr/0008-sobreposicao-do-obs-com-link-secreto.md).

A página `obs.html`, aberta no OBS sem login, mostra o local que o admin pôs na live (US-17). A tabela `sobreposicoes` guarda, por admin, a **chave** do link (`/obs.html#chave=<uuid>`) e o local da live (`local_id`, nulo = nenhum). Desde a #80, a live é só do admin ([ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md)).

| Quem | Tabela `sobreposicoes` | `nova_chave_da_live()` | `local_na_live(chave)` |
|---|---|---|---|
| Anônimo (a página no OBS) | nada | não | sim |
| Usuário padrão | nada | não (erro "Só o admin cria o link da live") | sim |
| Admin | ler a própria linha; alterar só `local_id`, para qualquer local ou nulo | sim | sim |

- **A chave sai sempre do banco.** Nem o dono cria a linha ou escreve a chave direto (sem `insert`; `update` só na coluna `local_id`). `nova_chave_da_live()` cria a linha na primeira vez e, depois, troca a chave (`gen_random_uuid()`, 122 bits aleatórios): o link antigo para de valer na hora, e o local da live fica.
- **`local_na_live(chave)`** devolve um JSON com só o que a sobreposição mostra, e nada mais (o teste confere as chaves exatas). Só responde para a linha de um admin: se a conta deixar de ser admin, o link para de valer.

  ```json
  {
    "local": {
      "nome": "Galpão do porto",
      "regiao": "Vice City",
      "itens": ["Colete", "Pistola"],
      "x": 0.55,
      "y": 0.6,
      "tipo": { "nome": "Armas", "cor": "#e4572e", "icone": "pistola" },
      "print": { "caminho": "<dono>/<local>/<arquivo>.webp", "largura": 600, "altura": 900 }
    }
  }
  ```

  O `icone` é o do pino, como no app: o da classe do local, se ela tiver um (#72); senão, o da classe-mãe (#79); senão, o da categoria. O campo continua se chamando `tipo`. O `print` (#93) é só o primeiro (o da capa do cartão: menor `ordem`, depois o mais antigo), com o caminho no Storage e as medidas, ou `null` sem prints; a página do OBS pede a URL assinada dele sem login, como o mapa aberto (ADR-0009). Nunca a pauta, a descrição (`detalhes`), os outros prints, a situação, o "já peguei", nem os ids. Sem local na live: `{"local": null}`. Chave que não existe (ou já trocada): `null`, sem dizer se ela existiu.
- As duas funções são `security definer` (passam por cima da RLS, por isso filtram elas mesmas) e fixam `search_path = ''`.
- Excluir o local tira da live (`on delete set null`); excluir a conta apaga a linha (`on delete cascade`).

## Storage

Migrações: [`supabase/migrations/20261201153501_bucket_prints.sql`](../supabase/migrations/20261201153501_bucket_prints.sql) e, para o mapa aberto e o bucket das sugestões, [`20261216211749_admin_e_sugestoes.sql`](../supabase/migrations/20261216211749_admin_e_sugestoes.sql).

- Bucket **privado** `prints`, limite de **5 MB** por arquivo, só `image/jpeg`, `image/png` e `image/webp` (RN-04). O limite e os tipos são conferidos pela API do Storage no envio. Os prints abrem por URL assinada, de 1 hora; desde a #80, qualquer um (inclusive sem login) pode pedir a URL assinada.
- Caminho: `{owner_id do local}/{local_id}/{uuid}.webp` (`.jpg` quando o navegador não gera WebP, como o Safari), igual ao `prints.caminho` (o banco confere). A primeira pasta é sempre o id de quem criou o local, mesmo quando outro admin envia o print. O front-end reduz cada print para o lado maior de até 1920 px antes de enviar (RF-23) e grava `largura` e `altura` já reduzidas.
- Remover um print (RF-22) apaga o arquivo e depois a linha, na mesma ordem e pelo mesmo motivo da exclusão do local (abaixo): se falhar no meio, o print continua na lista e dá para tentar de novo.

| Política (em `storage.objects`) | Operação | Regra |
|---|---|---|
| `prints: todos veem os arquivos` | ler | qualquer arquivo do bucket `prints`, com ou sem login |
| `prints: admin envia para um local` | enviar | admin; primeira pasta = dono do local, segunda pasta = o local, nada de subpastas |
| `prints: admin move os arquivos` | alterar / mover | admin; só para a pasta de um local (como no envio) |
| `prints: admin apaga os arquivos` | apagar | admin; qualquer arquivo do bucket `prints` |
| `sugestoes: autor e admin veem os arquivos` | ler | bucket `sugestoes`: o autor, na pasta dele; o admin, todos |
| `sugestoes: autor envia para a própria sugestão` | enviar | primeira pasta = o autor, segunda = uma sugestão dele aguardando (não um problema), nada de subpastas |
| `sugestoes: autor e admin apagam os arquivos` | apagar | o autor, na pasta dele; o admin, todos |

Apagar não exige que o local (ou a sugestão) ainda exista: se o local for excluído antes dos arquivos, o admin ainda consegue achar e apagar o que sobrou. O Supabase só deixa apagar arquivos pela API do Storage (um gatilho recusa `delete` direto no banco).

- Bucket **privado** `sugestoes`, com os mesmos limites do `prints` (5 MB, JPEG, PNG e WebP). Caminho `{autor}/{sugestão}/{uuid}.webp`, igual ao `prints_sugeridos.caminho` (o banco confere). Nada dele aparece no mapa: só o autor e o admin veem, e só até aprovar (o print vai para o bucket `prints`) ou recusar (o arquivo é apagado).
- Se o admin excluir um local com sugestões aguardando, elas saem em cascata, mas os arquivos delas ficam no bucket `sugestoes` (o banco não apaga arquivos). São privados; dá para apagar pelo painel do Supabase. A rotina de limpeza de órfãos (#33) cobre os dois buckets.

- Excluir um local apaga as linhas de `prints` em cascata. Os **arquivos** são apagados pelo front-end antes de excluir o local (RN-05): `excluirLocal`, em `src/features/locais/api.ts`, lista a pasta `{owner_id}/{local_id}` (pega até arquivo sem linha em `prints`), apaga o que achar e só então exclui o local. Se falhar no meio, o local fica e tentar de novo termina o serviço; na ordem inversa, os arquivos ficariam órfãos sem jeito de tentar de novo. Uma rotina de limpeza de arquivos órfãos fica no backlog técnico (#33).

## Formato de exportação (RF-43)

```json
{
  "app": "mapa-leonida",
  "versao": 3,
  "exportado_em": "2026-12-01T12:00:00Z",
  "locais": [
    {
      "nome": "Galpão do porto",
      "categoria": "arma",
      "classe": null,
      "regiao": "Vice City",
      "itens": ["Colete", "Pistola"],
      "detalhes": "Entrar pelo portão dos fundos",
      "pauta": "Armas grátis no começo do jogo",
      "status": "confirmado",
      "coletado": false,
      "x": 0.42, "y": 0.67,
      "area": { "tipo": "circulo", "raio": 0.0136 },
      "caracteristicas": [{ "titulo": "Tipo", "tipo": "texto", "texto": "Premium" }],
      "prints": ["<user>/<local>/<uuid>.webp"]
    }
  ],
  "sequencias": [
    { "nome": "Letal por Natureza", "etapas": [0, 3, 7] }
  ]
}
```

`classe` é o id da classe ou da subclasse dentro da categoria (por exemplo, `"coupe"` num `"veiculo"`), ou `null`. Arquivos exportados antes das classes não têm o campo e continuam valendo.

`area` é a [área](#áreas-us-25) do local, ou `null` (US-25). Arquivos de antes não têm o campo e continuam valendo. Ao importar, uma área fora do formato, ou num local sem posição, fica de fora (o local entra sem ela).

`caracteristicas` são as [características](#características-us-28) do local (US-28), no formato da coluna. Arquivos de antes não têm o campo e continuam valendo (o local entra sem características); ao importar, uma linha fora do formato fica de fora, e o ícone estranho vira "sem ícone". A `versao` continua 3: o campo novo é opcional.

`sequencias` são as [etapas](#etapas-us-27) (US-27): cada uma com o nome e as etapas em ordem, cada etapa a posição do local em `locais` (0 é o primeiro). Ao importar, valem as regras dos locais: a sequência com nome vazio, longo demais ou repetido (vale a primeira) fica de fora; uma etapa que aponta para fora da lista, para um local que ficou de fora (sem nome, fora do formato) ou repetida também, e a sequência que fica sem etapas não entra. O local repetido (que já existe no mapa) não é criado de novo, mas entra na sequência pelo que já existe. Se a sequência já existe (pelo nome), os locais que ela ainda não tem entram no fim; se não, é criada. Arquivos sem o campo continuam valendo. A `versao` passou a 3 com as etapas (#95).

A `versao` passou a 2 com a divisão de "Missões e atividades" (#70): num arquivo da versão 1 (ou do protótipo), `missao` quer dizer "Missões e atividades" e entra como Atividades, como os locais do banco; na versão 2, `missao` é Missões.

O arquivo não leva os ids nem as datas: ao importar, cada local é criado de novo, com o dono de quem importa. Os prints vão só como caminhos no Storage (os arquivos ficam no app). Exportar e importar são do admin (#80); a `pauta` e o `coletado` continuam no arquivo: ao importar, vão para `pautas` e `encontrados` (de quem importa) depois dos locais, e as sequências por último. Se essa parte falhar, os locais ficam e o aviso diz o que não veio.

O importador (`src/lib/importacao.ts`) também aceita o formato do protótipo, o texto do "Copiar dados": uma lista de objetos com `nome`, `categoria`, `regiao`, `itens`, `detalhes`, `pauta`, `status` com hífen, `coletado`, `x`, `y`. As coordenadas do protótipo já usam o mesmo sistema (ADR-0004). Regras da importação:

- Cada local passa pelos limites do formulário (RN-03). Sem nome ou fora dos limites, fica de fora e é contado.
- `a-confirmar` vira `a_confirmar`; `x`/`y` fora de 0 a 1, ou só um dos dois, vira "sem posição" (RN-01, RN-02).
- A classe que existe leva o local para a categoria dela (é assim que a #79 levou classes de uma categoria para outra); classe que não existe fica de fora. Sem classe, a categoria que saiu na #79 vira a que ficou no lugar (`evento` → Missões › Eventos aleatórios, `segredo` → Missões › Easter Eggs, `dinheiro` → Roubos › Cofres, `wyman` → Exploração › Ache carros para o Wyman, `animal` → Outros); as classes `caca` e `pesca` viram Locais de Caça e Locais de Pesca; "Carros do Wyman" de antes da #75 entra com o carro do nome como subclasse. Categoria que não existe vira `outro` (sem classe). Se a categoria ou a classe antiga ainda está no banco (a migração não foi aplicada), fica como veio.
- Repetidos ficam de fora: mesmo nome (sem diferença de maiúsculas) e mesma posição de um local que já existe ou que já apareceu no arquivo. Assim, importar o backup depois de excluir alguns locais só traz os que faltam.
- Arquivo de uma versão mais nova (`versao` maior que 3) é recusado.
- Os locais entram num único `insert`: ou todos, ou nenhum.
- Para exportar, os caminhos dos prints e as etapas vêm em páginas de 1000 (o limite de linhas por pedido do Supabase).
