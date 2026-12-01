-- Bucket "prints" e políticas dos arquivos (issue #8): TB-04 de docs/06-testes.md.
-- Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- O teste age como a API do Storage: troca o papel para o do usuário e grava direto em
-- storage.objects (a API só sobe o arquivo depois que a linha passa pela RLS). Para apagar,
-- liga `storage.allow_delete_query`, como a API faz.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

-- ---------------------------------------------------------------------------
-- Bucket e políticas
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'prints' $$,
  $$ values (false, 5242880::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'bucket prints: privado, até 5 MB, só JPG, PNG e WebP (RN-04)'
);
select policies_are(
  'storage', 'objects',
  array[
    'prints: dono vê os próprios arquivos',
    'prints: dono envia para os próprios locais',
    'prints: dono altera os próprios arquivos',
    'prints: dono apaga os próprios arquivos'
  ],
  'só as 4 políticas do bucket prints em storage.objects'
);

-- ---------------------------------------------------------------------------
-- Dados: usuários A e B, cada um com um local; B tem um arquivo; um bucket de teste
-- (criados como postgres, sem passar pela RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Local de A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Local de B');

insert into storage.objects (bucket_id, name, owner_id) values
  ('prints', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp',
   '22222222-2222-2222-2222-222222222222');

insert into storage.buckets (id, name, public) values ('outro-bucket', 'outro-bucket', false);

-- ===========================================================================
-- Como A, logado
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

-- O caminho normal --------------------------------------------------------------
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp',
             '11111111-1111-1111-1111-111111111111') $$,
  'A envia um print para a pasta de um local seu'
);
select results_eq(
  $$ select name from storage.objects where bucket_id = 'prints' $$,
  array['11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp'],
  'TB-04: A vê só o próprio arquivo'
);

-- TB-04: A não lê, não altera e não apaga arquivos da pasta de B -------------------
select is_empty(
  $$ select 1 from storage.objects where name like '22222222-2222-2222-2222-222222222222/%' $$,
  'TB-04: A não lê os arquivos da pasta de B'
);
select is_empty(
  $$ update storage.objects set metadata = '{}'::jsonb
     where name like '22222222-2222-2222-2222-222222222222/%' returning id $$,
  'TB-04: A não altera os arquivos de B'
);
set local storage.allow_delete_query = 'true';
select is_empty(
  $$ delete from storage.objects where name like '22222222-2222-2222-2222-222222222222/%' returning id $$,
  'TB-04: A não apaga os arquivos de B'
);
reset storage.allow_delete_query;

-- Para onde A não envia -------------------------------------------------------------
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-04: A não envia para a pasta de B'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'A não envia para a pasta de um local de B, nem dentro da própria pasta'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/cccccccc-0000-0000-0000-000000000009/x.webp') $$,
  '42501', null, 'A não envia para um local que não existe'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/x.webp') $$,
  '42501', null, 'A não envia fora da pasta de um local'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/sub/x.webp') $$,
  '42501', null, 'A não cria subpastas dentro da pasta do local'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('outro-bucket', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'as políticas só valem para o bucket prints'
);

-- Mover arquivos ------------------------------------------------------------------
select throws_ok(
  $$ update storage.objects
     set name = '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp'
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp' $$,
  '42501', null, 'TB-04: A não move um arquivo seu para a pasta de B'
);
select lives_ok(
  $$ insert into public.locais (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Outro local de A') $$,
  'A cria um segundo local'
);
select isnt_empty(
  $$ update storage.objects
     set name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/1.webp'
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp'
     returning id $$,
  'A move um arquivo seu entre os próprios locais'
);

-- Apagar --------------------------------------------------------------------------
set local storage.allow_delete_query = 'true';
select isnt_empty(
  $$ delete from storage.objects
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/1.webp'
     returning id $$,
  'A apaga o próprio arquivo'
);
reset storage.allow_delete_query;

-- Arquivo que ficou sem local (RN-05: o app apaga os arquivos antes do local; se falhar)
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/2.webp') $$,
  'A envia outro print'
);
select lives_ok(
  $$ delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$,
  'A exclui o local antes do arquivo'
);
select isnt_empty(
  $$ select 1 from storage.objects
     where name = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/2.webp' $$,
  'A ainda vê o arquivo que ficou sem local'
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

select is_empty('select 1 from storage.objects', 'TB-04 / TB-05: anônimo não vê nenhum arquivo');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'anônimo não envia arquivo'
);

-- ===========================================================================
-- O arquivo de B continua lá, intacto (conferido como postgres)
-- ===========================================================================
reset role;
select is(
  (select count(*)::int from storage.objects where name like '22222222-2222-2222-2222-222222222222/%'),
  1,
  'o arquivo de B não foi alterado nem apagado'
);
select is(
  (select metadata from storage.objects where name like '22222222-2222-2222-2222-222222222222/%'),
  null,
  'nem os dados dele'
);
select is(
  (select count(*)::int from storage.buckets where id in ('prints', 'outro-bucket')),
  2,
  'os buckets continuam lá'
);

select * from finish();
rollback;
