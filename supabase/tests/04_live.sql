-- Sobreposição para o OBS (#31, ADR-0008; só do admin desde a #80, ADR-0009): TB-07 e
-- TB-08 de docs/06-testes.md. TB-07: sem login, a chave do link de um admin lê só o local
-- da live, só os campos da sobreposição. TB-08: só o admin cria o link; ele mexe só na
-- própria linha, põe na live qualquer local do mapa e não escolhe a chave.
-- Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

-- ---------------------------------------------------------------------------
-- Estrutura: RLS, política, privilégios e as duas funções
-- ---------------------------------------------------------------------------
select policies_are('public', 'sobreposicoes', array['sobreposicoes: admin lê e troca o local']);
select table_privs_are('public', 'sobreposicoes', 'anon', array[]::text[], 'anônimo sem privilégio');
select table_privs_are(
  'public', 'sobreposicoes', 'authenticated', array['SELECT'],
  'logado: na tabela, só ler (nada de criar, apagar ou TRUNCATE)'
);
select column_privs_are(
  'public', 'sobreposicoes', 'local_id', 'authenticated', array['SELECT', 'UPDATE'],
  'logado troca só o local_id'
);
select column_privs_are(
  'public', 'sobreposicoes', 'chave', 'authenticated', array['SELECT'],
  'logado não escreve a chave'
);
select function_privs_are(
  'public', 'local_na_live', array['uuid'], 'anon', array['EXECUTE'],
  'anônimo (o OBS) chama local_na_live'
);
select function_privs_are(
  'public', 'nova_chave_da_live', array[]::text[], 'anon', array[]::text[],
  'anônimo não chama nova_chave_da_live'
);
select function_privs_are(
  'public', 'nova_chave_da_live', array[]::text[], 'authenticated', array['EXECUTE'],
  'logado chama nova_chave_da_live'
);
select is_definer('public', 'local_na_live', array['uuid'], 'local_na_live roda como o dono');
select ok(
  (select bool_and(proconfig @> array['search_path=""']) from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('local_na_live', 'nova_chave_da_live')),
  'as duas funções fixam search_path vazio'
);

-- ---------------------------------------------------------------------------
-- Dados: A, o admin, com dois locais (um com pauta e "já peguei"); B, usuário padrão, com
-- um local e a linha da live de antes do mapa aberto (como postgres, sem a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais
  (id, owner_id, nome, categoria_id, regiao, itens, detalhes, status, x, y)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Galpão do porto', 'arma', 'Vice City', array['Colete', 'Pistola'],
   'Entrar pelo portão dos fundos', 'a_confirmar', 0.42, 0.67),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Mirante', 'outro', null, '{}', null, 'confirmado', null, null),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'Local de B', 'veiculo', 'Norte', array['Moto'], 'Segredo de B', 'confirmado', 0.5, 0.5);

insert into public.pautas (local_id, texto) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Armas grátis no começo');
insert into public.encontrados (user_id, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001');

insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('22222222-2222-2222-2222-222222222222', 'b0b0b0b0-0000-4000-8000-000000000001',
   'bbbbbbbb-0000-0000-0000-000000000001');

-- ===========================================================================
-- TB-08: como B, usuário padrão
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select throws_ok(
  'select public.nova_chave_da_live()', '42501', 'Só o admin cria o link da live',
  'TB-08: quem não é admin não cria o link'
);
select is_empty('select 1 from public.sobreposicoes', 'TB-08: nem vê a linha antiga dele');
select is_empty(
  $$ update public.sobreposicoes set local_id = null returning 1 $$,
  'TB-08: nem troca o local dela'
);

-- ===========================================================================
-- TB-08: como A, o admin
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is_empty('select 1 from public.sobreposicoes', 'TB-08: A não vê a linha de B (e ainda não tem a dele)');

-- Criar o link: a linha nasce com o dono do login, uma chave nova e nada na live.
select lives_ok(
  $$ select set_config('teste.chave_de_a', public.nova_chave_da_live()::text, true) $$,
  'A cria o link da live'
);
select results_eq(
  $$ select owner_id, chave::text, local_id from public.sobreposicoes $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid, current_setting('teste.chave_de_a'), null::uuid) $$,
  'a linha é de A, com a chave que a função devolveu e nenhum local na live'
);

select isnt_empty(
  $$ update public.sobreposicoes set local_id = 'bbbbbbbb-0000-0000-0000-000000000001' returning 1 $$,
  'TB-08: o admin põe na live qualquer local do mapa, também um de outro dono'
);
select isnt_empty(
  $$ update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000001' returning 1 $$,
  'A põe um local seu na live'
);
select throws_ok(
  $$ update public.sobreposicoes set local_id = 'cccccccc-0000-0000-0000-000000000009' $$,
  '42501', null, 'TB-08: um local que não existe, não'
);
select throws_ok(
  $$ update public.sobreposicoes set chave = 'a0a0a0a0-0000-4000-8000-000000000001' $$,
  '42501', null, 'TB-08: A não escolhe a própria chave'
);
select throws_ok(
  $$ insert into public.sobreposicoes (owner_id) values ('11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'TB-08: A não cria a linha sem a função'
);
select throws_ok(
  $$ delete from public.sobreposicoes $$,
  '42501', null, 'TB-08: A não apaga a linha'
);
select is_empty(
  $$ update public.sobreposicoes set local_id = null
     where owner_id = '22222222-2222-2222-2222-222222222222' returning 1 $$,
  'TB-08: A não tira da live o local de B'
);

-- Trocar o link: outra chave, o mesmo local na live.
select isnt(
  public.nova_chave_da_live()::text, current_setting('teste.chave_de_a'),
  'trocar o link gera outra chave'
);
select is(
  (select local_id from public.sobreposicoes),
  'aaaaaaaa-0000-0000-0000-000000000001'::uuid,
  'trocar o link não tira o local da live'
);
select set_config('teste.chave_nova_de_a', (select chave::text from public.sobreposicoes), true);

-- ===========================================================================
-- TB-07: anônimo (a página no OBS, sem login)
-- ===========================================================================
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select 1 from public.sobreposicoes', '42501', null, 'TB-07: anônimo não lê a tabela');
select throws_ok(
  'select public.nova_chave_da_live()', '42501', null, 'TB-07: anônimo não cria link'
);
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid),
  '{"local": {"nome": "Galpão do porto", "regiao": "Vice City", "itens": ["Colete", "Pistola"],
    "x": 0.42, "y": 0.67, "tipo": {"nome": "Armas", "cor": "#e4572e", "icone": "pistola"},
    "print": null}}'::jsonb,
  'TB-07: com a chave, o local da live: nome, região, itens, posição, tipo e o print (#93)'
);
select results_eq(
  $$ select jsonb_object_keys(public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid)->'local')
     order by 1 $$,
  array['itens', 'nome', 'print', 'regiao', 'tipo', 'x', 'y'],
  'TB-07: nada de pauta, descrição, situação, "já peguei" ou ids; dos prints, só o primeiro'
);
select is(
  public.local_na_live('b0b0b0b0-0000-4000-8000-000000000001'), null,
  'TB-07: a chave de quem não é admin não mostra nada'
);
select is(
  public.local_na_live(current_setting('teste.chave_de_a')::uuid), null,
  'TB-07: a chave trocada não vale mais'
);
select is(
  public.local_na_live('c0c0c0c0-0000-4000-8000-000000000001'), null,
  'TB-07: chave que não existe: nulo'
);

-- ===========================================================================
-- Nada na live, local sem posição, local excluído (como postgres)
-- ===========================================================================
reset role;

update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000002'
  where owner_id = '11111111-1111-1111-1111-111111111111';
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid)->'local',
  '{"nome": "Mirante", "regiao": null, "itens": [], "x": null, "y": null,
    "tipo": {"nome": "Outros", "cor": "#6b7280", "icone": "circle"}, "print": null}'::jsonb,
  'local sem posição nem região: x, y e região nulos'
);

update public.sobreposicoes set local_id = null
  where owner_id = '11111111-1111-1111-1111-111111111111';
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid),
  '{"local": null}'::jsonb,
  'nenhum local na live: {"local": null}'
);

update public.sobreposicoes set local_id = 'bbbbbbbb-0000-0000-0000-000000000001'
  where owner_id = '11111111-1111-1111-1111-111111111111';
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid)->'local'->>'nome',
  'Local de B',
  'a chave do admin mostra um local de outro dono'
);
delete from public.locais where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select local_id from public.sobreposicoes where owner_id = '11111111-1111-1111-1111-111111111111'),
  null,
  'excluir o local tira ele da live'
);
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid),
  '{"local": null}'::jsonb,
  'e a sobreposição fica vazia'
);

-- Quem deixa de ser admin perde a live: o link para de mostrar o local.
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000001'
  where owner_id = '11111111-1111-1111-1111-111111111111';
delete from public.admins where user_id = '11111111-1111-1111-1111-111111111111';
select is(
  public.local_na_live(current_setting('teste.chave_nova_de_a')::uuid), null,
  'sem ser admin, a chave não mostra mais nada'
);

-- Excluir a conta apaga a linha (e o link para de funcionar).
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is_empty(
  $$ select 1 from public.sobreposicoes where owner_id = '11111111-1111-1111-1111-111111111111' $$,
  'excluir a conta apaga a linha da live'
);

select * from finish();
rollback;
