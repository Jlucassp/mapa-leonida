-- Ícones de mais classes e três classes novas (#77): TB-13 de docs/06-testes.md. As classes
-- novas em Coleções › Exploração, na ordem e com o ícone; os ícones das que já existiam; e o
-- local com uma classe nova, também na live. Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- ---------------------------------------------------------------------------
-- As classes novas, no fim de Exploração
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes
     where categoria_id = 'colecionavel' and grupo = 'Exploração' order by ordem $$,
  array['Descobertas Subaquáticas', 'Revistas, livros e gibis', 'Meditações',
        'Flamingos de cocaína', 'Playlists notáveis', 'Estilos de revista do Jason',
        'Estilos de revista da Lucia', 'Tatuagens de revista', 'Relógios de luxo',
        'Laboratórios de bala-gato', 'Caixas de saque amarelas', 'Contêineres da Scoop'],
  'Exploração: as 9 de antes e as 3 novas no fim'
);
select results_eq(
  $$ select id, icone from public.classes
     where id in ('laboratorio-de-bala-gato', 'caixa-de-saque-amarela', 'conteiner-da-scoop')
     order by ordem $$,
  $$ values ('laboratorio-de-bala-gato'::text, 'laboratorio'::text),
            ('caixa-de-saque-amarela', 'saque'),
            ('conteiner-da-scoop', 'scoop') $$,
  'as classes novas já vêm com o ícone'
);

-- ---------------------------------------------------------------------------
-- Os ícones das classes que já existiam
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, icone from public.classes
     where icone in ('livro', 'ahol', 'salto', 'musica', 'cabide') order by categoria_id, ordem $$,
  $$ values ('salto-acrobatico'::text, 'salto'::text),
            ('ahol-pneus', 'ahol'), ('ahol-aros', 'ahol'), ('ahol-baldes', 'ahol'),
            ('ahol-cadeiras', 'ahol'),
            ('revista-livro-gibi', 'livro'),
            ('playlist-notavel', 'musica'),
            ('estilo-de-revista-jason', 'cabide'), ('estilo-de-revista-lucia', 'cabide'),
            ('tatuagem-de-revista', 'cabide') $$,
  'livro, Ahol (o grupo todo), rampa, nota musical e cabide (as três revistas de estilo)'
);
select is(
  (select icone from public.classes where id = 'ponte-aerea'),
  null,
  'as outras Acrobacias continuam com o ícone do tipo'
);

-- ---------------------------------------------------------------------------
-- Locais com as classes novas, e a live
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'Laboratório do pântano', 'colecionavel', 'laboratorio-de-bala-gato', 0.4, 0.6) $$,
  'um local de Coleções com uma classe nova é aceito'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id, classe_id)
     values ('11111111-1111-1111-1111-111111111111', 'Caixa errada', 'arma', 'caixa-de-saque-amarela') $$,
  '23503', null, 'a classe nova não vale em outro tipo'
);

insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo',
  jsonb_build_object('nome', 'Coleções', 'cor', '#d9a106', 'icone', 'laboratorio'),
  'na live, o laboratório: o ícone da classe nova, com o nome e a cor de Coleções'
);

reset role;
update public.locais set categoria_id = 'atividade', classe_id = 'salto-acrobatico'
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
