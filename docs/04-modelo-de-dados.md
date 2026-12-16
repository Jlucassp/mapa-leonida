# 04 · Modelo de dados

## Diagrama

```mermaid
erDiagram
  AUTH_USERS ||--o{ LOCAIS : "dono"
  CATEGORIAS ||--o{ LOCAIS : "tipo"
  CATEGORIAS ||--o{ CLASSES : "divide"
  CLASSES |o--o{ LOCAIS : "classe"
  LOCAIS ||--o{ PRINTS : "tem"
  AUTH_USERS ||--o{ PRINTS : "dono"
  AUTH_USERS ||--o| SOBREPOSICOES : "dono"
  LOCAIS |o--o{ SOBREPOSICOES : "na live"

  CATEGORIAS {
    text id PK "arma, veiculo..."
    text nome
    text cor "hex"
    text icone "nome do ícone"
    int ordem
  }
  CLASSES {
    text id PK "coupe, retro..."
    text categoria_id FK "o tipo da classe"
    text grupo "Carros, Serviço, Distintos ou nulo"
    text nome
    int ordem
    text icone "nulo: o do tipo"
  }
  LOCAIS {
    uuid id PK
    uuid owner_id FK
    text nome
    text categoria_id FK
    text classe_id FK "nula, ou do mesmo tipo"
    text regiao
    text_array itens
    text detalhes
    text pauta
    text status "confirmado | a_confirmar"
    boolean coletado
    float8 x "0..1 ou nulo"
    float8 y "0..1 ou nulo"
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
```

## Migração e o que o banco garante

O SQL oficial é [`supabase/migrations/20261201124913_inicial.sql`](../supabase/migrations/20261201124913_inicial.sql), mais as migrações que vieram depois na mesma pasta (o bucket dos prints, a live e as classes); os tipos TypeScript saem dele (`npm run db:types` → `src/types/database.ts`). Toda mudança no banco é uma migração nova, nunca edição de uma já aplicada.

| Regra | Onde | Requisito |
|---|---|---|
| Nome obrigatório, sem ser só espaços, até 120 caracteres | `check` em `locais.nome` | RN-03 |
| Até 50 itens; cada item com 1 a 120 caracteres | `check` + função `itens_validos` | RN-03 |
| `x` e `y` entre 0 e 1, os dois ou nenhum | `check` em `locais` | RN-01, RN-02 |
| Situação `confirmado` ou `a_confirmar` | `check` em `locais.status` | RN-07 |
| Tipo precisa existir; padrão `outro` | chave estrangeira para `categorias` | RN-06 |
| 12 tipos padrão (Animais, Coleções, Atividades e Missões desde o #70; Ache carros para o Wyman e Eventos aleatórios desde a #75) | `insert` e `update` nas migrações | RN-06 |
| Classe opcional, e só uma do tipo do local (trocar o tipo sem tirar a classe é recusado) | chave estrangeira composta `(categoria_id, classe_id)` para `classes (categoria_id, id)` | RN-08 |
| As classes do jogo: 43 de Veículos de destaque, 5 de Ache carros para o Wyman, 4 de Armas, 8 de Animais, 44 de Coleções e 35 de Atividades | `insert` nas migrações das classes | US-18, US-19, US-20 |
| `atualizado_em` muda sozinho a cada alteração | gatilho `locais_atualizado_em` | — |
| Até 10 prints por local, inclusive em envios simultâneos ou em lote | gatilho `prints_limite` (trava o local antes de contar) | RN-04 |
| Caminho do print = `{owner_id}/{local_id}/{arquivo}`, sem o nome do bucket | `check` em `prints.caminho` | ADR-0005 |
| Excluir local exclui as linhas dos prints; excluir a conta exclui tudo dela | `on delete cascade` | RN-05 |
| Uma sobreposição do OBS por usuário; a chave é única | chave primária `owner_id`; `unique` em `chave` | RF-51 |
| Excluir o local que está na live só tira da live | `on delete set null` em `sobreposicoes.local_id` | RF-51 |

As funções da migração fixam `search_path = ''` (proteção recomendada pelo Supabase contra troca de esquema).

## Políticas de acesso (RLS)

RLS ligada nas cinco tabelas (ADR-0005). Nas políticas, `(select auth.uid())` em vez de `auth.uid()`: o Postgres calcula uma vez por consulta, não por linha.

| Tabela | Política | Quem | O que permite |
|---|---|---|---|
| `categorias` | `categorias: leitura para logados` | logado | só ler |
| `classes` | `classes: leitura para logados` | logado | só ler |
| `locais` | `locais: dono faz tudo` | logado | tudo, se `owner_id` for o dele (inclusive o valor novo, numa alteração) |
| `prints` | `prints: dono faz tudo` | logado | tudo, se `owner_id` for o dele e o local também for dele |
| `sobreposicoes` | `sobreposicoes: dono lê e troca o local` | logado | ler a linha dele e trocar o `local_id` para um local dele ou nenhum (só essa coluna; detalhes [abaixo](#sobreposição-do-obs-live)) |

Além da RLS:

- **Anônimo (sem login) não tem nenhum privilégio** nas tabelas (`revoke all ... from anon`). O Supabase dá todos por padrão; aqui a RLS já negava, e agora o pedido nem chega nela.
- **Ninguém de fora pode `TRUNCATE`**, que apaga a tabela inteira ignorando a RLS (`revoke truncate ... from authenticated`).

Os testes ficam em [`supabase/tests/`](../supabase/tests/) (TB-01 a TB-13 em [06-testes.md](06-testes.md#políticas-do-banco)).

## Tipos e classes (US-18, US-19, US-20)

### Tipos

São 12, nesta ordem (RN-06):

| Ordem | Tipo | id | Cor | Ícone (`categorias.icone`) |
|---|---|---|---|---|
| 1 | Armas | `arma` | `#e4572e` | `pistola`: a pistola amarela, solto |
| 2 | Veículos de destaque | `veiculo` | `#2a7de1` | `carro`: o carro amarelo, solto |
| 3 | Ache carros para o Wyman | `wyman` | `#d3acff` | `carro-lilas`: o mesmo carro, lilás, solto |
| 4 | Animais | `animal` | `#9c6b30` | `paw`: pata, no círculo |
| 5 | Coleções | `colecionavel` | `#d9a106` | `star`: estrela, no círculo |
| 6 | Atividades | `atividade` | `#8e5bd6` | `flag`: bandeira, no círculo |
| 7 | Missões | `missao` | `#4c51bf` | `target`: alvo, no círculo |
| 8 | Eventos aleatórios | `evento` | `#ff6eb4` | `exclamacao`: exclamação num estouro, rosa, solto |
| 9 | Cofres | `dinheiro` | `#2f9e66` | `cofre`: o cofre branco, solto |
| 10 | Lojas e serviços | `servico` | `#d6406f` | `shopping-bag`: sacola, no círculo |
| 11 | Segredos | `segredo` | `#0e9b9b` | `eye`: olho, no círculo |
| 12 | Outros | `outro` | `#6b7280` | `circle`: ponto, no círculo |

"Solto" é o pino que é o próprio desenho, com as cores dele, sem o círculo da cor do tipo (#72); os outros são o ícone em traço branco no círculo da cor do tipo. Os desenhos ficam em [`src/features/locais/desenhos.ts`](../src/features/locais/desenhos.ts) (soltos) e [`pino.ts`](../src/features/locais/pino.ts) (do círculo).

A migração do #70 ([`20261215190529_classes_dos_outros_tipos.sql`](../supabase/migrations/20261215190529_classes_dos_outros_tipos.sql)) mudou os da v1.0:

- **Animais** (`animal`) é novo, com o ícone de pata.
- **Coleções** é o antigo "Colecionáveis" (`colecionavel`): só o nome mudou.
- **"Missões e atividades"** se dividiu. **Atividades** (`atividade`, novo) ficou com a cor, o ícone e os locais dele; a migração passou os locais sem mexer no `atualizado_em`. **Missões** (`missao`) ficou com o id antigo, outra cor e o ícone de alvo; os locais de missão o dono move à mão.

A migração da #75 ([`20261215231309_icones_e_tipos_do_jogo.sql`](../supabase/migrations/20261215231309_icones_e_tipos_do_jogo.sql)) seguiu o mapa do jogo:

- **Os ícones do jogo**: Armas, Veículos de destaque e Cofres trocaram o ícone do círculo por um desenho solto, passado para SVG a partir dos PNGs escolhidos, sem mudar o desenho. Os tipos sem desenho novo continuam no círculo; mais desenhos virão.
- **Veículos de destaque** é o antigo "Veículos" (`veiculo`): só o nome e o ícone mudaram; as 43 classes ficam.
- **Ache carros para o Wyman** (`wyman`) é novo: os carros que só se acham pelas missões do Wyman. As 5 classes são os carros. Era a classe "Carros do Wyman" de Coleções › Exploração, que saiu: a migração passou os locais dela para o tipo novo, com a classe do carro citado no nome (sem carro no nome, sem classe), sem mexer no `atualizado_em`. Importar um backup de antes faz o mesmo (`src/lib/importacao.ts`).
- **Eventos aleatórios** (`evento`) é novo, sem classes por enquanto: os eventos que acontecem quase sempre no mesmo lugar.
- **Cofres** é o antigo "Dinheiro": o id continua `dinheiro`, para não quebrar os locais, os backups e os filtros salvos. Os locais ficam como estão.

A migração da #77 ([`20261216183957_icones_das_classes.sql`](../supabase/migrations/20261216183957_icones_das_classes.sql)) deu ícone a mais classes (veja "Ícone próprio" abaixo) e pôs no fim de Coleções › Exploração três classes novas, cada uma com o seu: **Laboratórios de bala-gato**, **Caixas de saque amarelas** (o saque muda a cada vez) e **Contêineres da Scoop**. Nenhum local muda.

### Classes

Uma divisão dentro do tipo, como as do jogo: um veículo pode ser "Carros › Coupés"; uma coleção, "Exploração › Flamingos de cocaína". Têm classes Veículos de destaque (#68), Armas, Animais, Coleções e Atividades (#70) e Ache carros para o Wyman (#75). Missões, Eventos aleatórios, Cofres, Lojas e serviços, Segredos e Outros não têm. Outro tipo ganha as dele com uma migração nova (um `insert` em `classes`), sem mudar o app.

- **Uma por local, ou nenhuma** (`locais.classe_id`, nulo por padrão). A chave estrangeira composta `(categoria_id, classe_id)` → `classes (categoria_id, id)` só confere quando há classe (`match simple`): sem classe, vale qualquer tipo; com ela, a classe precisa ser do tipo do local. O formulário tira a classe ao trocar o tipo.
- **O id é único entre todos os tipos**: a Pesca de Animais é `pesca`, e a de Atividades, `esporte-pesca`.
- **A lista é do jogo, não do usuário**: como `categorias`, `classes` só é lida por quem está logado e ninguém de fora escreve nela.
- **Dois níveis: grupo › classe.** `grupo` junta as classes no formulário (`<optgroup>`); classe sem grupo fica solta. A `ordem` é a do jogo e recomeça em cada tipo. Quando o jogo tem um terceiro nível, vira classe o que é um lugar no mapa (os Estilos descobertos viram "Estilos de revista do Jason", "Relógios de luxo" etc., em Exploração). O que acontece dentro do mesmo lugar vai em "O que tem aqui": os 6 estandes de cada rancho, as conquistas de cada fliperama, as 17 mesas de sinuca. Drones da Top Fun é uma classe só: o bairro vai na Região. Os carros do Wyman, que até a #75 eram uma classe de Coleções, são um tipo, com uma classe por carro.
- **Sem contagem**: quantos itens o jogo tem em cada classe não fica no banco. Os carros que aparecem por acaso nas ruas, por exemplo, mudam com a hora e o jogador; só os fixos viram local.
- **Busca**: o grupo e o nome da classe entram no texto em que a busca procura ("coupe" acha os Coupés, "distintos" acha todos os Distintos). Os filtros continuam só por tipo.
- **Ícone próprio, se a classe tiver** (`classes.icone`, #72): o pino usa o desenho da classe; sem ele (`null`, quase todas), o ícone do tipo. Têm um, todos soltos: as 16 Cartas Colecionáveis (`cards`: duas cartas amarelas com contorno preto), as Meditações (`meditacao`, #75: a pessoa meditando num quadrado lilás de cantos arredondados, como no registro do jogo) e, desde a #77, Revistas, livros e gibis (`livro`: o livro aberto lilás), as 4 classes da Arte de Rua do Ahol (`ahol`: o olho com dentes, branco), Playlists notáveis (`musica`: a nota musical branca), os Estilos de revista do Jason e da Lucia e as Tatuagens de revista (`cabide`: o cabide branco), Laboratórios de bala-gato (`laboratorio`: o frasco num quadrado lilás), Caixas de saque amarelas (`saque`: a caixa amarela), Contêineres da Scoop (`scoop`: o contêiner amarelo) e, em Atividades, Saltos Acrobáticos (`salto`: a rampa branca). As outras classes de Acrobacias, como Ponte Aérea, continuam com o ícone do tipo. Como `categorias.icone`, é o nome de um desenho de `src/features/locais/desenhos.ts` (soltos) ou `pino.ts` (do círculo); uma classe ganha ícone com uma migração (um `update` em `classes`) e o desenho novo lá. O mesmo ícone aparece, em miniatura, no filtro, na lista, no detalhe e no cartão da live (#75).
- **A live não mostra a classe**: `local_na_live` devolve os mesmos campos de antes (ADR-0008); só o `icone` do tipo passou a ser o do pino, o da classe quando ela tem um (#72).

Os ids estão nas migrações; aqui, os nomes:

| Tipo | Grupo | Classes |
|---|---|---|
| Veículos de destaque | Carros | Coupés, Carros potentes, Veículos off-road, Picapes, Sedans, Carros esportivos, Supercarros, SUVs, Vans |
| Veículos de destaque | — | Motos e outros, Veículos aquáticos, Aeronaves |
| Veículos de destaque | Serviço | Caminhões, Veículos utilitários, Veículos de emergência, Veículos militares, Veículos industriais, Veículos de transporte |
| Veículos de destaque | Distintos | Ultraluxuosos, Corrida de rua, Stock car, Motos de corrida, Corrida de demolição, Lamaceiros, Donks, Lowriders, Hot rods, Poderosos e turbinados, Retrôs, Todos os terrenos, Famosos da Driveshaft, Choppers, Promocionais, Ostentação, Poder rosa, Patriotas, Estilo do pântano, Homem de Leonida, Belas artes, Lei e ordem, Sede de fama, Pedaladas potentes, Saudosistas |
| Ache carros para o Wyman | — | Transgressor (1967), Riata (1970), Mamba GT (1964), Reynolds Kit Car, Deviant (1972) |
| Armas | — | Armas, Corpo a corpo, Explosivos, Variantes |
| Animais | — | Caça, Pesca, Mamíferos, Cães e gatos, Répteis e anfíbios, Aves, Animais aquáticos, Outros |
| Coleções | Tesouros do Kenton | Nuestra Señora del Ocio, Nuestra Señora de la Ética Laxa, Nuestra Señora de la Noche, Urca de Cinco Torres, Nuestra Señora Lujuriosa, Urca de Santa Sierra, Estreito de Belpoint, Local de Mergulho de Bobcat |
| Coleções | Cartas Colecionáveis | Vice City Narcos, Vice City Manatees, Vice City Club de Fútbol, Liberty City Penetrators, Liberty City Wrath, Los Santos Corkers, Los Santos Panic, Los Santos Pounders, Luta de Quintal, America's Next Top Hooker, Artistas do Delights, Dançarinas do Jack of Hearts, Dançarinas da NINE1NINE, Lendas do Ratface, Direitasa: Herói Americano, Universo da ED Comics |
| Coleções | Locais de Waink | Pontos de Interesse, Curiosidades, Esculturas |
| Coleções | Arte de Rua do Ahol | Geografias do Lixo - Pneus, - Aros, - Baldes, - Cadeiras |
| Coleções | — | Murais 1010 |
| Coleções | Exploração | Descobertas Subaquáticas, Revistas, livros e gibis, Meditações, Flamingos de cocaína, Playlists notáveis, Estilos de revista do Jason, Estilos de revista da Lucia, Tatuagens de revista, Relógios de luxo, Laboratórios de bala-gato, Caixas de saque amarelas, Contêineres da Scoop |
| Atividades | Esportes | Pesca, Caça, Minigolfe King Gator, Minigolfe Frontier, Desafio de golfe - Minigolfe Dino, - Leaf Links, - Monte Hailes, Basquete, Sinuca |
| Atividades | Corridas | VC Corre Solto, Biscoiteiros Animais, Pista Internacional de Gellhorn, Circuito Boone, Clube de Lama Caipiração |
| Atividades | Desafios de corrida | Desafio do Circuito Boone, Desafio da Pista de Gellhorn, Desafio de Ciclismo no Kalaga, Percurso de manobras de Tempo Aéreo do Clube de Lama, Desafio de Arrancada do Clube de Lama, Desafio de Subida de Colina do Clube de Lama, Desafio de Pista de Terra do Clube de Lama, Desafio Oval do Clube de Lama, Desafio de Corrida no Pântano do Clube de Lama, Percurso de Manobras de Motocross de Areias Poentes |
| Atividades | Estandes de Tiro | Rancho e Estande de Tiro Rodgers, Estande de Tiro Griffin |
| Atividades | Jogos | Bang For Your Buck, Street Trash 3: Dezombifier, Tenebrae Lux, Time Jackers: Rewind |
| Atividades | Acrobacias | Saltos Acrobáticos, Ponte Aérea, Voos de Faca, Base Jumps |
| Atividades | — | Drones da Top Fun |

## Sobreposição do OBS (live)

Migração: [`supabase/migrations/20261212223000_live_obs.sql`](../supabase/migrations/20261212223000_live_obs.sql). Decisão em [ADR-0008](adr/0008-sobreposicao-do-obs-com-link-secreto.md).

A página `obs.html`, aberta no OBS sem login, mostra o local que o dono pôs na live (US-17). A tabela `sobreposicoes` guarda, por usuário, a **chave** do link (`/obs.html#chave=<uuid>`) e o local da live (`local_id`, nulo = nenhum).

| Quem | Tabela `sobreposicoes` | `nova_chave_da_live()` | `local_na_live(chave)` |
|---|---|---|---|
| Anônimo (a página no OBS) | nada | não | sim |
| Logado | ler a própria linha; alterar só `local_id`, para um local dele ou nulo | sim | sim |

- **A chave sai sempre do banco.** Nem o dono cria a linha ou escreve a chave direto (sem `insert`; `update` só na coluna `local_id`). `nova_chave_da_live()` cria a linha na primeira vez e, depois, troca a chave (`gen_random_uuid()`, 122 bits aleatórios): o link antigo para de valer na hora, e o local da live fica.
- **`local_na_live(chave)`** é a única leitura sem login de todo o banco. Devolve um JSON com só o que a sobreposição mostra, e nada mais (o teste confere as chaves exatas):

  ```json
  {
    "local": {
      "nome": "Galpão do porto",
      "regiao": "Vice City",
      "itens": ["Colete", "Pistola"],
      "x": 0.55,
      "y": 0.6,
      "tipo": { "nome": "Armas", "cor": "#e4572e", "icone": "pistola" }
    }
  }
  ```

  O `icone` é o do pino, como no app: o da classe do local, se ela tiver um (#72), ou o do tipo. Nunca a pauta, o "como chegar" (`detalhes`), os prints, a situação, o "já peguei", nem os ids. Sem local na live: `{"local": null}`. Chave que não existe (ou já trocada): `null`, sem dizer se ela existiu.
- As duas funções são `security definer` (passam por cima da RLS, por isso filtram elas mesmas) e fixam `search_path = ''`. `local_na_live` ainda exige que o local seja do mesmo dono da chave (defesa extra, além da política).
- Excluir o local tira da live (`on delete set null`); excluir a conta apaga a linha (`on delete cascade`).

## Storage

Migração: [`supabase/migrations/20261201153501_bucket_prints.sql`](../supabase/migrations/20261201153501_bucket_prints.sql).

- Bucket **privado** `prints`, limite de **5 MB** por arquivo, só `image/jpeg`, `image/png` e `image/webp` (RN-04). O limite e os tipos são conferidos pela API do Storage no envio. Os prints abrem por URL assinada, de 1 hora.
- Caminho: `{user_id}/{local_id}/{uuid}.webp` (`.jpg` quando o navegador não gera WebP, como o Safari), igual ao `prints.caminho` (o banco confere). A primeira pasta é sempre o id do dono. O front-end reduz cada print para o lado maior de até 1920 px antes de enviar (RF-23) e grava `largura` e `altura` já reduzidas.
- Remover um print (RF-22) apaga o arquivo e depois a linha, na mesma ordem e pelo mesmo motivo da exclusão do local (abaixo): se falhar no meio, o print continua na lista e dá para tentar de novo.

| Política (em `storage.objects`) | Operação | Regra |
|---|---|---|
| `prints: dono vê os próprios arquivos` | ler | arquivo do bucket `prints` na pasta do usuário |
| `prints: dono envia para os próprios locais` | enviar | pasta do usuário, segunda pasta = um local dele, nada de subpastas |
| `prints: dono altera os próprios arquivos` | alterar / mover | parte de um arquivo dele e só vai para outro local dele |
| `prints: dono apaga os próprios arquivos` | apagar | arquivo do bucket `prints` na pasta do usuário |

Ver e apagar exigem só a pasta do dono, não o local: se um local for excluído antes dos arquivos, o dono ainda consegue achar e apagar o que sobrou. O Supabase só deixa apagar arquivos pela API do Storage (um gatilho recusa `delete` direto no banco).

- Excluir um local apaga as linhas de `prints` em cascata. Os **arquivos** são apagados pelo front-end antes de excluir o local (RN-05): `excluirLocal`, em `src/features/locais/api.ts`, lista a pasta `{owner_id}/{local_id}` (pega até arquivo sem linha em `prints`), apaga o que achar e só então exclui o local. Se falhar no meio, o local fica e tentar de novo termina o serviço; na ordem inversa, os arquivos ficariam órfãos sem jeito de tentar de novo. Uma rotina de limpeza de arquivos órfãos fica no backlog técnico (#33).

## Formato de exportação (RF-43)

```json
{
  "app": "mapa-leonida",
  "versao": 2,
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
      "prints": ["<user>/<local>/<uuid>.webp"]
    }
  ]
}
```

`classe` é o id da classe dentro do tipo (por exemplo, `"coupe"` num `"veiculo"`), ou `null`. Arquivos exportados antes das classes não têm o campo e continuam valendo.

A `versao` passou a 2 com a divisão de "Missões e atividades" (#70): num arquivo da versão 1 (ou do protótipo), `missao` quer dizer "Missões e atividades" e entra como Atividades, como os locais do banco; na versão 2, `missao` é Missões.

O arquivo não leva os ids nem as datas: ao importar, cada local é criado de novo, com o dono de quem importa. Os prints vão só como caminhos no Storage (os arquivos ficam no app).

O importador (`src/lib/importacao.ts`) também aceita o formato do protótipo, o texto do "Copiar dados": uma lista de objetos com `nome`, `categoria`, `regiao`, `itens`, `detalhes`, `pauta`, `status` com hífen, `coletado`, `x`, `y`. As coordenadas do protótipo já usam o mesmo sistema (ADR-0004). Regras da importação:

- Cada local passa pelos limites do formulário (RN-03). Sem nome ou fora dos limites, fica de fora e é contado.
- `a-confirmar` vira `a_confirmar`; tipo que não existe vira `outro`; classe que não existe, ou de outro tipo, fica de fora (o local entra sem classe); `x`/`y` fora de 0 a 1, ou só um dos dois, vira "sem posição" (RN-01, RN-02).
- Repetidos ficam de fora: mesmo nome (sem diferença de maiúsculas) e mesma posição de um local que já existe ou que já apareceu no arquivo. Assim, importar o backup depois de excluir alguns locais só traz os que faltam.
- Arquivo de uma versão mais nova (`versao` maior que 2) é recusado.
- Os locais entram num único `insert`: ou todos, ou nenhum.
- Para exportar, os caminhos dos prints vêm em páginas de 1000 (o limite de linhas por pedido do Supabase).
