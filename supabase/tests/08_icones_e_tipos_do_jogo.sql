-- Ícones do jogo e tipos novos (#75): TB-12 de docs/06-testes.md. Os 12 tipos, com os nomes,
-- as cores e os ícones novos; o tipo "Ache carros para o Wyman" com os 5 carros como classes;
-- "Eventos aleatórios" sem classes; "Dinheiro" virou "Cofres" sem mudar o id; Meditações com
-- ícone próprio. Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- A passagem dos locais de "Carros do Wyman" (Coleções) para o tipo novo acontece só na
-- migração e não dá para repetir aqui (o banco de teste nasce vazio): foi conferida aplicando
-- a migração sobre um banco com locais, como a produção. O que fica para conferir é o gatilho
-- de `atualizado_em`, desligado durante a passagem: ele precisa voltar ligado.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
select results_eq(
  'select id, nome, cor, icone, ordem from public.categorias order by ordem',
  $$ values
    ('arma'::text,     'Armas'::text,                    '#e4572e'::text, 'pistola'::text,      1),
    ('veiculo',        'Veículos de destaque',           '#2a7de1',       'carro',              2),
    ('wyman',          'Ache carros para o Wyman',       '#d3acff',       'carro-lilas',        3),
    ('animal',         'Animais',                        '#9c6b30',       'paw',                4),
    ('colecionavel',   'Coleções',                       '#d9a106',       'star',               5),
    ('atividade',      'Atividades',                     '#8e5bd6',       'flag',               6),
    ('missao',         'Missões',                        '#4c51bf',       'target',             7),
    ('evento',         'Eventos aleatórios',             '#ff6eb4',       'exclamacao',         8),
    ('dinheiro',       'Cofres',                         '#2f9e66',       'cofre',              9),
    ('servico',        'Lojas e serviços',               '#d6406f',       'shopping-bag',      10),
    ('segredo',        'Segredos',                       '#0e9b9b',       'eye',               11),
    ('outro',          'Outros',                         '#6b7280',       'circle',            12)
  $$,
  'os 12 tipos, na ordem do jogo, com os nomes, as cores e os ícones novos'
);
select is(
  (select count(distinct icone)::int from public.categorias),
  12,
  'cada tipo tem um ícone diferente'
);
select ok(
  (select tgenabled = 'O' from pg_trigger where tgname = 'locais_atualizado_em'),
  'o gatilho de atualizado_em continua ligado depois da migração'
);

-- ---------------------------------------------------------------------------
-- Classes: os carros do Wyman e as Meditações
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes where categoria_id = 'wyman' and grupo is null order by ordem $$,
  array['Transgressor (1967)', 'Riata (1970)', 'Mamba GT (1964)', 'Reynolds Kit Car',
        'Deviant (1972)'],
  'Ache carros para o Wyman: os 5 carros, sem grupo, na ordem'
);
select is_empty(
  $$ select 1 from public.classes where id = 'carros-do-wyman' $$,
  '"Carros do Wyman" saiu de Coleções › Exploração'
);
select is_empty(
  $$ select 1 from public.classes where categoria_id = 'evento' $$,
  'Eventos aleatórios ainda não tem classes'
);
select is(
  (select categoria_id || ' › ' || grupo || ' › ' || nome || ': ' || icone
   from public.classes where id = 'meditacao'),
  'colecionavel › Exploração › Meditações: meditacao',
  'Meditações fica em Coleções › Exploração, com o ícone próprio'
);

-- ---------------------------------------------------------------------------
-- Locais: a classe continua presa ao tipo
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Riata no deserto', 'wyman', 'riata', 0.4, 0.6) $$,
  'um carro do Wyman com a classe dele é aceito'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Carro antigo', 'colecionavel', 'riata') $$,
  '23503', null, 'a classe de um carro do Wyman não vale em Coleções'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Carro antigo', 'colecionavel', 'carros-do-wyman') $$,
  '23503', null, '"Carros do Wyman" não existe mais como classe'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id)
     values ('11111111-1111-1111-1111-111111111111', 'Assalto na loja', 'evento') $$,
  'um evento aleatório, sem classe, é aceito'
);
select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
             'Pedra da meditação', 'colecionavel', 'meditacao', 0.5, 0.5) $$,
  'Meditações continua valendo em Coleções'
);

-- ---------------------------------------------------------------------------
-- Na live: o ícone novo do tipo ou o da classe
-- ---------------------------------------------------------------------------
insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo',
  jsonb_build_object('nome', 'Ache carros para o Wyman', 'cor', '#d3acff', 'icone', 'carro-lilas'),
  'na live, o carro do Wyman: o tipo novo, com o carro lilás'
);

reset role;
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'meditacao',
  'na live, a meditação: o ícone da classe'
);

reset role;
select * from finish();
rollback;
