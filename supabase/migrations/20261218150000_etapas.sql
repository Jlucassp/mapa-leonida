-- Etapas (issue #95, US-27): uma sequência com nome liga vários locais numa ordem, e cada local é
-- uma etapa. Ex.: o livro "Letal por Natureza", achado na casa do Jason no capítulo 1 e depois em
-- outros lugares; ou uma missão aleatória com partes, em que uma só libera depois da outra.
--
-- - Um local pode estar em mais de uma sequência, uma vez em cada.
-- - Todos leem (o mapa é aberto, ADR-0009); só o admin cria, muda e tira.
-- - Excluir o local tira as etapas dele; a sequência que fica sem etapas some junto.
-- Explicação em docs/04-modelo-de-dados.md.

-- ===========================================================================
-- Sequências
-- ===========================================================================

create table public.sequencias (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (btrim(nome) <> '' and char_length(nome) <= 120),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- O nome é o que o admin digita para achar a sequência: sem repetir (nem com outras maiúsculas
-- ou espaços nas pontas).
create unique index sequencias_nome_unico on public.sequencias (lower(btrim(nome)));

create trigger sequencias_atualizado_em
  before update on public.sequencias
  for each row execute function public.tocar_atualizado_em();

-- ===========================================================================
-- Etapas: o local na sequência, com a ordem
-- ===========================================================================
-- A ordem só ordena (de 0 em diante; buracos não importam): o app regrava a sequência inteira
-- quando um local entra no meio ou muda de lugar.

create table public.etapas (
  sequencia_id  uuid not null references public.sequencias on delete cascade,
  local_id      uuid not null references public.locais on delete cascade,
  ordem         int not null check (ordem >= 0),
  criado_em     timestamptz not null default now(),
  primary key (sequencia_id, local_id)
);

create index etapas_local_idx on public.etapas (local_id);

-- A sequência que fica sem etapas some: ao tirar a última etapa ou ao excluir o último local
-- dela. (Ao apagar a própria sequência, as etapas saem em cascata e aqui não há o que fazer.)
create function public.apagar_sequencia_vazia() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  delete from public.sequencias s
  where s.id = old.sequencia_id
    and not exists (select 1 from public.etapas e where e.sequencia_id = old.sequencia_id);
  return null;
end
$$;

create trigger etapas_sequencia_vazia
  after delete on public.etapas
  for each row execute function public.apagar_sequencia_vazia();

-- ===========================================================================
-- Leitura para todos; escrita só do admin (ADR-0009)
-- ===========================================================================
-- O upsert do app (`on conflict … do update`) regrava as três colunas da etapa: por isso o
-- update vale para elas. Ninguém troca o id nem as datas pela API.

alter table public.sequencias enable row level security;
alter table public.etapas enable row level security;

revoke all on public.sequencias, public.etapas from anon, authenticated;
grant select on public.sequencias, public.etapas to anon, authenticated;
grant insert (nome), update (nome), delete on public.sequencias to authenticated;
grant insert (sequencia_id, local_id, ordem), update (sequencia_id, local_id, ordem), delete
  on public.etapas to authenticated;

create policy "sequencias: todos veem"
  on public.sequencias for select
  to anon, authenticated
  using (true);

create policy "sequencias: admin cria"
  on public.sequencias for insert
  to authenticated
  with check ((select public.eh_admin()));

create policy "sequencias: admin altera"
  on public.sequencias for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "sequencias: admin exclui"
  on public.sequencias for delete
  to authenticated
  using ((select public.eh_admin()));

create policy "etapas: todos veem"
  on public.etapas for select
  to anon, authenticated
  using (true);

create policy "etapas: admin cria"
  on public.etapas for insert
  to authenticated
  with check ((select public.eh_admin()));

create policy "etapas: admin altera"
  on public.etapas for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "etapas: admin exclui"
  on public.etapas for delete
  to authenticated
  using ((select public.eh_admin()));
