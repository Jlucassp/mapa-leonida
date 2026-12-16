-- Admin e usuário padrão: mapa aberto e sugestões com aprovação (issue #80, ADR-0009).
--
-- O mapa deixa de ser pessoal:
-- - sem login, qualquer um vê os locais, as categorias, as classes e os prints;
-- - só o admin cria, altera e exclui locais e prints, usa a live, exporta e importa;
-- - quem entrou (usuário padrão) manda sugestões: local novo, mudança num local ou um
--   problema. Nada da sugestão aparece no mapa antes de o admin aprovar;
-- - a pauta (ideia de vídeo) sai de `locais` para `pautas`, que só o admin lê;
-- - o "já peguei" sai de `locais` para `encontrados`, um por usuário.
--
-- Quem é admin fica em `admins`. A migração não marca ninguém: o João se marca no SQL
-- Editor do Supabase (docs/10-setup.md), e o e-mail dele não entra no código.
-- Explicação de cada parte em docs/04-modelo-de-dados.md.

-- ===========================================================================
-- Admins
-- ===========================================================================

create table public.admins (
  user_id    uuid primary key references auth.users on delete cascade,
  criado_em  timestamptz not null default now()
);

-- Sem políticas: ninguém lê nem escreve pela API. Quem entrou só pergunta "sou admin?",
-- pela função abaixo.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- `security definer`: lê `admins` sem abrir a tabela. Sem login, devolve falso.
create function public.eh_admin() returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

revoke execute on function public.eh_admin() from public;
grant execute on function public.eh_admin() to anon, authenticated;

-- ===========================================================================
-- Pautas: a ideia de vídeo de cada local, só do admin
-- ===========================================================================

create table public.pautas (
  local_id       uuid primary key references public.locais on delete cascade,
  texto          text not null check (btrim(texto) <> '' and char_length(texto) <= 2000),
  atualizado_em  timestamptz not null default now()
);

create trigger pautas_atualizado_em
  before update on public.pautas
  for each row execute function public.tocar_atualizado_em();

-- As pautas que já existem vêm junto (as vazias não: vazio é "sem pauta").
insert into public.pautas (local_id, texto)
select id, pauta from public.locais where pauta is not null and btrim(pauta) <> '';

alter table public.pautas enable row level security;
revoke all on public.pautas from anon;
revoke truncate on public.pautas from authenticated;

create policy "pautas: só o admin"
  on public.pautas for all
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

-- ===========================================================================
-- Encontrados: o "já peguei" de cada usuário
-- ===========================================================================

create table public.encontrados (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  local_id   uuid not null references public.locais on delete cascade,
  criado_em  timestamptz not null default now(),
  primary key (user_id, local_id)
);

create index encontrados_local_idx on public.encontrados (local_id);

-- O "já peguei" de antes era do dono do local: continua dele.
insert into public.encontrados (user_id, local_id)
select owner_id, id from public.locais where coletado;

alter table public.encontrados enable row level security;
revoke all on public.encontrados from anon, authenticated;
grant select, insert, delete on public.encontrados to authenticated;

create policy "encontrados: cada um os seus"
  on public.encontrados for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- As duas colunas saem de locais: a tabela fica só com o que é público.
alter table public.locais drop column pauta;
alter table public.locais drop column coletado;

-- ===========================================================================
-- Leitura para todos; escrita só do admin
-- ===========================================================================
-- `(select public.eh_admin())`: o Postgres calcula uma vez por consulta, não por linha.

grant select on public.categorias, public.classes, public.locais, public.prints to anon;

drop policy "categorias: leitura para logados" on public.categorias;
create policy "categorias: leitura para todos"
  on public.categorias for select
  to anon, authenticated
  using (true);

drop policy "classes: leitura para logados" on public.classes;
create policy "classes: leitura para todos"
  on public.classes for select
  to anon, authenticated
  using (true);

-- Locais ----------------------------------------------------------------------
-- `owner_id` continua: é quem criou o local, e a pasta dos prints dele no Storage. Ninguém
-- troca o dono, o id nem as datas pela API.
revoke update on public.locais from authenticated;
grant update (nome, categoria_id, classe_id, regiao, itens, detalhes, status, x, y)
  on public.locais to authenticated;

drop policy "locais: dono faz tudo" on public.locais;

create policy "locais: todos veem"
  on public.locais for select
  to anon, authenticated
  using (true);

create policy "locais: admin cria"
  on public.locais for insert
  to authenticated
  with check ((select public.eh_admin()) and owner_id = (select auth.uid()));

create policy "locais: admin altera"
  on public.locais for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "locais: admin exclui"
  on public.locais for delete
  to authenticated
  using ((select public.eh_admin()));

-- Prints ----------------------------------------------------------------------
-- O print é do dono do local (a pasta é a dele), mesmo quando quem envia é o admin.
revoke update on public.prints from authenticated;
grant update (ordem) on public.prints to authenticated;

drop policy "prints: dono faz tudo" on public.prints;

create policy "prints: todos veem"
  on public.prints for select
  to anon, authenticated
  using (true);

create policy "prints: admin envia"
  on public.prints for insert
  to authenticated
  with check (
    (select public.eh_admin())
    and exists (
      select 1 from public.locais l
      where l.id = prints.local_id and l.owner_id = prints.owner_id
    )
  );

create policy "prints: admin altera"
  on public.prints for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "prints: admin apaga"
  on public.prints for delete
  to authenticated
  using ((select public.eh_admin()));

-- Arquivos dos prints (bucket "prints") -------------------------------------------
-- O bucket continua privado: o app mostra por URL assinada, que agora qualquer um pode
-- pedir. Caminho: {owner_id do local}/{local_id}/{arquivo}, o mesmo de prints.caminho.

drop policy "prints: dono vê os próprios arquivos" on storage.objects;
drop policy "prints: dono envia para os próprios locais" on storage.objects;
drop policy "prints: dono altera os próprios arquivos" on storage.objects;
drop policy "prints: dono apaga os próprios arquivos" on storage.objects;

create policy "prints: todos veem os arquivos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'prints');

create policy "prints: admin envia para um local"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'prints'
    and (select public.eh_admin())
    and array_length(storage.foldername(name), 1) = 2
    and exists (
      select 1 from public.locais l
      where l.owner_id::text = (storage.foldername(name))[1]
        and l.id::text = (storage.foldername(name))[2]
    )
  );

create policy "prints: admin move os arquivos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'prints' and (select public.eh_admin()))
  with check (
    bucket_id = 'prints'
    and (select public.eh_admin())
    and array_length(storage.foldername(name), 1) = 2
    and exists (
      select 1 from public.locais l
      where l.owner_id::text = (storage.foldername(name))[1]
        and l.id::text = (storage.foldername(name))[2]
    )
  );

create policy "prints: admin apaga os arquivos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'prints' and (select public.eh_admin()));

-- ===========================================================================
-- Sugestões
-- ===========================================================================
-- novo:     `dados` com os campos do local (e o ponto); ao aprovar, `local_id` = o local criado.
-- mudanca:  o local e `dados` com os campos como ficariam; ao aprovar, a mudança é aplicada.
-- problema: o local e um texto curto; o admin marca como resolvido.
-- Recusar apaga a sugestão (e o app apaga os prints dela).

create table public.sugestoes (
  id             uuid primary key default gen_random_uuid(),
  autor_id       uuid not null default auth.uid() references auth.users on delete cascade,
  tipo           text not null check (tipo in ('novo', 'mudanca', 'problema')),
  local_id       uuid references public.locais on delete cascade,
  dados          jsonb check (
                   dados is null
                   or (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 20000)
                 ),
  texto          text check (texto is null or (btrim(texto) <> '' and char_length(texto) <= 500)),
  situacao       text not null default 'aguardando'
                   check (situacao in ('aguardando', 'aprovada', 'resolvida')),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  -- O que cada tipo leva.
  check (
    case tipo
      when 'novo' then dados is not null and texto is null
                       and (local_id is null or situacao = 'aprovada')
      when 'mudanca' then local_id is not null and dados is not null and texto is null
      else local_id is not null and dados is null and texto is not null
    end
  ),
  -- Local novo e mudança são aprovados; problema é resolvido.
  check (
    situacao = 'aguardando'
    or (situacao = 'aprovada' and tipo <> 'problema')
    or (situacao = 'resolvida' and tipo = 'problema')
  )
);

create index sugestoes_autor_idx on public.sugestoes (autor_id);
create index sugestoes_local_idx on public.sugestoes (local_id);
create index sugestoes_situacao_idx on public.sugestoes (situacao);

create trigger sugestoes_atualizado_em
  before update on public.sugestoes
  for each row execute function public.tocar_atualizado_em();

-- RN-08: até 20 sugestões aguardando por usuário (o mapa é aberto: um limite contra
-- enxurrada). A trava por autor faz dois envios ao mesmo tempo não passarem juntos.
create function public.limitar_sugestoes() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.autor_id::text, 0));
  if (select count(*) from public.sugestoes
      where autor_id = new.autor_id and situacao = 'aguardando') >= 20 then
    raise exception 'Limite de 20 sugestões aguardando'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;

create trigger sugestoes_limite
  before insert on public.sugestoes
  for each row execute function public.limitar_sugestoes();

alter table public.sugestoes enable row level security;

-- Quem entrou manda (id, tipo, local, dados e texto: o autor vem do login e a situação
-- nasce "aguardando"); o admin decide (situação e o local criado) e recusa (apaga).
revoke all on public.sugestoes from anon, authenticated;
grant select, delete on public.sugestoes to authenticated;
grant insert (id, tipo, local_id, dados, texto) on public.sugestoes to authenticated;
grant update (situacao, local_id) on public.sugestoes to authenticated;

create policy "sugestoes: autor e admin veem"
  on public.sugestoes for select
  to authenticated
  using (autor_id = (select auth.uid()) or (select public.eh_admin()));

create policy "sugestoes: quem entrou envia"
  on public.sugestoes for insert
  to authenticated
  with check (autor_id = (select auth.uid()) and situacao = 'aguardando');

create policy "sugestoes: admin decide"
  on public.sugestoes for update
  to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));

create policy "sugestoes: admin recusa"
  on public.sugestoes for delete
  to authenticated
  using ((select public.eh_admin()));

-- Prints das sugestões --------------------------------------------------------------
-- Como `prints`, mas num bucket à parte ("sugestoes"), privado: só o autor e o admin veem.
-- Caminho: {autor_id}/{sugestao_id}/{arquivo}. Ao aprovar, o app copia cada um para o
-- bucket "prints" e apaga daqui.

create table public.prints_sugeridos (
  id           uuid primary key default gen_random_uuid(),
  sugestao_id  uuid not null references public.sugestoes on delete cascade,
  autor_id     uuid not null default auth.uid() references auth.users on delete cascade,
  caminho      text not null unique
                 check (caminho like autor_id::text || '/' || sugestao_id::text || '/_%'),
  largura      int check (largura > 0),
  altura       int check (altura > 0),
  ordem        int not null default 0,
  criado_em    timestamptz not null default now()
);

create index prints_sugeridos_sugestao_idx on public.prints_sugeridos (sugestao_id);

-- RN-04 também aqui: até 10 prints por sugestão. A trava (por sugestão) faz dois envios
-- ao mesmo tempo não passarem juntos do limite.
create function public.limitar_prints_sugeridos() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.sugestao_id::text, 0));
  if (select count(*) from public.prints_sugeridos where sugestao_id = new.sugestao_id) >= 10 then
    raise exception 'Limite de 10 prints por sugestão'
      using errcode = 'check_violation';
  end if;
  return new;
end
$$;

create trigger prints_sugeridos_limite
  before insert on public.prints_sugeridos
  for each row execute function public.limitar_prints_sugeridos();

alter table public.prints_sugeridos enable row level security;
revoke all on public.prints_sugeridos from anon, authenticated;
grant select, delete on public.prints_sugeridos to authenticated;
grant insert (sugestao_id, caminho, largura, altura, ordem)
  on public.prints_sugeridos to authenticated;

create policy "prints_sugeridos: autor e admin veem"
  on public.prints_sugeridos for select
  to authenticated
  using (autor_id = (select auth.uid()) or (select public.eh_admin()));

-- Só numa sugestão sua, aguardando, de local novo ou de mudança.
create policy "prints_sugeridos: autor envia"
  on public.prints_sugeridos for insert
  to authenticated
  with check (
    autor_id = (select auth.uid())
    and exists (
      select 1 from public.sugestoes s
      where s.id = prints_sugeridos.sugestao_id
        and s.autor_id = (select auth.uid())
        and s.situacao = 'aguardando'
        and s.tipo <> 'problema'
    )
  );

create policy "prints_sugeridos: admin apaga"
  on public.prints_sugeridos for delete
  to authenticated
  using ((select public.eh_admin()));

-- Bucket "sugestoes": privado, até 5 MB, só JPG, PNG e WebP (RN-04) -------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sugestoes', 'sugestoes', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "sugestoes: autor e admin veem os arquivos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'sugestoes'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.eh_admin())
    )
  );

create policy "sugestoes: autor envia para a própria sugestão"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'sugestoes'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.sugestoes s
      where s.id::text = (storage.foldername(name))[2]
        and s.autor_id = (select auth.uid())
        and s.situacao = 'aguardando'
        and s.tipo <> 'problema'
    )
  );

-- O autor apaga um arquivo seu que ficou sem linha (o envio falhou no meio); o admin
-- apaga ao aprovar (depois de copiar) e ao recusar.
create policy "sugestoes: autor e admin apagam os arquivos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'sugestoes'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.eh_admin())
    )
  );

-- ===========================================================================
-- Live (OBS): só do admin
-- ===========================================================================
-- Os locais são do mapa (não de cada um): o admin põe qualquer local na live. A chave de
-- quem não é admin para de mostrar o local.

drop policy "sobreposicoes: dono lê e troca o local" on public.sobreposicoes;

create policy "sobreposicoes: admin lê e troca o local"
  on public.sobreposicoes for all
  to authenticated
  using (owner_id = (select auth.uid()) and (select public.eh_admin()))
  with check (
    owner_id = (select auth.uid())
    and (select public.eh_admin())
    and (local_id is null or exists (select 1 from public.locais l where l.id = local_id))
  );

create or replace function public.nova_chave_da_live() returns uuid
  language plpgsql
  volatile
  security definer
  set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  nova uuid;
begin
  if usuario is null or not public.eh_admin() then
    raise exception 'Só o admin cria o link da live'
      using errcode = 'insufficient_privilege';
  end if;
  insert into public.sobreposicoes as s (owner_id) values (usuario)
  on conflict (owner_id) do update set chave = gen_random_uuid()
  returning s.chave into nova;
  return nova;
end
$$;

-- Os mesmos campos de antes (ADR-0008): nada de pauta, "como chegar", prints, situação ou
-- "já peguei". Agora qualquer local do mapa, desde que a chave seja de um admin.
create or replace function public.local_na_live(chave uuid) returns jsonb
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
      'tipo', jsonb_build_object(
        'nome', c.nome,
        'cor', c.cor,
        'icone', coalesce(k.icone, p.icone, c.icone)
      )
    ) end
  )
  from public.sobreposicoes s
  join public.admins a on a.user_id = s.owner_id
  left join public.locais l on l.id = s.local_id
  left join public.categorias c on c.id = l.categoria_id
  left join public.classes k on k.id = l.classe_id
  left join public.classes p on p.id = k.pai_id
  where s.chave = local_na_live.chave
$$;
