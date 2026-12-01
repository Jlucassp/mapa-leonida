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
    text caminho "prints/{user}/{local}/{uuid}.webp"
    int largura
    int altura
    int ordem
    timestamptz criado_em
  }
```

## SQL de referência

A versão oficial fica em `supabase/migrations/`. Este é o ponto de partida da primeira migração (issue do marco M2).

```sql
-- Categorias: tabela de referência, só leitura para usuários
create table public.categorias (
  id     text primary key,
  nome   text not null,
  cor    text not null check (cor ~ '^#[0-9a-fA-F]{6}$'),
  icone  text not null,
  ordem  int  not null default 0
);

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('arma',         'Armas',                '#e4572e', 'crosshair', 1),
  ('veiculo',      'Veículos',             '#2a7de1', 'car',       2),
  ('colecionavel', 'Colecionáveis',        '#d9a106', 'star',      3),
  ('dinheiro',     'Dinheiro',             '#2f9e66', 'banknote',  4),
  ('missao',       'Missões e atividades', '#8e5bd6', 'flag',      5),
  ('servico',      'Lojas e serviços',     '#d6406f', 'shopping-bag', 6),
  ('segredo',      'Segredos',             '#0e9b9b', 'eye',       7),
  ('outro',        'Outros',               '#6b7280', 'circle',    8);

create table public.locais (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users on delete cascade,
  nome           text not null check (char_length(nome) between 1 and 120),
  categoria_id   text not null default 'outro' references public.categorias,
  regiao         text check (char_length(regiao) <= 80),
  itens          text[] not null default '{}' check (cardinality(itens) <= 50),
  detalhes       text check (char_length(detalhes) <= 4000),
  pauta          text check (char_length(pauta) <= 2000),
  status         text not null default 'confirmado' check (status in ('confirmado','a_confirmar')),
  coletado       boolean not null default false,
  x              double precision check (x between 0 and 1),
  y              double precision check (y between 0 and 1),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  check ((x is null) = (y is null))   -- os dois ou nenhum
);
create index locais_owner_idx on public.locais (owner_id);

create table public.prints (
  id         uuid primary key default gen_random_uuid(),
  local_id   uuid not null references public.locais on delete cascade,
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  caminho    text not null unique,
  largura    int,
  altura     int,
  ordem      int not null default 0,
  criado_em  timestamptz not null default now()
);
create index prints_local_idx on public.prints (local_id);

-- Atualiza "atualizado_em" sozinho
create function public.tocar_atualizado_em() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
create trigger locais_atualizado_em before update on public.locais
  for each row execute function public.tocar_atualizado_em();

-- Limite de 10 prints por local (RN-04)
create function public.limitar_prints() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.prints where local_id = new.local_id) >= 10 then
    raise exception 'Limite de 10 prints por local';
  end if;
  return new;
end $$;
create trigger prints_limite before insert on public.prints
  for each row execute function public.limitar_prints();
```

## Políticas de acesso (RLS)

```sql
alter table public.categorias enable row level security;
alter table public.locais     enable row level security;
alter table public.prints     enable row level security;

create policy "categorias: leitura para logados"
  on public.categorias for select to authenticated using (true);

create policy "locais: dono faz tudo"
  on public.locais for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "prints: dono faz tudo"
  on public.prints for all to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and exists (select 1 from public.locais l where l.id = local_id and l.owner_id = auth.uid())
  );
```

## Storage

- Bucket **privado** `prints`, limite de 5 MB por arquivo, tipos `image/jpeg`, `image/png`, `image/webp`.
- Caminho: `{user_id}/{local_id}/{uuid}.webp`. A primeira pasta é sempre o id do dono.

```sql
create policy "prints storage: dono lê e escreve na própria pasta"
  on storage.objects for all to authenticated
  using      (bucket_id = 'prints' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'prints' and (storage.foldername(name))[1] = auth.uid()::text);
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
