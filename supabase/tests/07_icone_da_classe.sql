-- Ícone por classe (#72): TB-11 de docs/06-testes.md. As Cartas Colecionáveis têm o próprio
-- ícone, e outras também, desde a #75, a #77 e a #79 (a lista está no TB-13 e no TB-14); as
-- outras classes, nenhum. Desde a #79, a subclasse sem ícone usa o da mãe; sem ele, o pino usa
-- o da categoria. A sobreposição do OBS devolve o ícone do pino. Roda com `npm run test:db`;
-- tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- ---------------------------------------------------------------------------
-- A coluna e os dados
-- ---------------------------------------------------------------------------
select col_is_null('public', 'classes', 'icone', 'classes.icone é opcional (nulo: o do tipo)');
select col_type_is('public', 'classes', 'icone', 'text', 'classes.icone é texto, como categorias.icone');
select results_eq(
  $$ select id from public.classes where icone = 'cards' $$,
  array['cartas-colecionaveis'],
  'o ícone das cartas fica na mãe, Cartas Colecionáveis; as 16 subclasses herdam (#79)'
);
select results_eq(
  $$ select icone, count(*)::int from public.classes where icone is not null
     group by icone order by icone $$,
  $$ values ('ahol'::text, 1), ('basquete', 1), ('cabide', 1), ('camisa-havaiana', 1),
            ('camiseta', 1), ('camiseta-rasgada', 1), ('capitulo-final', 1), ('cards', 1),
            ('carro-lilas', 1), ('cesta', 1), ('cofre', 1), ('exclamacao', 1), ('flamingo', 1),
            ('food-truck', 1), ('garagem', 1), ('garfo-e-faca', 1), ('garrafa', 1),
            ('golfe', 1), ('halter', 1), ('hamburguer', 1), ('irmaos-guardia', 1),
            ('kingfishers', 1), ('kolt-e-associados', 1), ('la-polilla-negra', 1),
            ('laboratorio', 1), ('livro', 1), ('loja-de-armas', 1), ('loja-de-armas-p', 1),
            ('loja-de-armas-r', 1), ('m7', 1), ('mascara', 1), ('meditacao', 1), ('musica', 1),
            ('ovo-de-pascoa', 1), ('peixe', 1), ('ptt-youngins', 1), ('refugio', 1),
            ('salto', 1), ('san4san', 1), ('saque', 1), ('scoop', 1), ('taca', 1),
            ('tatuagem', 1), ('tenis', 1), ('tesoura', 1), ('waink', 1) $$,
  'só essas classes têm ícone próprio (#72, #75, #77, #79, #89, #93, #97)'
);

-- ---------------------------------------------------------------------------
-- Dados: A com três locais, um na live (como postgres, sem a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Banca de cartas', 'colecionavel', 'cartas-vc-narcos', 0.4, 0.6),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Baú do Kenton', 'colecionavel', 'nuestra-senora-del-ocio', 0.5, 0.5),
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   'Coleção solta', 'colecionavel', null, 0.3, 0.3);

-- A live é do admin (#80): sem a linha em admins, a chave não mostra nada.
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- Logado: lê o ícone das classes, como o resto da tabela
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select icone from public.classes where id = 'cartas-colecionaveis'),
  'cards',
  'logado lê o ícone da classe'
);
-- Sem política de escrita, a RLS não deixa a linha aparecer para o update (como no TB-09).
select is_empty(
  $$ update public.classes set icone = 'star' where id = 'cartas-colecionaveis' returning id $$,
  'logado não troca o ícone de uma classe'
);

-- ---------------------------------------------------------------------------
-- Anônimo (a página no OBS): o ícone do pino, sem ler a tabela de classes
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';

select isnt_empty('select 1 from public.classes', 'anônimo lê as classes (o mapa é aberto, #80)');
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001'),
  jsonb_build_object('local', jsonb_build_object(
    'nome', 'Banca de cartas', 'regiao', null, 'itens', '[]'::jsonb, 'x', 0.4, 'y', 0.6,
    'tipo', jsonb_build_object('nome', 'Coleções', 'cor', '#d9a106', 'icone', 'cards'),
    'print', null
  )),
  'na live, a subclasse sem ícone: o das cartas, da mãe, e os mesmos campos de antes (sem a pauta)'
);

-- Trocar o local da live (como postgres) para os outros dois.
reset role;
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'star',
  'na live, a classe sem ícone: o do tipo'
);

reset role;
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000003';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'star',
  'na live, o local sem classe: o do tipo'
);

-- ---------------------------------------------------------------------------
-- A função trocada mantém o que a de antes garantia
-- ---------------------------------------------------------------------------
reset role;
select ok(
  has_function_privilege('anon', 'public.local_na_live(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.local_na_live(uuid)', 'execute')
    and (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
         where oid = 'public.local_na_live(uuid)'::regprocedure),
  'local_na_live: anon e logado chamam; roda como o dono, com search_path vazio'
);

select * from finish();
rollback;
