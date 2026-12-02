# 04 · Modelo de dados

## Diagrama

```mermaid
erDiagram
  AUTH_USERS ||--o{ LOCAIS : "dono"
  CATEGORIAS ||--o{ LOCAIS : "tipo"
  LOCAIS ||--o{ PRINTS : "tem"
  AUTH_USERS ||--o{ PRINTS : "dono"

  CATEGORIAS {
    text id PK "arma, veiculo..."
    text nome
    text cor "hex"
    text icone "nome do ícone"
    int ordem
  }
  LOCAIS {
    uuid id PK
    uuid owner_id FK
    text nome
    text categoria_id FK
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
```

## Migração e o que o banco garante

O SQL oficial é [`supabase/migrations/20261201124913_inicial.sql`](../supabase/migrations/20261201124913_inicial.sql); os tipos TypeScript saem dele (`npm run db:types` → `src/types/database.ts`). Toda mudança no banco é uma migração nova, nunca edição de uma já aplicada.

| Regra | Onde | Requisito |
|---|---|---|
| Nome obrigatório, sem ser só espaços, até 120 caracteres | `check` em `locais.nome` | RN-03 |
| Até 50 itens; cada item com 1 a 120 caracteres | `check` + função `itens_validos` | RN-03 |
| `x` e `y` entre 0 e 1, os dois ou nenhum | `check` em `locais` | RN-01, RN-02 |
| Situação `confirmado` ou `a_confirmar` | `check` em `locais.status` | RN-07 |
| Tipo precisa existir; padrão `outro` | chave estrangeira para `categorias` | RN-06 |
| 8 tipos padrão | `insert` na migração | RN-06 |
| `atualizado_em` muda sozinho a cada alteração | gatilho `locais_atualizado_em` | — |
| Até 10 prints por local, inclusive em envios simultâneos ou em lote | gatilho `prints_limite` (trava o local antes de contar) | RN-04 |
| Caminho do print = `{owner_id}/{local_id}/{arquivo}`, sem o nome do bucket | `check` em `prints.caminho` | ADR-0005 |
| Excluir local exclui as linhas dos prints; excluir a conta exclui tudo dela | `on delete cascade` | RN-05 |

As funções da migração fixam `search_path = ''` (proteção recomendada pelo Supabase contra troca de esquema).

## Políticas de acesso (RLS)

RLS ligada nas três tabelas (ADR-0005). Nas políticas, `(select auth.uid())` em vez de `auth.uid()`: o Postgres calcula uma vez por consulta, não por linha.

| Tabela | Política | Quem | O que permite |
|---|---|---|---|
| `categorias` | `categorias: leitura para logados` | logado | só ler |
| `locais` | `locais: dono faz tudo` | logado | tudo, se `owner_id` for o dele (inclusive o valor novo, numa alteração) |
| `prints` | `prints: dono faz tudo` | logado | tudo, se `owner_id` for o dele e o local também for dele |

Além da RLS:

- **Anônimo (sem login) não tem nenhum privilégio** nas tabelas (`revoke all ... from anon`). O Supabase dá todos por padrão; aqui a RLS já negava, e agora o pedido nem chega nela.
- **Ninguém de fora pode `TRUNCATE`**, que apaga a tabela inteira ignorando a RLS (`revoke truncate ... from authenticated`).

Os testes ficam em [`supabase/tests/`](../supabase/tests/) (TB-01 a TB-06 em [06-testes.md](06-testes.md#políticas-do-banco)).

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
  "versao": 1,
  "exportado_em": "2026-12-01T12:00:00Z",
  "locais": [
    {
      "nome": "Galpão do porto",
      "categoria": "arma",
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

O arquivo não leva os ids nem as datas: ao importar, cada local é criado de novo, com o dono de quem importa. Os prints vão só como caminhos no Storage (os arquivos ficam no app).

O importador (`src/lib/importacao.ts`) também aceita o formato do protótipo, o texto do "Copiar dados": uma lista de objetos com `nome`, `categoria`, `regiao`, `itens`, `detalhes`, `pauta`, `status` com hífen, `coletado`, `x`, `y`. As coordenadas do protótipo já usam o mesmo sistema (ADR-0004). Regras da importação:

- Cada local passa pelos limites do formulário (RN-03). Sem nome ou fora dos limites, fica de fora e é contado.
- `a-confirmar` vira `a_confirmar`; tipo que não existe vira `outro`; `x`/`y` fora de 0 a 1, ou só um dos dois, vira "sem posição" (RN-01, RN-02).
- Repetidos ficam de fora: mesmo nome (sem diferença de maiúsculas) e mesma posição de um local que já existe ou que já apareceu no arquivo. Assim, importar o backup depois de excluir alguns locais só traz os que faltam.
- Arquivo de uma versão mais nova (`versao` maior que 1) é recusado.
- Os locais entram num único `insert`: ou todos, ou nenhum.
- Para exportar, os caminhos dos prints vêm em páginas de 1000 (o limite de linhas por pedido do Supabase).
