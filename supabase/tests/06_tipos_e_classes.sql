-- Tipos e classes do jogo (#70): as categorias e as classes de Armas, Coleções e Atividades.
-- TB-10 de docs/06-testes.md. Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- A passagem dos locais de "Missões e atividades" para Atividades acontece só na migração e
-- não dá para repetir aqui (o banco de teste nasce vazio): foi conferida aplicando a migração
-- sobre um banco com locais, como a produção. O que fica para conferir é o gatilho de
-- `atualizado_em`, desligado durante a passagem: ele precisa voltar ligado.
--
-- As categorias e as contagens são as de depois da #79 (três níveis; Roubos, Exploração e
-- Comida; sem Animais, Wyman, Eventos aleatórios, Cofres e Segredos): o que mudou está no
-- TB-14 (10_categorias_em_tres_niveis.sql). Desde a #97, Lojas se chama Estilo e Comida,
-- Comidas e Bebidas, as duas com classes, e Armas tem Lojas de armas (TB-24).
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- ---------------------------------------------------------------------------
-- Categorias
-- ---------------------------------------------------------------------------
select results_eq(
  'select nome from public.categorias order by ordem',
  array['Pessoal', 'Missões', 'Roubos', 'Atividades', 'Exploração', 'Coleções', 'Armas',
        'Veículos de destaque', 'Estilo', 'Comidas e Bebidas', 'Outros'],
  'as 11 categorias, na ordem (#79, #93, #97)'
);
select is(
  (select cor || ' ' || icone from public.categorias where id = 'atividade'),
  '#8e5bd6 flag',
  'Atividades fica com a cor e o ícone de "Missões e atividades"'
);
select is(
  (select icone from public.categorias where id = 'missao'),
  'target',
  'Missões tem outro ícone'
);
select is(
  (select count(distinct cor)::int from public.categorias),
  11,
  'cada categoria tem uma cor'
);
select ok(
  (select tgenabled = 'O' from pg_trigger where tgname = 'locais_atualizado_em'),
  'o gatilho de atualizado_em continua ligado depois da migração'
);

-- ---------------------------------------------------------------------------
-- Classes: quantas por categoria, e a ordem
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select categoria_id || ':' || count(*) from public.classes
     group by categoria_id order by categoria_id $$,
  array['arma:7', 'atividade:33', 'colecionavel:36', 'comida:6', 'exploracao:31', 'missao:2',
        'pessoal:2', 'roubo:22', 'servico:6', 'veiculo:46'],
  'Armas 7 (#97), Atividades 33, Coleções 36, Comidas e Bebidas 6 (#97), Exploração 31, Missões 2, Pessoal 2 (#93), Roubos 22, Estilo 6 (#97), Veículos 46'
);
select is_empty(
  $$ select 1 from public.classes where categoria_id = 'outro' $$,
  'Outros não tem classes'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'arma' and pai_id is null order by ordem $$,
  array['Armas', 'Corpo a corpo', 'Explosivos', 'Variantes', 'Lojas de armas'],
  'as classes de Armas, e Lojas de armas por último (#97)'
);
select is_empty(
  $$ select categoria_id, pai_id, ordem from public.classes
     group by categoria_id, pai_id, ordem having count(*) > 1 $$,
  'nenhuma ordem repetida entre classes irmãs'
);
select is_empty(
  $$ select 1 from public.classes where grupo is not null and categoria_id <> 'roubo' $$,
  'os grupos viraram classes-mães; o campo ficou para as seções da barra lateral, só em Roubos (#81)'
);

-- ---------------------------------------------------------------------------
-- A classe do local continua presa à categoria
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Lago do robalo', 'atividade', 'esporte-pesca') $$,
  'atividade com uma classe de Atividades é aceita'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Pesca errada', 'exploracao', 'esporte-pesca') $$,
  '23503', null, 'a classe de Atividades não vale em Exploração'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Fliperama', 'exploracao', 'jogo-tenebrae-lux') $$,
  'os jogos de fliperama ficam em Exploração'
);

select * from finish();
rollback;
