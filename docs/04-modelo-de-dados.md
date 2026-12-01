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

Os testes ficam em [`supabase/tests/`](../supabase/tests/) (TB-01 a TB-03, TB-05 e TB-06 em [06-testes.md](06-testes.md#políticas-do-banco)).

## Storage

- Bucket **privado** `prints`, limite de 5 MB por arquivo, tipos `image/jpeg`, `image/png`, `image/webp`.
- Caminho: `{user_id}/{local_id}/{uuid}.webp`, igual ao `prints.caminho` (o banco confere). A primeira pasta é sempre o id do dono.

```sql
-- Ponto de partida da migração do Storage (#8)
create policy "prints storage: dono lê e escreve na própria pasta"
  on storage.objects for all to authenticated
  using      (bucket_id = 'prints' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'prints' and (storage.foldername(name))[1] = (select auth.uid())::text);
```

- Excluir um local apaga as linhas de `prints` em cascata. Os **arquivos** são apagados pelo front-end antes de excluir o local (RN-05). Uma rotina de limpeza de arquivos órfãos fica no backlog técnico.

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

O importador também aceita o formato do protótipo (lista de objetos com `nome`, `categoria`, `regiao`, `itens`, `detalhes`, `pauta`, `status` com hífen, `coletado`, `x`, `y`). As coordenadas do protótipo já usam o mesmo sistema (ADR-0004).
