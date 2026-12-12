-- Sobreposição para o OBS (issue #31, ADR-0008).
-- O dono escolhe no app o local que aparece na live; a página da sobreposição (obs.html),
-- aberta no OBS sem login, lê só esse local com a chave secreta do link.
-- Explicação de cada parte em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Uma linha por usuário: a chave do link e o local que está na live agora
-- ---------------------------------------------------------------------------

create table public.sobreposicoes (
  owner_id       uuid primary key default auth.uid() references auth.users on delete cascade,
  -- Segredo do link (122 bits aleatórios): quem tem o link vê o local da live, e só ele.
  chave          uuid not null unique default gen_random_uuid(),
  -- Nulo: nenhum local na live (a sobreposição fica vazia). Excluir o local tira da live.
  local_id       uuid references public.locais on delete set null,
  atualizado_em  timestamptz not null default now()
);

create index sobreposicoes_local_idx on public.sobreposicoes (local_id);

create trigger sobreposicoes_atualizado_em
  before update on public.sobreposicoes
  for each row execute function public.tocar_atualizado_em();

-- ---------------------------------------------------------------------------
-- Acesso: o dono lê a linha dele e troca só o local; a chave sai sempre do banco
-- ---------------------------------------------------------------------------

alter table public.sobreposicoes enable row level security;

-- Nada para anônimo. Para quem entrou: ler e trocar o local. Criar a linha e trocar a chave,
-- só pela função nova_chave_da_live (a chave nunca vem do navegador).
revoke all on public.sobreposicoes from anon, authenticated;
grant select on public.sobreposicoes to authenticated;
grant update (local_id) on public.sobreposicoes to authenticated;

create policy "sobreposicoes: dono lê e troca o local"
  on public.sobreposicoes for all
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      local_id is null
      or exists (
        select 1 from public.locais l
        where l.id = local_id and l.owner_id = (select auth.uid())
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Criar o link, ou trocar a chave (o link antigo para de funcionar na hora)
-- ---------------------------------------------------------------------------

create function public.nova_chave_da_live() returns uuid
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  nova uuid;
begin
  if usuario is null then
    raise exception 'Entre na conta para criar o link da live'
      using errcode = 'insufficient_privilege';
  end if;
  insert into public.sobreposicoes as s (owner_id) values (usuario)
  on conflict (owner_id) do update set chave = gen_random_uuid()
  returning s.chave into nova;
  return nova;
end
$$;

-- ---------------------------------------------------------------------------
-- O que a sobreposição lê: só o local da live do dono da chave, só estes campos
-- ---------------------------------------------------------------------------
-- Chave desconhecida: nulo. Nenhum local na live: {"local": null}. Nunca devolve a pauta,
-- "como chegar", os prints, a situação nem o "já peguei".

create function public.local_na_live(chave uuid) returns jsonb
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select jsonb_build_object(
    'local',
    case when l.id is null then null else jsonb_build_object(
      'nome', l.nome,
      'regiao', l.regiao,
      'itens', to_jsonb(l.itens),
      'x', l.x,
      'y', l.y,
      'tipo', jsonb_build_object('nome', c.nome, 'cor', c.cor, 'icone', c.icone)
    ) end
  )
  from public.sobreposicoes s
  left join public.locais l on l.id = s.local_id and l.owner_id = s.owner_id
  left join public.categorias c on c.id = l.categoria_id
  where s.chave = local_na_live.chave
$$;

-- O Supabase dá EXECUTE a todos (PUBLIC, anon e authenticated) em toda função nova.
revoke execute on function public.nova_chave_da_live() from public, anon;
grant execute on function public.nova_chave_da_live() to authenticated;
revoke execute on function public.local_na_live(uuid) from public;
grant execute on function public.local_na_live(uuid) to anon, authenticated;
