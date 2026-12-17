-- Áreas no mapa (#83, US-25): TB-20 de docs/06-testes.md. A coluna `locais.area`, o formato
-- (círculo com o raio, região com 3 a 100 pontos, tudo de 0 a 1), área só com posição, e quem
-- lê (todos, também sem login, ADR-0009) e quem grava (só o admin). Roda com `npm run test:db`;
-- tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

-- ---------------------------------------------------------------------------
-- Estrutura
-- ---------------------------------------------------------------------------
select has_column('public', 'locais', 'area', 'locais tem a coluna area');
select col_type_is('public', 'locais', 'area', 'jsonb', 'area é jsonb');
select col_is_null('public', 'locais', 'area', 'area é opcional (sem área = nulo)');
select volatility_is('public', 'area_valida', array['jsonb'], 'immutable', 'area_valida é imutável');

-- ---------------------------------------------------------------------------
-- Dados: A é o admin; B, usuário padrão; um local com posição e um sem (como postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Lago do norte', 'atividade', 'esporte-pesca', 0.5, 0.5);
insert into public.locais (id, owner_id, nome) values
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Sem posição');

-- ---------------------------------------------------------------------------
-- O formato
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": 0.0136}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'círculo com o raio é aceito'
);
select lives_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.41, 0.52], [0.43, 0.55], [0, 1]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'região com 3 pontos de 0 a 1 é aceita'
);
select lives_ok(
  $$ update public.locais
     set area = jsonb_build_object('tipo', 'regiao', 'pontos',
                  (select jsonb_agg(jsonb_build_array(i / 100.0, 0.5)) from generate_series(1, 100) i))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'região com 100 pontos é aceita'
);
select lives_ok(
  $$ update public.locais set area = null where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'tirar a área (nulo) é aceito'
);

select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": 0}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'raio zero é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": -0.01}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'raio negativo é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": 0.21}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'raio acima de 0.2 é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": "0.01"}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'raio em texto é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo"}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'círculo sem raio é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": 0.01, "cor": "#ff0000"}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'campo a mais é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "quadrado", "raio": 0.01}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'tipo desconhecido é recusado'
);
select throws_ok(
  $$ update public.locais set area = '[0.1, 0.2]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'área que não é um objeto é recusada'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'região com 2 pontos é recusada'
);
select throws_ok(
  $$ update public.locais
     set area = jsonb_build_object('tipo', 'regiao', 'pontos',
                  (select jsonb_agg(jsonb_build_array(i / 200.0, 0.5)) from generate_series(1, 101) i))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'região com 101 pontos é recusada'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5], [1.2, 0.5]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'ponto fora do mapa (x > 1) é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5], [0.5, 0.6, 0.7]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'ponto com três números é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5], ["0.5", 0.6]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'ponto com texto é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5], {"x": 0.5, "y": 0.6}]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'ponto que não é um par [x, y] é recusado'
);
select throws_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "raio": 0.01}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'região sem os pontos é recusada'
);

-- ---------------------------------------------------------------------------
-- Área só com posição
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update public.locais set area = '{"tipo": "circulo", "raio": 0.01}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$,
  '23514', null, 'local sem posição não tem área'
);
update public.locais set area = '{"tipo": "circulo", "raio": 0.01}'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select throws_ok(
  $$ update public.locais set x = null, y = null where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'tirar a posição de um local com área é recusado'
);

-- ---------------------------------------------------------------------------
-- Sem login: lê a área (o mapa é aberto) e não grava
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select is(
  (select area from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '{"tipo": "circulo", "raio": 0.01}'::jsonb,
  'anônimo lê a área'
);
select throws_ok(
  $$ update public.locais set area = null where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'anônimo não grava a área'
);

-- ---------------------------------------------------------------------------
-- Usuário padrão: lê, não grava
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(
  (select area ->> 'tipo' from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'circulo',
  'usuário padrão lê a área'
);
select is_empty(
  $$ update public.locais set area = null
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning id $$,
  'usuário padrão não muda a área'
);

-- ---------------------------------------------------------------------------
-- Admin: grava (a coluna está no grant update)
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ update public.locais set area = '{"tipo": "regiao", "pontos": [[0.4, 0.5], [0.5, 0.5], [0.45, 0.6]]}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'o admin desenha uma região'
);
select is(
  (select jsonb_array_length(area -> 'pontos') from public.locais
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  3,
  'a região do admin fica gravada'
);
select lives_ok(
  $$ insert into public.locais (nome, categoria_id, x, y, area)
     values ('Lago novo', 'atividade', 0.3, 0.3, '{"tipo": "circulo", "raio": 0.02}') $$,
  'o admin cria um local já com a área'
);

select * from finish();
rollback;
