-- Buckets e políticas dos arquivos (issue #8; mapa aberto, #80): TB-04 de docs/06-testes.md.
-- Os arquivos dos prints são de todos; só o admin envia, move e apaga. O bucket das
-- sugestões tem os testes dele em 11_admin_e_sugestoes.sql.
-- Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- O teste age como a API do Storage: troca o papel para o do usuário e grava direto em
-- storage.objects (a API só sobe o arquivo depois que a linha passa pela RLS). Para apagar,
-- liga `storage.allow_delete_query`, como a API faz.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- ---------------------------------------------------------------------------
-- Buckets e políticas
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'prints' $$,
  $$ values (false, 5242880::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'bucket prints: privado (URL assinada), até 5 MB, só JPG, PNG e WebP (RN-04)'
);
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'sugestoes' $$,
  $$ values (false, 5242880::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'bucket sugestoes: privado, até 5 MB, só JPG, PNG e WebP (RN-04)'
);
select policies_are(
  'storage', 'objects',
  array[
    'prints: todos veem os arquivos',
    'prints: admin envia para um local',
    'prints: admin move os arquivos',
    'prints: admin apaga os arquivos',
    'sugestoes: autor e admin veem os arquivos',
    'sugestoes: autor envia para a própria sugestão',
    'sugestoes: autor e admin apagam os arquivos'
  ],
  'só as 7 políticas dos buckets prints e sugestoes em storage.objects'
);

-- ---------------------------------------------------------------------------
-- Dados: A é o admin, com um local; B, usuário padrão, com um local de antes do mapa
-- aberto e um arquivo; um bucket de teste (criados como postgres, sem passar pela RLS).
-- Como todo mundo vê os arquivos dos prints, as contagens olham só as pastas de A e de B:
-- os testes ponta a ponta deixam arquivos no banco local.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Local de A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Local de B');

insert into storage.objects (bucket_id, name, owner_id) values
  ('prints', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp',
   '22222222-2222-2222-2222-222222222222');

insert into storage.buckets (id, name, public) values ('outro-bucket', 'outro-bucket', false);

-- ===========================================================================
-- Como B, usuário padrão
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select isnt_empty(
  $$ select 1 from storage.objects where bucket_id = 'prints' $$,
  'TB-04: B vê os arquivos dos prints'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-04: B não envia, nem para a pasta do local antigo dele'
);
select is_empty(
  $$ update storage.objects set metadata = '{}'::jsonb where bucket_id = 'prints' returning id $$,
  'TB-04: B não altera arquivos'
);
set local storage.allow_delete_query = 'true';
select is_empty(
  $$ delete from storage.objects where bucket_id = 'prints' returning id $$,
  'TB-04: B não apaga arquivos, nem os da pasta dele'
);
reset storage.allow_delete_query;

-- ===========================================================================
-- Como A, o admin
-- ===========================================================================
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

-- O caminho normal --------------------------------------------------------------
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp',
             '11111111-1111-1111-1111-111111111111') $$,
  'o admin envia um print para a pasta de um local seu'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/2.webp') $$,
  'num local de outro dono, o admin envia para a pasta do dono do local'
);
select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'prints' and (storage.foldername(name))[1] in (
      '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  3,
  'o admin vê todos os arquivos'
);

-- Para onde nem o admin envia -------------------------------------------------------
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-04: não envia para a pasta de um local fora da pasta do dono dele'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/cccccccc-0000-0000-0000-000000000009/x.webp') $$,
  '42501', null, 'não envia para um local que não existe'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/x.webp') $$,
  '42501', null, 'não envia fora da pasta de um local'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/sub/x.webp') $$,
  '42501', null, 'não cria subpastas dentro da pasta do local'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('outro-bucket', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'as políticas só valem para os buckets do app'
);

-- Mover arquivos ------------------------------------------------------------------
select throws_ok(
  $$ update storage.objects
     set name = '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/1.webp'
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp' $$,
  '42501', null, 'TB-04: não move um arquivo para fora da pasta do dono do local'
);
select lives_ok(
  $$ insert into public.locais (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Outro local de A') $$,
  'o admin cria um segundo local'
);
select isnt_empty(
  $$ update storage.objects
     set name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/1.webp'
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp'
     returning id $$,
  'o admin move um arquivo entre locais'
);

-- Apagar --------------------------------------------------------------------------
set local storage.allow_delete_query = 'true';
select isnt_empty(
  $$ delete from storage.objects
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/1.webp'
     returning id $$,
  'o admin apaga um arquivo'
);
reset storage.allow_delete_query;

-- Arquivo que ficou sem local (RN-05: o app apaga os arquivos antes do local; se falhar)
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/2.webp') $$,
  'o admin envia outro print'
);
select lives_ok(
  $$ delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$,
  'o admin exclui o local antes do arquivo'
);
select isnt_empty(
  $$ select 1 from storage.objects
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/2.webp' $$,
  'o admin ainda vê o arquivo que ficou sem local'
);
set local storage.allow_delete_query = 'true';
select isnt_empty(
  $$ delete from storage.objects
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/2.webp'
     returning id $$,
  'e consegue apagá-lo'
);
reset storage.allow_delete_query;

-- ===========================================================================
-- Anônimo (sem login)
-- ===========================================================================
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'prints' and (storage.foldername(name))[1] in (
      '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'TB-04 / TB-05: anônimo vê os arquivos dos prints'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'anônimo não envia arquivo'
);
set local storage.allow_delete_query = 'true';
select is_empty(
  $$ delete from storage.objects where bucket_id = 'prints' returning id $$,
  'anônimo não apaga arquivo'
);
reset storage.allow_delete_query;

-- ===========================================================================
-- O arquivo de B continua lá, intacto (conferido como postgres)
-- ===========================================================================
reset role;
select is(
  (select count(*)::int from storage.objects
    where name = '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp'),
  1,
  'o arquivo de B não foi apagado'
);
select is(
  (select metadata from storage.objects
    where name = '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp'),
  null,
  'nem alterado'
);
select is(
  (select count(*)::int from storage.buckets where id in ('prints', 'sugestoes', 'outro-bucket')),
  3,
  'os buckets continuam lá'
);

select * from finish();
rollback;
