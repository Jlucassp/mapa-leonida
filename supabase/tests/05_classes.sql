-- Classes dos locais (#68): a tabela de referência (como categorias: só leitura para logados)
-- e a regra de que a classe de um local é nula ou do mesmo tipo dele. TB-09 de
-- docs/06-testes.md. As classes dos outros tipos (#70) ficam em 06_tipos_e_classes.sql; os
-- três níveis (os grupos dos veículos viraram classes-mães, #79), em
-- 10_categorias_em_tres_niveis.sql.
-- Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- ---------------------------------------------------------------------------
-- Estrutura, RLS e privilégios
-- ---------------------------------------------------------------------------
select has_column('public', 'locais', 'classe_id', 'locais tem a coluna classe_id');
select col_is_null('public', 'locais', 'classe_id', 'a classe do local é opcional');
select policies_are('public', 'classes', array['classes: leitura para todos']);
select table_privs_are('public', 'classes', 'anon', array['SELECT'], 'anônimo só lê classes (o mapa é aberto, #80)');
select ok(
  not has_table_privilege('authenticated', 'public.classes', 'TRUNCATE'),
  'logado não pode TRUNCATE em classes'
);

-- ---------------------------------------------------------------------------
-- As classes de veículos, na ordem do jogo
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from public.classes where categoria_id = 'veiculo'),
  46,
  'as 43 classes de veículos e as 3 mães que eram os grupos (#79)'
);
select results_eq(
  $$ select m.nome || ':' || (select count(*) from public.classes f where f.pai_id = m.id)
     from public.classes m where m.categoria_id = 'veiculo' and m.pai_id is null order by m.ordem $$,
  array['Carros:9', 'Motos e outros:0', 'Veículos aquáticos:0', 'Aeronaves:0', 'Serviço:6',
        'Distintos:25'],
  'as mães na ordem: Carros (9), as 3 soltas, Serviço (6), Distintos (25)'
);
select results_eq(
  $$ select id from public.classes where pai_id = 'carros' order by ordem limit 3 $$,
  array['coupe', 'carro-potente', 'off-road'],
  'a lista começa pelos Coupés'
);
select is(
  (select nome from public.classes where pai_id = 'distintos' order by ordem desc limit 1),
  'Saudosistas',
  'e termina nos Saudosistas'
);

-- ---------------------------------------------------------------------------
-- A classe do local: nula ou do mesmo tipo (como postgres: a RLS não interfere aqui)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Garagem do Jason', 'veiculo', 'coupe') $$,
  'veículo com uma classe de veículo é aceito'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id)
     values ('11111111-1111-1111-1111-111111111111', 'Carro qualquer', 'veiculo') $$,
  'veículo sem classe é aceito'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Sem tipo') $$,
  'local de outro tipo, sem classe, continua como antes'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Pistola de coupé', 'arma', 'coupe') $$,
  '23503', null, 'classe de outro tipo é recusada'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Nave', 'veiculo', 'nave-espacial') $$,
  '23503', null, 'classe que não existe é recusada'
);
select throws_ok(
  $$ update public.locais set categoria_id = 'colecionavel' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23503', null, 'trocar o tipo sem tirar a classe é recusado'
);
select lives_ok(
  $$ update public.locais set categoria_id = 'colecionavel', classe_id = null
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'trocar o tipo tirando a classe é aceito'
);
update public.locais set categoria_id = 'veiculo', classe_id = 'sedan'
where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select throws_ok(
  $$ delete from public.classes where id = 'sedan' $$,
  '23503', null, 'classe em uso não é apagada'
);

-- ---------------------------------------------------------------------------
-- Como logado: lê as classes, não escreve
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is((select count(*)::int from public.classes), 173, 'logado lê as 173 classes (#89)');
select throws_ok(
  $$ insert into public.classes (id, categoria_id, nome) values ('nave', 'veiculo', 'Naves') $$,
  '42501', null, 'logado não cria classe'
);
select is_empty(
  $$ update public.classes set nome = 'Trocado' returning id $$,
  'logado não altera classe'
);
select is_empty(
  $$ delete from public.classes returning id $$,
  'logado não exclui classe'
);

-- ---------------------------------------------------------------------------
-- Sem login: só ler (o mapa é aberto, #80)
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok(
  $$ insert into public.classes (id, categoria_id, nome) values ('nova', 'veiculo', 'Nova') $$,
  '42501', null, 'anônimo não cria classe'
);

select * from finish();
rollback;
