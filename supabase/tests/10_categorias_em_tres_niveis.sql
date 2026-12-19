-- Categorias em 3 níveis (#79): TB-14 de docs/06-testes.md. A classe-mãe (da mesma categoria,
-- no máximo dois níveis), as categorias e as classes novas na ordem, a classe que muda de
-- categoria levando os locais, e o local numa classe-mãe ou numa subclasse. Roda com
-- `npm run test:db`; tudo é desfeito no fim.
--
-- A passagem dos locais das categorias que saíram (Eventos aleatórios, Segredos, Cofres, Wyman
-- e Animais) acontece só na migração e não dá para repetir aqui (o banco de teste nasce
-- vazio): foi conferida aplicando a migração sobre um banco com locais, como a produção.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- ---------------------------------------------------------------------------
-- Estrutura
-- ---------------------------------------------------------------------------
select has_column('public', 'classes', 'pai_id', 'classes tem a coluna pai_id');
select col_is_null('public', 'classes', 'pai_id', 'a mãe é opcional (nula: primeiro nível)');
select fk_ok(
  'public', 'classes', array['categoria_id', 'pai_id'],
  'public', 'classes', array['categoria_id', 'id'],
  'a mãe é da mesma categoria (chave estrangeira composta)'
);
select ok(
  not has_function_privilege('anon', 'public.classes_dois_niveis()', 'execute')
    and not has_function_privilege('authenticated', 'public.classes_dois_niveis()', 'execute')
    and (select proconfig @> array['search_path=""'] from pg_proc
         where oid = 'public.classes_dois_niveis()'::regprocedure),
  'o gatilho dos dois níveis: ninguém de fora chama, e com search_path vazio'
);

-- ---------------------------------------------------------------------------
-- Categorias
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, nome, cor, icone from public.categorias
     where id in ('roubo', 'exploracao', 'servico', 'comida') order by ordem $$,
  $$ values ('roubo'::text, 'Roubos'::text, '#2f9e66'::text, 'saco-de-dinheiro'::text),
            ('exploracao', 'Exploração', '#0e9b9b', 'lupa'),
            ('servico', 'Estilo', '#d6406f', 'shopping-bag'),
            ('comida', 'Comidas e Bebidas', '#9c6b30', 'talheres') $$,
  'Roubos, Exploração e Comida (Comidas e Bebidas desde a #97) são novas; "Lojas e serviços" virou Lojas (Estilo desde a #97)'
);
select is_empty(
  $$ select 1 from public.categorias where id in ('wyman', 'animal', 'evento', 'dinheiro', 'segredo') $$,
  'saem Wyman, Animais, Eventos aleatórios, Cofres e Segredos'
);

-- ---------------------------------------------------------------------------
-- As classes de primeiro nível, na ordem
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes where categoria_id = 'missao' and pai_id is null order by ordem $$,
  array['Eventos aleatórios', 'Easter Eggs'],
  'Missões: Eventos aleatórios e Easter Eggs'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'roubo' and pai_id is null order by ordem $$,
  array['Cofres', 'Laboratórios de bala-gato', 'Operações ilegais', 'Assaltos a banco',
        'Assaltos a bancos grandes', 'Agências de empréstimo', 'Roubos rápidos',
        'Caixas eletrônicos rebocáveis', 'Assaltos', 'Receptadores'],
  'Roubos: as 10 classes, na ordem (Receptadores no fim desde a #81)'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'atividade' and pai_id is null order by ordem $$,
  array['Locais de Pesca', 'Locais de Caça', 'Animais notáveis', 'Animais raros',
        'Receptador da caça (Provisões Killtelligence)', 'Campos de Golfe', 'Academias',
        'Corridas de drone', 'Boates', 'Estandes de Tiro', 'Corridas'],
  'Atividades: as 11 classes, na ordem'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'exploracao' and pai_id is null order by ordem $$,
  array['Locais de meditação', 'Saltos acrobáticos', 'Ponte aérea', 'Voos de faca',
        'Base jumps', 'Cestas de basquete', 'Mesas de sinuca', 'Máquinas de fliperama',
        'Locais de WAiNK', 'Ahol Sniffs Glue', 'Descobertas subaquáticas',
        'Ache carros para o Wyman', 'Encontre os murais do 1010', 'Ache Outdoors do Peewees'],
  'Exploração: as 14 classes, na ordem'
);

-- ---------------------------------------------------------------------------
-- As mães e quantas subclasses cada uma tem
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select m.nome || ':' || count(f.id)
     from public.classes m
     join public.classes f on f.pai_id = m.id
     join public.categorias c on c.id = m.categoria_id
     group by m.id, m.nome, c.ordem, m.ordem
     order by c.ordem, m.ordem $$,
  array['Operações ilegais:9', 'Receptadores:3', 'Campos de Golfe:5', 'Estandes de Tiro:2', 'Corridas:15', 'Máquinas de fliperama:4',
        'Locais de WAiNK:4', 'Ahol Sniffs Glue:4', 'Ache carros para o Wyman:5',
        'Tesouros do Kenton:8', 'Cartas Colecionáveis:16', 'Revistas de estilo:3',
        'Lojas de armas:2', 'Carros:9', 'Serviço:6', 'Distintos:25'],
  'as 16 mães, com as subclasses (Receptadores desde a #81, Operações ilegais desde a #89, WAiNK 4 desde a #93, Lojas de armas desde a #97)'
);
select results_eq(
  $$ select nome from public.classes where pai_id = 'revistas-de-estilo' order by ordem $$,
  array['Jason', 'Lucia', 'Tatuagens'],
  'Revistas de estilo: Jason, Lucia e Tatuagens'
);

-- ---------------------------------------------------------------------------
-- No máximo dois níveis, e a mãe na mesma categoria (como postgres: só migrações escrevem)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.classes (id, categoria_id, nome, pai_id) values ('neta', 'veiculo', 'Neta', 'coupe') $$,
  'P0001', 'classes: no máximo dois níveis (classe › subclasse)',
  'uma subclasse não tem filhas'
);
select throws_ok(
  $$ update public.classes set pai_id = 'carros' where id = 'distintos' $$,
  'P0001', 'classes: no máximo dois níveis (classe › subclasse)',
  'uma mãe não vira subclasse'
);
select throws_ok(
  $$ insert into public.classes (id, categoria_id, nome, pai_id) values ('filha', 'arma', 'Filha', 'carros') $$,
  '23503', null, 'a mãe precisa ser da mesma categoria'
);

-- ---------------------------------------------------------------------------
-- Locais
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Garagem', 'veiculo', 'carros') $$,
  'um local numa classe-mãe é aceito'
);
select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Pista do píer', 'atividade', 'corrida-vc-corre-solto', 0.4, 0.6) $$,
  'um local numa subclasse é aceito'
);
select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id)
     values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
             'Boate do centro', 'atividade', 'boate') $$,
  'um local numa classe nova é aceito'
);

-- A classe que muda de categoria leva os locais; a mãe leva as filhas e os locais delas.
update public.classes set categoria_id = 'exploracao' where id = 'boate';
select is(
  (select categoria_id from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  'exploracao',
  'mudar a classe de categoria leva os locais dela (on update cascade)'
);
update public.classes set categoria_id = 'exploracao' where id = 'corridas';
select results_eq(
  $$ select (select categoria_id from public.classes where id = 'corrida-vc-corre-solto'),
            (select categoria_id from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  $$ values ('exploracao'::text, 'exploracao'::text) $$,
  'mudar a mãe de categoria leva as filhas e os locais delas'
);

-- ---------------------------------------------------------------------------
-- Logado lê a mãe; na live, a subclasse sem ícone usa o da mãe ou o da categoria
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select is(
  (select pai_id from public.classes where id = 'riata'),
  'carros-do-wyman',
  'logado lê a mãe da classe'
);

reset role;
-- A live é do admin (#80): sem a linha em admins, a chave não mostra nada.
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo',
  jsonb_build_object('nome', 'Exploração', 'cor', '#0e9b9b', 'icone', 'lupa'),
  'na live, a subclasse e a mãe sem ícone: o da categoria'
);

reset role;
update public.locais set categoria_id = 'exploracao', classe_id = 'ahol-baldes'
where id = 'aaaaaaaa-0000-0000-0000-000000000001';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'ahol',
  'na live, a subclasse sem ícone: o da mãe (Ahol Sniffs Glue)'
);

reset role;
select * from finish();
rollback;
