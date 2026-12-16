-- Tipos e classes do jogo (#70): Animais, Coleções, Atividades e Missões, e as classes de
-- Armas, Animais, Coleções e Atividades. TB-10 de docs/06-testes.md. Roda com
-- `npm run test:db`; tudo é desfeito no fim.
--
-- A passagem dos locais de "Missões e atividades" para Atividades acontece só na migração e
-- não dá para repetir aqui (o banco de teste nasce vazio): foi conferida aplicando a migração
-- sobre um banco com locais, como a produção. O que fica para conferir é o gatilho de
-- `atualizado_em`, desligado durante a passagem: ele precisa voltar ligado.
--
-- Os tipos e as contagens são os de depois da #75 (Veículos de destaque, Ache carros para o
-- Wyman, Eventos aleatórios e Cofres; os carros do Wyman saíram de Coleções) e da #77 (três
-- classes novas em Exploração): o que mudou está no TB-12 (08_icones_e_tipos_do_jogo.sql) e
-- no TB-13 (09_icones_das_classes.sql).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
select results_eq(
  'select nome from public.categorias order by ordem',
  array['Armas', 'Veículos de destaque', 'Ache carros para o Wyman', 'Animais', 'Coleções',
        'Atividades', 'Missões', 'Eventos aleatórios', 'Cofres', 'Lojas e serviços', 'Segredos',
        'Outros'],
  'os 12 tipos, com os nomes novos, na ordem'
);
select is(
  (select cor || ' ' || icone from public.categorias where id = 'atividade'),
  '#8e5bd6 flag',
  'Atividades fica com a cor e o ícone de "Missões e atividades"'
);
select is(
  (select icone from public.categorias where id = 'missao'),
  'target',
  'Missões ganha outro ícone'
);
select is(
  (select icone from public.categorias where id = 'animal'),
  'paw',
  'Animais tem ícone próprio'
);
select is(
  (select count(distinct cor)::int from public.categorias),
  12,
  'cada tipo tem uma cor'
);
select ok(
  (select tgenabled = 'O' from pg_trigger where tgname = 'locais_atualizado_em'),
  'o gatilho de atualizado_em continua ligado depois da migração'
);

-- ---------------------------------------------------------------------------
-- Classes: quantas por tipo, e os grupos na ordem do jogo
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select categoria_id || ':' || count(*) from public.classes
     group by categoria_id order by categoria_id $$,
  array['animal:8', 'arma:4', 'atividade:35', 'colecionavel:44', 'veiculo:43', 'wyman:5'],
  'Armas 4, Animais 8, Coleções 44, Atividades 35 (e os 43 veículos e os 5 carros do Wyman)'
);
select is_empty(
  $$ select 1 from public.classes
     where categoria_id in ('missao', 'evento', 'dinheiro', 'servico', 'segredo', 'outro') $$,
  'Missões, Eventos aleatórios, Cofres, Lojas e serviços, Segredos e Outros não têm classes'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'arma' order by ordem $$,
  array['Armas', 'Corpo a corpo', 'Explosivos', 'Variantes'],
  'as classes de Armas, sem grupo'
);
select results_eq(
  $$ select nome from public.classes where categoria_id = 'animal' order by ordem $$,
  array['Caça', 'Pesca', 'Mamíferos', 'Cães e gatos', 'Répteis e anfíbios', 'Aves',
        'Animais aquáticos', 'Outros'],
  'as classes de Animais, sem grupo'
);
select results_eq(
  $$ select coalesce(grupo, '-') || ':' || count(*) from public.classes
     where categoria_id = 'colecionavel' group by grupo order by min(ordem) $$,
  array['Tesouros do Kenton:8', 'Cartas Colecionáveis:16', 'Locais de Waink:3',
        'Arte de Rua do Ahol:4', '-:1', 'Exploração:12'],
  'Coleções: os grupos na ordem, com Murais 1010 solta antes de Exploração'
);
select results_eq(
  $$ select coalesce(grupo, '-') || ':' || count(*) from public.classes
     where categoria_id = 'atividade' group by grupo order by min(ordem) $$,
  array['Esportes:9', 'Corridas:5', 'Desafios de corrida:10', 'Estandes de Tiro:2',
        'Jogos:4', 'Acrobacias:4', '-:1'],
  'Atividades: os grupos na ordem, com Drones da Top Fun solta no fim'
);
select is_empty(
  $$ select categoria_id, ordem from public.classes
     group by categoria_id, ordem having count(*) > 1 $$,
  'nenhuma ordem repetida dentro de um tipo'
);

-- ---------------------------------------------------------------------------
-- A classe do local continua presa ao tipo (Pesca de Animais não é a Pesca de Atividades)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Lago do robalo', 'animal', 'pesca') $$,
  'animal com uma classe de Animais é aceito'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Pesca errada', 'animal', 'esporte-pesca') $$,
  '23503', null, 'a Pesca de Atividades não vale para um animal'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Fliperama', 'atividade', 'jogo-tenebrae-lux') $$,
  'atividade com uma classe de Atividades é aceita'
);

select * from finish();
rollback;
