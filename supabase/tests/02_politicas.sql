-- Políticas de acesso (RLS) das tabelas: TB-01, TB-02, TB-03, TB-05 e TB-06 de
-- docs/06-testes.md. O TB-04 (Storage) vem com o bucket de prints (#8).
-- Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- Para agir como um usuário logado, o teste troca o papel para `authenticated` e preenche
-- o login (JWT) nas duas formas que o auth.uid() do Supabase lê.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- ---------------------------------------------------------------------------
-- Dados: usuários A e B, cada um com um local; B tem um print
-- (criados como postgres, dono das tabelas, sem passar pela RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Local de A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Local de B');

insert into public.prints (local_id, owner_id, caminho) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp');

-- ===========================================================================
-- Como A, logado
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

-- TB-01: A não vê locais nem prints de B -------------------------------------
select results_eq(
  'select id from public.locais',
  array['aaaaaaaa-0000-0000-0000-000000000001'::uuid],
  'TB-01: A vê só o próprio local'
);
select is_empty('select 1 from public.prints', 'TB-01: A não vê os prints de B');

-- Categorias: leitura para logados, sem escrita --------------------------------
select is((select count(*)::int from public.categorias), 10, 'logado lê as 10 categorias');
select throws_ok(
  $$ insert into public.categorias (id, nome, cor, icone) values ('nave', 'Naves', '#000000', 'rocket') $$,
  '42501', null, 'logado não cria categoria'
);
select is_empty(
  $$ update public.categorias set nome = 'Trocado' returning id $$,
  'logado não altera categoria'
);
select is_empty(
  $$ delete from public.categorias returning id $$,
  'logado não exclui categoria'
);

-- TB-02: A não altera nem exclui locais de B ------------------------------------
select is_empty(
  $$ update public.locais set nome = 'Invadido' where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'TB-02: A não altera o local de B'
);
select is_empty(
  $$ delete from public.locais where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'TB-02: A não exclui o local de B'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('22222222-2222-2222-2222-222222222222', 'Em nome de B') $$,
  '42501', null, 'TB-02: A não cria local em nome de B'
);
select throws_ok(
  $$ update public.locais set owner_id = '22222222-2222-2222-2222-222222222222'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'TB-02: A não passa o próprio local para B'
);
select is_empty(
  $$ update public.prints set ordem = 9 returning id $$,
  'TB-02: A não altera os prints de B'
);

-- O caminho normal continua funcionando para A -----------------------------------
select lives_ok(
  $$ insert into public.locais (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Novo local de A') $$,
  'A cria um local sem dizer o dono'
);
select is(
  (select owner_id from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'o dono do local novo vem do login'
);
select isnt_empty(
  $$ update public.locais set coletado = true where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning id $$,
  'A altera o próprio local'
);
select lives_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000002',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/0.webp') $$,
  'A cria um print no próprio local'
);

-- TB-03: A não cria print apontando para local de B -------------------------------
select throws_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('bbbbbbbb-0000-0000-0000-000000000001',
             '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-03: A não cria print no local de B'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
             '22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-03: A não cria print em nome de B'
);
select throws_ok(
  $$ update public.prints
     set local_id = 'bbbbbbbb-0000-0000-0000-000000000001',
         caminho = '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/0.webp'
     where caminho like '%/0.webp' $$,
  '42501', null, 'TB-03: A não muda um print seu para o local de B'
);

-- TB-06: até 10 prints por local --------------------------------------------------
select lives_ok(
  $$ do $do$
     begin
       for n in 1..10 loop
         insert into public.prints (local_id, caminho)
         values ('aaaaaaaa-0000-0000-0000-000000000001',
                 '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/' || n || '.webp');
       end loop;
     end
     $do$ $$,
  'A envia 10 prints para o mesmo local'
);
select throws_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/11.webp') $$,
  '23514', 'Limite de 10 prints por local', 'TB-06: o 11º print do mesmo local é recusado'
);
select throws_ok(
  $$ insert into public.prints (local_id, caminho)
     select 'aaaaaaaa-0000-0000-0000-000000000002',
            '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/' || n || '.webp'
     from generate_series(1, 11) as n $$,
  '23514', 'Limite de 10 prints por local', 'TB-06: 11 prints num pedido só também são recusados'
);

-- ===========================================================================
-- TB-05: anônimo (sem login) não lê nada
-- ===========================================================================
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select 1 from public.locais', '42501', null, 'TB-05: anônimo não lê locais');
select throws_ok('select 1 from public.prints', '42501', null, 'TB-05: anônimo não lê prints');
select throws_ok('select 1 from public.categorias', '42501', null, 'TB-05: anônimo não lê categorias');
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Anônimo') $$,
  '42501', null, 'TB-05: anônimo não cria local'
);

select * from finish();
rollback;
