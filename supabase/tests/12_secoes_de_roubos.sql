-- Seções da barra lateral (#81): TB-19 de docs/06-testes.md. As classes de Roubos na ordem nova,
-- com as seções "Alvos" e "Locais de entrega" em `classes.grupo`; as subclasses de Receptadores;
-- só Roubos com seções; um local numa subclasse nova; e quem lê `grupo` (todos, também sem
-- login, ADR-0009) e quem não escreve. Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- ---------------------------------------------------------------------------
-- Roubos: as classes de cima na ordem, com a seção de cada uma
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome, grupo from public.classes
     where categoria_id = 'roubo' and pai_id is null order by ordem $$,
  $$ values ('Cofres'::text, null::text),
            ('Laboratórios de bala-gato', null),
            ('Operações ilegais', 'Alvos'),
            ('Assaltos a banco', 'Alvos'),
            ('Assaltos a bancos grandes', 'Alvos'),
            ('Agências de empréstimo', 'Alvos'),
            ('Roubos rápidos', 'Alvos'),
            ('Caixas eletrônicos rebocáveis', 'Alvos'),
            ('Assaltos', 'Alvos'),
            ('Receptadores', 'Locais de entrega') $$,
  'Roubos: Cofres e Laboratórios sem seção, depois os Alvos e os Locais de entrega'
);
select results_eq(
  $$ select nome from public.classes where pai_id = 'receptador' order by ordem $$,
  array['Randy', 'Moses', 'Pay ''n'' Sprays'],
  'Receptadores: Randy, Moses e Pay ''n'' Sprays'
);
select is_empty(
  $$ select 1 from public.classes where pai_id = 'receptador' and grupo is not null $$,
  'as subclasses não têm seção (a seção é da classe de cima)'
);
select is_empty(
  $$ select 1 from public.classes where grupo is not null and categoria_id <> 'roubo' $$,
  'só Roubos tem seções'
);
select is_empty(
  $$ select categoria_id, pai_id, ordem from public.classes
     group by categoria_id, pai_id, ordem having count(*) > 1 $$,
  'nenhuma ordem repetida entre classes irmãs'
);

-- ---------------------------------------------------------------------------
-- Um local numa subclasse nova
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Oficina do Randy', 'roubo', 'receptador-randy') $$,
  'um local no Randy é aceito em Roubos'
);

-- ---------------------------------------------------------------------------
-- Sem login, lê as seções (o mapa é aberto); logado também, e não escreve
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select is(
  (select grupo from public.classes where id = 'assalto'),
  'Alvos',
  'anônimo lê a seção de uma classe'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select count(*)::int from public.classes where grupo = 'Alvos'),
  7,
  'logado lê as 7 classes dos Alvos'
);
select is_empty(
  $$ update public.classes set grupo = 'Trocado' returning id $$,
  'logado não troca a seção'
);
select throws_ok(
  $$ insert into public.classes (id, categoria_id, pai_id, nome) values ('outro-receptador', 'roubo', 'receptador', 'Outro') $$,
  '42501', null, 'logado não cria subclasse'
);

select * from finish();
rollback;
