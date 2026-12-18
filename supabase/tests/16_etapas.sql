-- Etapas (#95): TB-23 de docs/06-testes.md. As tabelas `sequencias` e `etapas`, o nome sem
-- repetir, um local uma vez em cada sequência, a ordem, a cascata ao excluir o local, a sequência
-- vazia que some, e quem lê (todos, também sem login, ADR-0009) e quem grava (só o admin). Roda
-- com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

-- ---------------------------------------------------------------------------
-- Estrutura, RLS e privilégios
-- ---------------------------------------------------------------------------
select has_table('public', 'sequencias', 'a tabela sequencias existe');
select has_table('public', 'etapas', 'a tabela etapas existe');
select col_is_pk('public', 'etapas', array['sequencia_id', 'local_id'], 'um local uma vez em cada sequência');
select ok(
  (select bool_and(rowsecurity) from pg_tables
   where schemaname = 'public' and tablename in ('sequencias', 'etapas')),
  'RLS ligada nas duas tabelas'
);
select policies_are(
  'public', 'sequencias',
  array['sequencias: todos veem', 'sequencias: admin cria', 'sequencias: admin altera',
        'sequencias: admin exclui']
);
select policies_are(
  'public', 'etapas',
  array['etapas: todos veem', 'etapas: admin cria', 'etapas: admin altera', 'etapas: admin exclui']
);
select table_privs_are('public', 'sequencias', 'anon', array['SELECT'], 'anônimo só lê sequencias');
select table_privs_are('public', 'etapas', 'anon', array['SELECT'], 'anônimo só lê etapas');
select ok(
  not has_table_privilege('authenticated', 'public.sequencias', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.etapas', 'TRUNCATE'),
  'logado não pode TRUNCATE nas tabelas das etapas'
);
select ok(
  not has_column_privilege('authenticated', 'public.sequencias', 'id', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.sequencias', 'criado_em', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.etapas', 'criado_em', 'UPDATE'),
  'ninguém troca o id nem as datas pela API'
);

-- ---------------------------------------------------------------------------
-- Dados: A é o admin; B, usuário padrão; três locais (como postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Casa do Jason', 0.5, 0.5),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Biblioteca', 0.4, 0.4),
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   'Sem posição', null, null);

insert into public.sequencias (id, nome) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Letal por Natureza');
insert into public.etapas (sequencia_id, local_id, ordem) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 0),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 1);

-- ---------------------------------------------------------------------------
-- Regras
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.sequencias (nome) values ('   ') $$,
  '23514', null, 'nome em branco é recusado'
);
select throws_ok(
  $$ insert into public.sequencias (nome) values (repeat('a', 121)) $$,
  '23514', null, 'nome com mais de 120 caracteres é recusado'
);
select lives_ok(
  $$ insert into public.sequencias (nome) values (repeat('a', 120)) $$,
  'nome com 120 caracteres é aceito'
);
select throws_ok(
  $$ insert into public.sequencias (nome) values ('  letal POR natureza ') $$,
  '23505', null, 'o mesmo nome, com outras maiúsculas ou espaços, é recusado'
);
select throws_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem) values
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 5) $$,
  '23505', null, 'o mesmo local duas vezes na sequência é recusado'
);
select throws_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem) values
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', -1) $$,
  '23514', null, 'ordem negativa é recusada'
);
select lives_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem) values
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000003', 2) $$,
  'um local sem posição também é etapa'
);

-- ---------------------------------------------------------------------------
-- Cascata e a sequência vazia
-- ---------------------------------------------------------------------------
delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000003';
select is(
  (select count(*)::int from public.etapas where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  2,
  'excluir o local tira a etapa dele (as outras ficam)'
);

insert into public.sequencias (id, nome) values
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Missão do farol');
insert into public.etapas (sequencia_id, local_id, ordem) values
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 0);
delete from public.etapas
  where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000002';
select is_empty(
  $$ select 1 from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000002' $$,
  'tirar a última etapa apaga a sequência'
);

insert into public.sequencias (id, nome) values
  ('bbbbbbbb-0000-0000-0000-000000000003', 'Só um local');
insert into public.etapas (sequencia_id, local_id, ordem) values
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002', 0);
insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Para excluir');
insert into public.etapas (sequencia_id, local_id, ordem) values
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000004', 1);
delete from public.etapas
  where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000003'
    and local_id = 'aaaaaaaa-0000-0000-0000-000000000002';
select isnt_empty(
  $$ select 1 from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000003' $$,
  'com etapas sobrando, a sequência fica'
);
delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000004';
select is_empty(
  $$ select 1 from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000003' $$,
  'excluir o último local da sequência apaga a sequência'
);

insert into public.sequencias (id, nome) values
  ('bbbbbbbb-0000-0000-0000-000000000004', 'Para apagar');
insert into public.etapas (sequencia_id, local_id, ordem) values
  ('bbbbbbbb-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 0);
delete from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000004';
select is_empty(
  $$ select 1 from public.etapas where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000004' $$,
  'apagar a sequência tira as etapas dela'
);

-- ---------------------------------------------------------------------------
-- Sem login: lê (o mapa é aberto) e não grava
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select is(
  (select nome from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  'Letal por Natureza',
  'anônimo lê as sequências'
);
select results_eq(
  $$ select local_id from public.etapas
     where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001' order by ordem $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid), ('aaaaaaaa-0000-0000-0000-000000000002'::uuid) $$,
  'anônimo lê as etapas, na ordem'
);
select throws_ok(
  $$ insert into public.sequencias (nome) values ('Do anônimo') $$,
  '42501', null, 'anônimo não cria sequência'
);
select throws_ok(
  $$ delete from public.etapas where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  '42501', null, 'anônimo não tira etapa'
);

-- ---------------------------------------------------------------------------
-- Usuário padrão: lê, não grava
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(
  (select count(*)::int from public.etapas where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  2,
  'usuário padrão lê as etapas'
);
select throws_ok(
  $$ insert into public.sequencias (nome) values ('Do usuário') $$,
  '42501', null, 'usuário padrão não cria sequência'
);
select throws_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem) values
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 9)
     on conflict (sequencia_id, local_id) do update set ordem = excluded.ordem $$,
  '42501', null, 'usuário padrão não põe nem muda etapa'
);
select is_empty(
  $$ update public.sequencias set nome = 'Outro nome'
     where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'usuário padrão não renomeia a sequência'
);
select is_empty(
  $$ update public.etapas set ordem = 7
     where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001' returning local_id $$,
  'usuário padrão não muda a ordem'
);
select is_empty(
  $$ delete from public.etapas
     where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001' returning local_id $$,
  'usuário padrão não tira etapa'
);
select is_empty(
  $$ delete from public.sequencias
     where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'usuário padrão não apaga a sequência'
);

-- ---------------------------------------------------------------------------
-- Admin: cria, muda a ordem (upsert, como o app), renomeia e tira
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.sequencias (nome) values ('Missão aleatória') $$,
  'o admin cria uma sequência (o id vem do banco)'
);
select lives_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem)
     select id, 'aaaaaaaa-0000-0000-0000-000000000001', 0
     from public.sequencias where nome = 'Missão aleatória' $$,
  'o admin põe um local na sequência'
);
select lives_ok(
  $$ insert into public.etapas (sequencia_id, local_id, ordem) values
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 0),
     ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1)
     on conflict (sequencia_id, local_id)
     do update set sequencia_id = excluded.sequencia_id, local_id = excluded.local_id,
                   ordem = excluded.ordem $$,
  'o admin regrava a ordem da sequência inteira (upsert)'
);
select results_eq(
  $$ select local_id from public.etapas
     where sequencia_id = 'bbbbbbbb-0000-0000-0000-000000000001' order by ordem $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000002'::uuid), ('aaaaaaaa-0000-0000-0000-000000000001'::uuid) $$,
  'a ordem nova fica gravada'
);
select lives_ok(
  $$ update public.sequencias set nome = 'Letal por natureza (livro)'
     where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  'o admin renomeia a sequência'
);
select lives_ok(
  $$ delete from public.etapas
     where sequencia_id = (select id from public.sequencias where nome = 'Missão aleatória')
       and local_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'o admin tira a etapa'
);
select is_empty(
  $$ select 1 from public.sequencias where nome = 'Missão aleatória' $$,
  'a sequência do admin que ficou vazia some'
);
select lives_ok(
  $$ delete from public.sequencias where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  'o admin apaga a sequência'
);

select * from finish();
rollback;
