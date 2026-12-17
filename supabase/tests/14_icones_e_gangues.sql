-- Ícones e gangues (#89): TB-21 de docs/06-testes.md. Os ícones novos nas classes; as gangues
-- como subclasses de Operações ilegais, na ordem, com o desenho delas (Outros criminosos herda a
-- máscara); um local numa gangue, com o ícone na live; e quem lê (todos, também sem login,
-- ADR-0009) e quem não escreve. Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

-- ---------------------------------------------------------------------------
-- Os ícones novos
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select id, icone from public.classes
     where id in ('easter-egg', 'operacao-ilegal', 'locais-de-waink', 'basquete',
                  'flamingo-de-cocaina')
     order by id $$,
  $$ values ('basquete'::text, 'basquete'::text),
            ('easter-egg', 'ovo-de-pascoa'),
            ('flamingo-de-cocaina', 'flamingo'),
            ('locais-de-waink', 'waink'),
            ('operacao-ilegal', 'mascara') $$,
  'Easter Eggs, Operações ilegais, Locais de WAiNK, basquete e flamingos com o desenho novo'
);
select is_empty(
  $$ select 1 from public.classes where pai_id = 'locais-de-waink' and icone is not null $$,
  'as subclasses dos Locais de WAiNK herdam a flor'
);

-- ---------------------------------------------------------------------------
-- As gangues
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select nome, icone from public.classes where pai_id = 'operacao-ilegal' order by ordem $$,
  $$ values ('Kingfishers'::text, 'kingfishers'::text),
            ('Kolt e Associados', 'kolt-e-associados'),
            ('M7', 'm7'),
            ('La Polilla Negra', 'la-polilla-negra'),
            ('Capítulo Final', 'capitulo-final'),
            ('San4San', 'san4san'),
            ('PTT Youngin$', 'ptt-youngins'),
            ('Irmãos Guardia', 'irmaos-guardia'),
            ('Outros criminosos', null) $$,
  'Operações ilegais: as 8 gangues com o desenho e Outros criminosos sem (herda a máscara)'
);
select is_empty(
  $$ select 1 from public.classes
     where pai_id = 'operacao-ilegal' and (categoria_id <> 'roubo' or grupo is not null) $$,
  'as gangues são de Roubos e sem seção (a seção, Alvos, é da mãe)'
);

-- ---------------------------------------------------------------------------
-- Um local numa gangue e outro em Outros criminosos: o ícone na live
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local');
-- A live é do admin (#80): sem a linha em admins, a chave não mostra nada.
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, categoria_id, classe_id, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Galpão dos Kingfishers', 'roubo', 'kingfishers', 0.5, 0.5),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Esconderijo', 'roubo', 'outros-criminosos', 0.4, 0.4);
insert into public.sobreposicoes (owner_id, chave, local_id) values
  ('11111111-1111-1111-1111-111111111111', 'a0a0a0a0-0000-4000-8000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000001');

set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'kingfishers',
  'na live, o local de uma gangue vem com o desenho da gangue'
);

reset role;
update public.sobreposicoes set local_id = 'aaaaaaaa-0000-0000-0000-000000000002'
where chave = 'a0a0a0a0-0000-4000-8000-000000000001';
set local role anon;
select is(
  public.local_na_live('a0a0a0a0-0000-4000-8000-000000000001')->'local'->'tipo'->>'icone',
  'mascara',
  'na live, Outros criminosos vem com a máscara da mãe'
);

-- ---------------------------------------------------------------------------
-- Sem login, lê as gangues (o mapa é aberto); logado sem ser admin, não escreve
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from public.classes where pai_id = 'operacao-ilegal'),
  9,
  'anônimo lê as 9 subclasses de Operações ilegais'
);
select is(
  (select icone from public.classes where id = 'easter-egg'),
  'ovo-de-pascoa',
  'anônimo lê o ícone de uma classe'
);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is_empty(
  $$ update public.classes set icone = 'star' where id = 'kingfishers' returning id $$,
  'logado não troca o ícone de uma gangue'
);
select throws_ok(
  $$ insert into public.classes (id, categoria_id, pai_id, nome)
     values ('outra-gangue', 'roubo', 'operacao-ilegal', 'Outra') $$,
  '42501', null, 'logado não cria gangue'
);
select is_empty(
  $$ delete from public.classes where id = 'm7' returning id $$,
  'logado não apaga gangue'
);

select * from finish();
rollback;
