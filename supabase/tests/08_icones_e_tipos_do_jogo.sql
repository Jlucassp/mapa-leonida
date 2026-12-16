-- Ícones do jogo e tipos novos (#75): TB-12 de docs/06-testes.md. Os ícones do jogo nas
-- categorias (pistola, carro) e o que a #75 criou, no lugar em que a #79 deixou: os carros do
-- Wyman como subclasses de Exploração › Ache carros para o Wyman (carro lilás), Eventos
-- aleatórios em Missões (exclamação), Cofres em Roubos (cofre) e as Meditações com o ícone
-- próprio. Roda com `npm run test:db`; tudo é desfeito no fim.
--
-- A passagem dos locais de "Carros do Wyman" (Coleções) para o tipo novo, e depois para
-- Exploração, acontece só nas migrações e não dá para repetir aqui (o banco de teste nasce
-- vazio): foi conferida aplicando as migrações sobre um banco com locais, como a produção. O
-- que fica para conferir é o gatilho de `atualizado_em`, desligado durante a passagem: ele
-- precisa voltar ligado.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- ---------------------------------------------------------------------------
-- Ícones do jogo
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, nome, icone from public.categorias where id in ('arma', 'veiculo') order by ordem $$,
  $$ values ('arma'::text, 'Armas'::text, 'pistola'::text),
            ('veiculo', 'Veículos de destaque', 'carro') $$,
  'Armas com a pistola e Veículos de destaque com o carro'
);
select is(
  (select count(distinct icone)::int from public.categorias),
  10,
  'cada categoria tem um ícone diferente'
);
select results_eq(
  $$ select id, categoria_id, icone from public.classes
     where id in ('evento-aleatorio', 'cofre', 'carros-do-wyman', 'meditacao')
     order by categoria_id, ordem $$,
  $$ values ('meditacao'::text, 'exploracao'::text, 'meditacao'::text),
            ('carros-do-wyman', 'exploracao', 'carro-lilas'),
            ('evento-aleatorio', 'missao', 'exclamacao'),
            ('cofre', 'roubo', 'cofre') $$,
  'os desenhos da #75 seguem nas classes: meditação, carro lilás, exclamação e cofre (#79)'
);
select ok(
  (select tgenabled = 'O' from pg_trigger where tgname = 'locais_atualizado_em'),
  'o gatilho de atualizado_em continua ligado depois das migrações'
);

-- ---------------------------------------------------------------------------
-- Os carros do Wyman
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes where pai_id = 'carros-do-wyman' order by ordem $$,
  array['Transgressor (1967)', 'Riata (1970)', 'Mamba GT (1964)', 'Reynolds Kit Car',
        'Deviant (1972)'],
  'Ache carros para o Wyman: os 5 carros, como subclasses, na ordem'
);
select is_empty(
  $$ select 1 from public.categorias where id in ('wyman', 'evento', 'dinheiro') $$,
  'as categorias da #75 viraram classes (#79)'
);

-- ---------------------------------------------------------------------------
-- Locais: a classe continua presa à categoria
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Riata no deserto', 'exploracao', 'riata', 0.4, 0.6) $$,
  'um carro do Wyman com a classe dele é aceito'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Carro antigo', 'colecionavel', 'riata') $$,
  '23503', null, 'a classe de um carro do Wyman não vale em Coleções'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Assalto na loja', 'missao', 'evento-aleatorio') $$,
  'um evento aleatório é aceito em Missões'
);
select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
             'Pedra da meditação', 'exploracao', 'meditacao', 0.5, 0.5) $$,
  'Locais de meditação vale em Exploração'
);

-- ---------------------------------------------------------------------------
-- Na live: o ícone da classe, ou o da mãe
-- ---------------------------------------------------------------------------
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
  jsonb_build_object('nome', 'Exploração', 'cor', '#0e9b9b', 'icone', 'carro-lilas'),
  'na live, o carro do Wyman: Exploração, com o carro lilás da mãe'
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
