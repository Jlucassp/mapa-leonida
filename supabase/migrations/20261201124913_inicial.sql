-- Migração inicial do Mapa de Leonida (issue #7).
-- Tabelas, gatilhos, tipos padrão (RN-06) e políticas de acesso (RLS, ADR-0005).
-- Explicação de cada parte em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Categorias (tipos de local): referência, só leitura para quem está logado
-- ---------------------------------------------------------------------------

create table public.categorias (
  id     text primary key,
  nome   text not null,
  cor    text not null check (cor ~ '^#[0-9a-fA-F]{6}$'),
  icone  text not null,
  ordem  int  not null default 0
);

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('arma',         'Armas',                '#e4572e', 'crosshair',    1),
  ('veiculo',      'Veículos',             '#2a7de1', 'car',          2),
  ('colecionavel', 'Colecionáveis',        '#d9a106', 'star',         3),
  ('dinheiro',     'Dinheiro',             '#2f9e66', 'banknote',     4),
  ('missao',       'Missões e atividades', '#8e5bd6', 'flag',         5),
  ('servico',      'Lojas e serviços',     '#d6406f', 'shopping-bag', 6),
  ('segredo',      'Segredos',             '#0e9b9b', 'eye',          7),
  ('outro',        'Outros',               '#6b7280', 'circle',       8);

-- ---------------------------------------------------------------------------
-- Locais
-- ---------------------------------------------------------------------------

-- RN-03: cada item tem de 1 a 120 caracteres (o limite de 50 itens fica na tabela).
create function public.itens_validos(itens text[]) returns boolean
  language sql
  immutable
  set search_path = ''
as $$
  select coalesce(bool_and(item is not null and char_length(btrim(item)) between 1 and 120), true)
  from unnest(itens) as item
$$;

create table public.locais (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users on delete cascade,
  nome           text not null check (btrim(nome) <> '' and char_length(nome) <= 120),
  categoria_id   text not null default 'outro' references public.categorias,
  regiao         text check (char_length(regiao) <= 80),
  itens          text[] not null default '{}'
                   check (cardinality(itens) <= 50 and public.itens_validos(itens)),
  detalhes       text check (char_length(detalhes) <= 4000),
  pauta          text check (char_length(pauta) <= 2000),
  status         text not null default 'confirmado' check (status in ('confirmado', 'a_confirmar')),
  coletado       boolean not null default false,
  x              double precision check (x between 0 and 1),  -- ADR-0004
  y              double precision check (y between 0 and 1),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  check ((x is null) = (y is null))  -- os dois ou nenhum (RN-02)
);

create index locais_owner_idx on public.locais (owner_id);
create index locais_categoria_idx on public.locais (categoria_id);

-- ---------------------------------------------------------------------------
-- Prints (os arquivos ficam no Storage; aqui vai o caminho de cada um)
-- ---------------------------------------------------------------------------

create table public.prints (
  id         uuid primary key default gen_random_uuid(),
  local_id   uuid not null references public.locais on delete cascade,
  owner_id   uuid not null default auth.uid() references auth.users on delete cascade,
  -- Caminho dentro do bucket "prints": {owner_id}/{local_id}/{arquivo}
  caminho    text not null unique
               check (caminho like owner_id::text || '/' || local_id::text || '/_%'),
  largura    int check (largura > 0),
  altura     int check (altura > 0),
  ordem      int not null default 0,
  criado_em  timestamptz not null default now()
);

create index prints_local_idx on public.prints (local_id);
create index prints_owner_idx on public.prints (owner_id);

-- ---------------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------------

-- "atualizado_em" acompanha toda alteração de um local.
create function public.tocar_atualizado_em() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end
$$;

create trigger locais_atualizado_em
  before update on public.locais
  for each row execute function public.tocar_atualizado_em();

-- RN-04: até 10 prints por local. Trava o local antes de contar, para dois envios ao
-- mesmo tempo não passarem juntos do limite.
create function public.limitar_prints() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  perform 1 from public.locais where id = new.local_id for update;
  if (select count(*) from public.prints where local_id = new.local_id) >= 10 then
    raise exception 'Limite de 10 prints por local'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;

create trigger prints_limite
  before insert on public.prints
  for each row execute function public.limitar_prints();

-- ---------------------------------------------------------------------------
-- Políticas de acesso (RLS): cada usuário só vê e altera o que é dele
-- ---------------------------------------------------------------------------
-- `(select auth.uid())` em vez de `auth.uid()`: o Postgres calcula uma vez por consulta,
-- não uma vez por linha (recomendação do Supabase).

alter table public.categorias enable row level security;
alter table public.locais     enable row level security;
alter table public.prints     enable row level security;

-- Defesa extra: o Supabase dá todos os privilégios a `anon` e `authenticated` por padrão.
-- Quem não entrou não acessa nada (a RLS já negava; agora nem chega nela), e ninguém de
-- fora pode TRUNCATE, que apaga tudo ignorando a RLS.
revoke all on public.categorias, public.locais, public.prints from anon;
revoke truncate on public.categorias, public.locais, public.prints from authenticated;

create policy "categorias: leitura para logados"
  on public.categorias for select
  to authenticated
  using (true);

create policy "locais: dono faz tudo"
  on public.locais for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "prints: dono faz tudo"
  on public.prints for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.locais l
      where l.id = local_id and l.owner_id = (select auth.uid())
    )
  );
