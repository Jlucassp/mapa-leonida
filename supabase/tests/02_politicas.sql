-- Políticas de acesso (RLS) das tabelas, com o mapa aberto (#80, ADR-0009): TB-01, TB-02,
-- TB-03, TB-05 e TB-06 de docs/06-testes.md. O TB-04 (Storage) fica em 03_storage.sql;
-- pautas, "já peguei" e sugestões, em 11_admin_e_sugestoes.sql.
-- Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- Para agir como um usuário logado, o teste troca o papel para `authenticated` e preenche
-- o login (JWT) nas duas formas que o auth.uid() do Supabase lê.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

-- ---------------------------------------------------------------------------
-- Dados: A é o admin; B, um usuário padrão. A tem um local, com pauta; B tem um local de
-- antes do mapa aberto, com um print (criados como postgres, sem passar pela RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Local de A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Local antigo de B');

insert into public.prints (local_id, owner_id, caminho) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/1.webp');

insert into public.pautas (local_id, texto) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Pauta de A');

-- ===========================================================================
-- Como B, usuário padrão
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

-- TB-01: os locais e os prints são de todos; a pauta, não --------------------------
-- (só os locais de A e de B: os testes ponta a ponta deixam outros no banco local)
select results_eq(
  $$ select id from public.locais
     where owner_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')
     order by nome $$,
  array['bbbbbbbb-0000-0000-0000-000000000001'::uuid, 'aaaaaaaa-0000-0000-0000-000000000001'::uuid],
  'TB-01: B vê todos os locais, os do admin também'
);
select isnt_empty('select 1 from public.prints', 'TB-01: B vê os prints');
select is_empty('select 1 from public.pautas', 'TB-01: B não vê a pauta');
select is(public.eh_admin(), false, 'B não é admin');
select throws_ok('select 1 from public.admins', '42501', null, 'B não lê a lista de admins');

-- Categorias: leitura para todos, sem escrita ------------------------------------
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

-- TB-02: quem não é admin não cria, não altera e não exclui ---------------------------
select throws_ok(
  $$ insert into public.locais (nome) values ('Local de B') $$,
  '42501', null, 'TB-02: B não cria local'
);
select is_empty(
  $$ update public.locais set nome = 'Invadido' returning id $$,
  'TB-02: B não altera local, nem o antigo dele'
);
select is_empty(
  $$ delete from public.locais returning id $$,
  'TB-02: B não exclui local, nem o antigo dele'
);
select throws_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('bbbbbbbb-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/2.webp') $$,
  '42501', null, 'TB-02: B não cria print, nem no local antigo dele'
);
select is_empty(
  $$ update public.prints set ordem = 9 returning id $$,
  'TB-02: B não altera print'
);
select is_empty(
  $$ delete from public.prints returning id $$,
  'TB-02: B não apaga print'
);
select throws_ok(
  $$ insert into public.pautas (local_id, texto) values ('bbbbbbbb-0000-0000-0000-000000000001', 'Minha') $$,
  '42501', null, 'B não escreve pauta'
);

-- ===========================================================================
-- Como A, o admin
-- ===========================================================================
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(public.eh_admin(), true, 'A é admin');
select results_eq('select texto from public.pautas', array['Pauta de A'], 'o admin lê a pauta');
select throws_ok('select 1 from public.admins', '42501', null, 'nem o admin lê a lista de admins pela API');

select lives_ok(
  $$ insert into public.locais (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Novo local de A') $$,
  'o admin cria um local sem dizer o dono'
);
select is(
  (select owner_id from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'o dono do local novo vem do login'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('22222222-2222-2222-2222-222222222222', 'Em nome de B') $$,
  '42501', null, 'o admin não cria local em nome de outro'
);
select isnt_empty(
  $$ update public.locais set nome = 'Antigo, renomeado' where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'o admin altera qualquer local, também o antigo de B'
);
select throws_ok(
  $$ update public.locais set owner_id = '22222222-2222-2222-2222-222222222222'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'ninguém troca o dono de um local'
);
select lives_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000002',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002/0.webp') $$,
  'o admin cria um print num local seu'
);
select lives_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
             '22222222-2222-2222-2222-222222222222/bbbbbbbb-0000-0000-0000-000000000001/2.webp') $$,
  'num local de outro dono, o print vai para a pasta do dono do local'
);

-- TB-03: o print fica na pasta do dono do local, e não muda de local ------------------
select throws_ok(
  $$ insert into public.prints (local_id, caminho)
     values ('bbbbbbbb-0000-0000-0000-000000000001',
             '11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-03: nem o admin põe o print fora da pasta do dono do local'
);
select throws_ok(
  $$ update public.prints
     set local_id = 'aaaaaaaa-0000-0000-0000-000000000001',
         caminho = '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/0.webp'
     where caminho like '%/0.webp' $$,
  '42501', null, 'TB-03: ninguém muda um print de local'
);
select isnt_empty(
  $$ update public.prints set ordem = 3 where caminho like '%/0.webp' returning id $$,
  'o admin muda a ordem de um print'
);
select lives_ok(
  $$ insert into public.pautas (local_id, texto) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Outra pauta') $$,
  'o admin escreve a pauta'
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
  'o admin envia 10 prints para o mesmo local'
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

select isnt_empty(
  $$ delete from public.locais where id = 'bbbbbbbb-0000-0000-0000-000000000001' returning id $$,
  'o admin exclui qualquer local'
);

-- ===========================================================================
-- TB-05: anônimo (sem login) vê o mapa e não escreve nada
-- ===========================================================================
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select isnt_empty('select 1 from public.locais', 'TB-05: anônimo vê os locais');
select isnt_empty('select 1 from public.prints', 'TB-05: anônimo vê os prints');
select is((select count(*)::int from public.categorias), 10, 'TB-05: anônimo vê as categorias');
select isnt_empty('select 1 from public.classes', 'TB-05: anônimo vê as classes');
select throws_ok('select 1 from public.pautas', '42501', null, 'TB-05: anônimo não lê pautas');
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Anônimo') $$,
  '42501', null, 'TB-05: anônimo não cria local'
);
select throws_ok(
  $$ update public.locais set nome = 'Anônimo' $$,
  '42501', null, 'TB-05: anônimo não altera local'
);

select * from finish();
rollback;
