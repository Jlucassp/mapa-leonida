-- Características e as classes de Estilo, Comidas e Bebidas e Lojas de armas (#97): TB-24 de
-- docs/06-testes.md. Os nomes novos das categorias; as classes com os desenhos; Lojas de armas
-- com Regular e Premium; os ícones de Atividades; a coluna `locais.caracteristicas` (o formato,
-- a lista vazia de padrão) e quem lê (todos, também sem login, ADR-0009) e quem grava (só o
-- admin). Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

-- ---------------------------------------------------------------------------
-- Estilo e Comidas e Bebidas
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, nome, cor, icone from public.categorias where id in ('servico', 'comida')
     order by ordem $$,
  $$ values ('servico'::text, 'Estilo'::text, '#d6406f'::text, 'shopping-bag'::text),
            ('comida', 'Comidas e Bebidas', '#9c6b30', 'talheres') $$,
  'Lojas virou Estilo e Comida virou Comidas e Bebidas, com a cor e o ícone de antes'
);
select results_eq(
  $$ select nome, icone from public.classes where categoria_id = 'servico' order by ordem $$,
  $$ values ('Casual e urbano'::text, 'camiseta'::text),
            ('Lembrancinhas e moda praia', 'camisa-havaiana'),
            ('Brechós', 'camiseta-rasgada'),
            ('Calçados', 'tenis'),
            ('Cabelo e estética', 'tesoura'),
            ('Tatuagens', 'tatuagem') $$,
  'Estilo: as 6 classes, na ordem, com os desenhos'
);
select results_eq(
  $$ select nome, icone from public.classes where categoria_id = 'comida' order by ordem $$,
  $$ values ('Lojas de conveniência'::text, 'cesta'::text),
            ('Fast-food', 'hamburguer'),
            ('Cafés e comida para viagem', 'garfo-e-faca'),
            ('Lojas de bebidas', 'garrafa'),
            ('Bares', 'taca'),
            ('Comida de rua', 'food-truck') $$,
  'Comidas e Bebidas: as 6 classes, na ordem, com os desenhos'
);
select is_empty(
  $$ select 1 from public.classes where categoria_id in ('servico', 'comida')
     and (pai_id is not null or grupo is not null) $$,
  'as classes de Estilo e de Comidas e Bebidas não têm mãe nem seção'
);

-- ---------------------------------------------------------------------------
-- Armas › Lojas de armas
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome, coalesce(icone, 'herda') from public.classes
     where categoria_id = 'arma' and pai_id is null order by ordem $$,
  $$ values ('Armas'::text, 'herda'::text), ('Corpo a corpo', 'herda'), ('Explosivos', 'herda'),
            ('Variantes', 'herda'), ('Lojas de armas', 'loja-de-armas') $$,
  'Lojas de armas é a última classe de Armas, com o desenho'
);
select results_eq(
  $$ select nome, icone from public.classes where pai_id = 'lojas-de-armas' order by ordem $$,
  $$ values ('Regular'::text, 'loja-de-armas-r'::text), ('Premium', 'loja-de-armas-p') $$,
  'Regular e Premium, cada uma com a letra no ícone'
);
select is_empty(
  $$ select 1 from public.classes where id like 'loja%-de-armas%' and categoria_id <> 'arma' $$,
  'Lojas de armas não fica em Estilo'
);

-- ---------------------------------------------------------------------------
-- Os ícones de Atividades
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, icone from public.classes
     where id in ('esporte-pesca', 'campos-de-golfe', 'academia') order by ordem $$,
  $$ values ('esporte-pesca'::text, 'peixe'::text), ('campos-de-golfe', 'golfe'),
            ('academia', 'halter') $$,
  'Locais de Pesca com o peixe, Campos de Golfe com a bandeira e Academias com o halter'
);
select is_empty(
  $$ select 1 from public.classes where pai_id = 'campos-de-golfe' and icone is not null $$,
  'os minigolfes e os desafios de golfe herdam a bandeira'
);
select is((select count(*)::int from public.classes), 191, 'agora são 191 classes');

-- ---------------------------------------------------------------------------
-- A coluna
-- ---------------------------------------------------------------------------
select has_column('public', 'locais', 'caracteristicas', 'locais tem a coluna caracteristicas');
select col_type_is('public', 'locais', 'caracteristicas', 'jsonb', 'caracteristicas é jsonb');
select col_not_null('public', 'locais', 'caracteristicas', 'caracteristicas não é nula');
select col_has_default('public', 'locais', 'caracteristicas', 'caracteristicas tem um padrão');
select volatility_is(
  'public', 'caracteristicas_validas', array['jsonb'], 'immutable',
  'caracteristicas_validas é imutável'
);
select ok(
  (select proconfig @> array['search_path=""'] from pg_proc
   where oid = 'public.caracteristicas_validas(jsonb)'::regprocedure),
  'caracteristicas_validas com search_path vazio'
);

-- ---------------------------------------------------------------------------
-- Dados: A é o admin; B, usuário padrão (como postgres, sem a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, categoria_id, classe_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Loja da praia', 'servico', 'lembrancinhas-e-moda-praia');

select is(
  (select caracteristicas from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '[]'::jsonb,
  'local novo começa sem características'
);

-- ---------------------------------------------------------------------------
-- O formato
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ update public.locais set caracteristicas = '[
       {"titulo": "Estilo", "tipo": "texto", "texto": "Lembrancinhas"},
       {"titulo": "Destaques", "tipo": "etiquetas",
        "etiquetas": [{"nome": "Camisas", "icone": "cabide"}, {"nome": "Bonés", "icone": null}]}
     ]' where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'um texto e etiquetas (com e sem ícone) são aceitos'
);
select lives_ok(
  $$ update public.locais
     set caracteristicas = (select jsonb_agg(jsonb_build_object(
           'titulo', repeat('t', 40), 'tipo', 'texto', 'texto', repeat('x', 120)))
         from generate_series(1, 10))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '10 linhas, título com 40 e texto com 120 caracteres são aceitos'
);
select lives_ok(
  $$ update public.locais
     set caracteristicas = jsonb_build_array(jsonb_build_object(
           'titulo', 'Iscas', 'tipo', 'etiquetas', 'etiquetas',
           (select jsonb_agg(jsonb_build_object('nome', repeat('n', 40), 'icone', 'peixe'))
            from generate_series(1, 10))))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '10 etiquetas com nome de 40 caracteres são aceitas'
);
select lives_ok(
  $$ update public.locais set caracteristicas = '[]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'tirar todas (lista vazia) é aceito'
);

select throws_ok(
  $$ update public.locais set caracteristicas = null
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23502', null, 'nulo é recusado'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = (select jsonb_agg(jsonb_build_object(
           'titulo', 'T', 'tipo', 'texto', 'texto', 'x'))
         from generate_series(1, 11))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, '11 linhas são recusadas'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '{"titulo": "Estilo", "tipo": "texto", "texto": "x"}'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'um objeto no lugar da lista é recusado'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = jsonb_build_array(jsonb_build_object(
           'titulo', repeat('t', 41), 'tipo', 'texto', 'texto', 'x'))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'título com 41 caracteres é recusado'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[{"titulo": "  ", "tipo": "texto", "texto": "x"}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'título só com espaços é recusado'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[{"titulo": 3, "tipo": "texto", "texto": "x"}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'título que não é texto é recusado'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = jsonb_build_array(jsonb_build_object(
           'titulo', 'Estilo', 'tipo', 'texto', 'texto', repeat('x', 121)))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'texto com 121 caracteres é recusado'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[{"titulo": "Estilo", "tipo": "texto", "texto": ""}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'texto vazio é recusado'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = '[{"titulo": "Estilo", "tipo": "texto", "texto": "x", "cor": "#f00"}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'campo a mais é recusado'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[{"titulo": "Estilo", "tipo": "lista", "texto": "x"}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'tipo desconhecido é recusado'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[{"titulo": "Destaques", "tipo": "etiquetas", "etiquetas": []}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'etiquetas sem nenhuma etiqueta são recusadas'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = jsonb_build_array(jsonb_build_object(
           'titulo', 'Iscas', 'tipo', 'etiquetas', 'etiquetas',
           (select jsonb_agg(jsonb_build_object('nome', 'n', 'icone', null))
            from generate_series(1, 11))))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, '11 etiquetas são recusadas'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = jsonb_build_array(jsonb_build_object(
           'titulo', 'Iscas', 'tipo', 'etiquetas', 'etiquetas',
           jsonb_build_array(jsonb_build_object('nome', repeat('n', 41), 'icone', null))))
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'etiqueta com nome de 41 caracteres é recusada'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = '[{"titulo": "Destaques", "tipo": "etiquetas", "etiquetas": [{"nome": "Bonés"}]}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'etiqueta sem a chave do ícone é recusada'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = '[{"titulo": "Destaques", "tipo": "etiquetas", "etiquetas": [{"nome": "Bonés", "icone": "<svg>"}]}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'ícone fora do formato (só minúsculas, números e hífen) é recusado'
);
select throws_ok(
  $$ update public.locais
     set caracteristicas = '[{"titulo": "Destaques", "tipo": "etiquetas", "etiquetas": ["Bonés"]}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', null, 'etiqueta que não é um objeto é recusada'
);

-- ---------------------------------------------------------------------------
-- Sem login: lê (o mapa é aberto) e não grava
-- ---------------------------------------------------------------------------
update public.locais
  set caracteristicas = '[{"titulo": "Estilo", "tipo": "texto", "texto": "Lembrancinhas"}]'
  where id = 'aaaaaaaa-0000-0000-0000-000000000001';

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select is(
  (select caracteristicas -> 0 ->> 'texto' from public.locais
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Lembrancinhas',
  'anônimo lê as características'
);
select throws_ok(
  $$ update public.locais set caracteristicas = '[]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', null, 'anônimo não grava as características'
);
select is(
  (select count(*)::int from public.classes where categoria_id in ('servico', 'comida')),
  12,
  'anônimo lê as classes novas'
);

-- ---------------------------------------------------------------------------
-- Usuário padrão: lê, não grava
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(
  (select caracteristicas -> 0 ->> 'titulo' from public.locais
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Estilo',
  'usuário padrão lê as características'
);
select is_empty(
  $$ update public.locais set caracteristicas = '[]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' returning id $$,
  'usuário padrão não muda as características'
);

-- ---------------------------------------------------------------------------
-- Admin: grava (a coluna está no grant update) e cria um local com elas
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ update public.locais
     set caracteristicas = '[{"titulo": "Destaques", "tipo": "etiquetas", "etiquetas": [{"nome": "Camisas", "icone": "cabide"}]}]'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'o admin muda as características'
);
select is(
  (select caracteristicas -> 0 -> 'etiquetas' -> 0 ->> 'icone' from public.locais
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'cabide',
  'as do admin ficam gravadas'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id, caracteristicas) values
     ('11111111-1111-1111-1111-111111111111', 'Loja de armas do centro', 'arma',
      'loja-de-armas-premium', '[{"titulo": "Tipo", "tipo": "texto", "texto": "Premium"}]') $$,
  'o admin cria um local com características numa Loja de armas Premium'
);

select * from finish();
rollback;
