-- Ícones de mais classes e três classes novas (#77): TB-13 de docs/06-testes.md. As três
-- classes novas, com o ícone, no lugar em que a #79 deixou (o laboratório em Roubos; as caixas
-- de saque e os contêineres da Scoop no fim de Coleções); os ícones das que já existiam (o do
-- Ahol e o do cabide na mãe, desde a #79); e o local com uma classe nova, também na live. Roda
-- com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- ---------------------------------------------------------------------------
-- As classes novas
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes
     where categoria_id = 'colecionavel' and pai_id is null order by ordem $$,
  array['Tesouros do Kenton', 'Cartas Colecionáveis', 'Revistas, livros e gibis',
        'Flamingos de cocaína', 'Playlists notáveis', 'Revistas de estilo', 'Relógios de luxo',
        'Caixas de saque amarelas', 'Contêineres da Scoop'],
  'Coleções termina com as caixas de saque e os contêineres da Scoop (#79)'
);
select results_eq(
  $$ select id, categoria_id, icone from public.classes
     where id in ('laboratorio-de-bala-gato', 'caixa-de-saque-amarela', 'conteiner-da-scoop')
     order by categoria_id desc, ordem $$,
  $$ values ('laboratorio-de-bala-gato'::text, 'roubo'::text, 'laboratorio'::text),
            ('caixa-de-saque-amarela', 'colecionavel', 'saque'),
            ('conteiner-da-scoop', 'colecionavel', 'scoop') $$,
  'as classes novas com o ícone; o laboratório em Roubos (#79)'
);

-- ---------------------------------------------------------------------------
-- Os ícones das classes que já existiam
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, icone from public.classes
     where icone in ('livro', 'ahol', 'salto', 'musica', 'cabide') order by categoria_id, ordem $$,
  $$ values ('revista-livro-gibi'::text, 'livro'::text),
            ('playlist-notavel', 'musica'),
            ('revistas-de-estilo', 'cabide'),
            ('salto-acrobatico', 'salto'),
            ('ahol-sniffs-glue', 'ahol') $$,
  'livro, nota musical, cabide (na mãe, Revistas de estilo), rampa e Ahol (na mãe)'
);
select is(
  (select icone from public.classes where id = 'ponte-aerea'),
  null,
  'Ponte aérea continua com o ícone da categoria'
);

-- ---------------------------------------------------------------------------
-- Locais com as classes novas, e a live
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Laboratório do pântano', 'roubo', 'laboratorio-de-bala-gato', 0.4, 0.6) $$,
  'um local de Roubos com o laboratório é aceito'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Caixa errada', 'arma', 'caixa-de-saque-amarela') $$,
  '23503', null, 'a classe nova não vale em outra categoria'
);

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
  jsonb_build_object('nome', 'Roubos', 'cor', '#2f9e66', 'icone', 'laboratorio'),
  'na live, o laboratório: o ícone da classe, com o nome e a cor de Roubos'
);

reset role;
update public.locais set categoria_id = 'exploracao', classe_id = 'salto-acrobatico'
where id = 'aaaaaaaa-0000-0000-0000-000000000001';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'salto',
  'na live, o salto acrobático: a rampa'
);

reset role;
select * from finish();
rollback;
