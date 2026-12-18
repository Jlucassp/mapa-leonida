-- Pessoal e o print na live (#93): TB-22 de docs/06-testes.md. A categoria Pessoal em primeiro,
-- com a seta; Refúgios e Garagens com os desenhos; Marcas Sem Descarga nos Locais de WAiNK; o
-- nome DireitAsa; a live com o primeiro print (ou nulo); e quem lê (todos, também sem login,
-- ADR-0009) e quem não escreve. Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- ---------------------------------------------------------------------------
-- Pessoal, a primeira categoria, e as classes dela
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, nome, cor, icone from public.categorias order by ordem limit 2 $$,
  $$ values ('pessoal'::text, 'Pessoal'::text, '#be4bdb'::text, 'seta'::text),
            ('missao', 'Missões', '#4c51bf', 'target') $$,
  'Pessoal é a primeira, com a seta; Missões vem logo depois'
);
select is(
  (select count(distinct ordem)::int from public.categorias),
  (select count(*)::int from public.categorias),
  'cada categoria numa posição'
);
select results_eq(
  $$ select nome, icone from public.classes where categoria_id = 'pessoal' order by ordem $$,
  $$ values ('Refúgios'::text, 'refugio'::text), ('Garagens', 'garagem') $$,
  'Pessoal: Refúgios e Garagens, com os desenhos'
);
select is_empty(
  $$ select 1 from public.classes where categoria_id = 'pessoal'
     and (pai_id is not null or grupo is not null) $$,
  'Refúgios e Garagens não têm mãe nem seção'
);

-- ---------------------------------------------------------------------------
-- Marcas Sem Descarga e DireitAsa
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome from public.classes where pai_id = 'locais-de-waink' order by ordem $$,
  array['Pontos de Interesse', 'Curiosidades', 'Esculturas', 'Marcas Sem Descarga'],
  'Locais de WAiNK: Marcas Sem Descarga depois de Esculturas'
);
select is(
  (select categoria_id || ' ' || coalesce(icone, 'herda') from public.classes
   where id = 'waink-marca-sem-descarga'),
  'exploracao herda',
  'Marcas Sem Descarga é de Exploração e herda a flor da mãe'
);
select is(
  (select nome from public.classes where id = 'cartas-direitasa'),
  'DireitAsa: Herói Americano',
  'o nome da cartinha é DireitAsa'
);

-- ---------------------------------------------------------------------------
-- A live com o primeiro print
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');
-- A live é do admin (#80): sem a linha em admins, a chave não mostra nada.
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Motel do capítulo 1', 'pessoal', 'refugios', 0.5, 0.5),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Garagem do porto', 'pessoal', 'garagens', 0.4, 0.4);
-- Dois prints: o de ordem 0 é a capa, mesmo criado depois.
insert into public.prints (local_id, owner_id, caminho, largura, altura, ordem, criado_em) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/b.webp',
   1920, 1080, 1, now() - interval '1 day'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/a.webp',
   600, 900, 0, now());
insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'print',
  '{"caminho": "11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/a.webp",
    "largura": 600, "altura": 900}'::jsonb,
  'na live, o primeiro print do local (o da capa): caminho e medidas'
);
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'refugio',
  'na live, um refúgio vem com a casinha'
);

reset role;
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000002'
where chave = 'a0a0a0a0-0000-4000-8000-000000000001';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'print',
  'null'::jsonb,
  'local sem print: print nulo'
);

-- ---------------------------------------------------------------------------
-- Sem login, lê Pessoal (o mapa é aberto); logado sem ser admin, não escreve
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from public.classes where categoria_id = 'pessoal'),
  2,
  'anônimo lê as classes de Pessoal'
);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is_empty(
  $$ update public.categorias set ordem = 99 where id = 'pessoal' returning id $$,
  'logado não muda a ordem das categorias'
);
select throws_ok(
  $$ insert into public.classes (id, categoria_id, nome) values ('casas', 'pessoal', 'Casas') $$,
  '42501', null, 'logado não cria classe em Pessoal'
);
select is_empty(
  $$ delete from public.classes where id = 'garagens' returning id $$,
  'logado não apaga Garagens'
);

select * from finish();
rollback;
