-- Admin, pautas, "já peguei" por usuário e sugestões (#80, ADR-0009): TB-15 a TB-18 de
-- docs/06-testes.md. Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(84);

-- ---------------------------------------------------------------------------
-- Estrutura: colunas que saíram, RLS, políticas, privilégios e a função eh_admin
-- ---------------------------------------------------------------------------
select hasnt_column('public', 'locais', 'pauta', 'a pauta saiu de locais (foi para pautas)');
select hasnt_column('public', 'locais', 'coletado', 'o "já peguei" saiu de locais (foi para encontrados)');
select ok(
  (select bool_and(rowsecurity) from pg_tables
    where schemaname = 'public'
      and tablename in ('admins', 'pautas', 'encontrados', 'sugestoes', 'prints_sugeridos')),
  'RLS ligada nas 5 tabelas novas'
);
select policies_are('public', 'admins', array[]::text[], 'admins: nenhuma política (ninguém pela API)');
select policies_are('public', 'pautas', array['pautas: só o admin']);
select policies_are('public', 'encontrados', array['encontrados: cada um os seus']);
select policies_are(
  'public', 'sugestoes',
  array['sugestoes: autor e admin veem', 'sugestoes: quem entrou envia', 'sugestoes: admin decide',
        'sugestoes: admin recusa']
);
select policies_are(
  'public', 'prints_sugeridos',
  array['prints_sugeridos: autor e admin veem', 'prints_sugeridos: autor envia',
        'prints_sugeridos: admin apaga']
);
select ok(
  not has_table_privilege('anon', 'public.admins', 'SELECT')
  and not has_table_privilege('anon', 'public.pautas', 'SELECT')
  and not has_table_privilege('anon', 'public.encontrados', 'SELECT')
  and not has_table_privilege('anon', 'public.sugestoes', 'SELECT')
  and not has_table_privilege('anon', 'public.prints_sugeridos', 'SELECT'),
  'anônimo não lê admins, pautas, encontrados, sugestões nem os prints delas'
);
select table_privs_are('public', 'admins', 'authenticated', array[]::text[], 'logado sem privilégio em admins');
select table_privs_are(
  'public', 'encontrados', 'authenticated', array['SELECT', 'INSERT', 'DELETE'],
  'encontrados: ler, marcar e desmarcar (nada de alterar ou TRUNCATE)'
);
select column_privs_are(
  'public', 'sugestoes', 'situacao', 'authenticated', array['SELECT', 'UPDATE'],
  'quem entrou não escolhe a situação ao enviar; só a troca (e a RLS só deixa o admin)'
);
select column_privs_are(
  'public', 'sugestoes', 'autor_id', 'authenticated', array['SELECT'],
  'o autor da sugestão vem do login'
);
select ok(
  not has_table_privilege('authenticated', 'public.pautas', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.sugestoes', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.prints_sugeridos', 'TRUNCATE'),
  'logado não pode TRUNCATE nas tabelas novas'
);
select function_privs_are(
  'public', 'eh_admin', array[]::text[], 'anon', array['EXECUTE'], 'anônimo pergunta se é admin'
);
select is_definer('public', 'eh_admin', array[]::text[], 'eh_admin roda como o dono (lê admins)');
select ok(
  (select bool_and(proconfig @> array['search_path=""']) from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('eh_admin', 'limitar_sugestoes', 'limitar_prints_sugeridos')),
  'as funções novas fixam search_path vazio'
);

-- ---------------------------------------------------------------------------
-- Dados: A é o admin; B e C, usuários padrão; dois locais do admin, um com pauta
-- (como postgres, sem a RLS)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@teste.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@teste.local'),
  ('33333333-3333-3333-3333-333333333333', 'c@teste.local');

insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111');

insert into public.locais (id, owner_id, nome, categoria_id, regiao, x, y) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Posto da praia', 'veiculo', 'Vice City', 0.5, 0.5),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'Mirante', 'outro', 'Norte', 0.4, 0.4);

insert into public.pautas (local_id, texto) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Pauta do posto');

-- Restrições das pautas (como postgres)
select throws_ok(
  $$ insert into public.pautas (local_id, texto) values ('aaaaaaaa-0000-0000-0000-000000000002', '   ') $$,
  '23514', null, 'pauta vazia é recusada (vazio é "sem pauta")'
);
select throws_ok(
  $$ insert into public.pautas (local_id, texto) values ('aaaaaaaa-0000-0000-0000-000000000002', repeat('a', 2001)) $$,
  '23514', null, 'pauta com mais de 2000 caracteres é recusada (RN-03)'
);

-- ===========================================================================
-- TB-15: admin
-- ===========================================================================
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is(public.eh_admin(), false, 'TB-15: B não é admin');
select throws_ok(
  $$ insert into public.admins (user_id) values ('22222222-2222-2222-2222-222222222222') $$,
  '42501', null, 'TB-15: B não se marca como admin'
);
select is_empty('select 1 from public.pautas', 'TB-15: B não lê as pautas');
select throws_ok(
  $$ insert into public.pautas (local_id, texto) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Minha') $$,
  '42501', null, 'TB-15: B não cria pauta'
);
select is_empty(
  $$ update public.pautas set texto = 'Trocada' returning 1 $$,
  'TB-15: B não altera pauta'
);

-- ===========================================================================
-- TB-16: "já peguei" de cada usuário (B marca; C não vê nem desmarca)
-- ===========================================================================
select lives_ok(
  $$ insert into public.encontrados (local_id) values ('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'TB-16: B marca um local como encontrado'
);
select results_eq(
  'select user_id from public.encontrados',
  array['22222222-2222-2222-2222-222222222222'::uuid],
  'TB-16: o encontrado é de quem marcou'
);
select throws_ok(
  $$ insert into public.encontrados (user_id, local_id)
     values ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000002') $$,
  '42501', null, 'TB-16: B não marca em nome de C'
);
select throws_ok(
  $$ insert into public.encontrados (local_id) values ('aaaaaaaa-0000-0000-0000-000000000001') $$,
  '23505', null, 'TB-16: o mesmo local não entra duas vezes'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';

select is_empty('select 1 from public.encontrados', 'TB-16: C não vê os encontrados de B');
select is_empty(
  $$ delete from public.encontrados returning 1 $$,
  'TB-16: C não desmarca os de B'
);

-- ===========================================================================
-- TB-17: sugestões (B manda; C não vê; o admin decide)
-- ===========================================================================
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.sugestoes (id, tipo, dados)
     values ('dddddddd-0000-0000-0000-000000000001', 'novo',
             '{"nome": "Galpão do porto", "categoria_id": "arma", "x": 0.42, "y": 0.67}') $$,
  'TB-17: B sugere um local novo'
);
select results_eq(
  $$ select autor_id, situacao from public.sugestoes $$,
  $$ values ('22222222-2222-2222-2222-222222222222'::uuid, 'aguardando') $$,
  'TB-17: a sugestão é de B e nasce aguardando'
);
select lives_ok(
  $$ insert into public.sugestoes (id, tipo, local_id, dados)
     values ('dddddddd-0000-0000-0000-000000000002', 'mudanca', 'aaaaaaaa-0000-0000-0000-000000000001',
             '{"nome": "Posto da praia (24 h)", "categoria_id": "veiculo"}') $$,
  'TB-17: B sugere uma mudança num local'
);
select lives_ok(
  $$ insert into public.sugestoes (id, tipo, local_id, texto)
     values ('dddddddd-0000-0000-0000-000000000003', 'problema', 'aaaaaaaa-0000-0000-0000-000000000002',
             'O mirante fica do outro lado do morro.') $$,
  'TB-17: B relata um problema'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, dados, situacao) values ('novo', '{"nome": "Já aprovado"}', 'aprovada') $$,
  '42501', null, 'TB-17: B não manda uma sugestão já aprovada'
);
select throws_ok(
  $$ insert into public.sugestoes (autor_id, tipo, dados)
     values ('33333333-3333-3333-3333-333333333333', 'novo', '{"nome": "Em nome de C"}') $$,
  '42501', null, 'TB-17: B não manda em nome de C'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, dados) values ('mudanca', '{"nome": "Sem local"}') $$,
  '23514', null, 'TB-17: mudança sem local é recusada'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, local_id) values ('problema', 'aaaaaaaa-0000-0000-0000-000000000001') $$,
  '23514', null, 'TB-17: problema sem texto é recusado'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, local_id, texto)
     values ('problema', 'aaaaaaaa-0000-0000-0000-000000000001', repeat('a', 501)) $$,
  '23514', null, 'TB-17: problema com mais de 500 caracteres é recusado'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, dados) values ('novo', '["não é objeto"]') $$,
  '23514', null, 'TB-17: os dados são um objeto'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, local_id, dados)
     values ('novo', 'aaaaaaaa-0000-0000-0000-000000000001', '{"nome": "Novo com local"}') $$,
  '23514', null, 'TB-17: local novo aguardando não aponta para um local'
);
select is_empty(
  $$ update public.sugestoes set situacao = 'aprovada' returning 1 $$,
  'TB-17: B não aprova a própria sugestão'
);
select is_empty(
  $$ delete from public.sugestoes returning 1 $$,
  'TB-17: B não apaga sugestões'
);

-- RN-08: até 20 sugestões aguardando por usuário (B já tem 3)
select lives_ok(
  $$ insert into public.sugestoes (tipo, local_id, texto)
     select 'problema', 'aaaaaaaa-0000-0000-0000-000000000001', 'Problema ' || n
     from generate_series(1, 17) as n $$,
  'TB-17: B chega a 20 sugestões aguardando'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, local_id, texto)
     values ('problema', 'aaaaaaaa-0000-0000-0000-000000000001', 'A 21ª') $$,
  '23514', 'Limite de 20 sugestões aguardando', 'TB-17: a 21ª sugestão aguardando é recusada'
);

-- C não vê as sugestões de B
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is_empty('select 1 from public.sugestoes', 'TB-17: C não vê as sugestões de B');

-- ===========================================================================
-- TB-18: prints das sugestões (tabela e bucket "sugestoes")
-- ===========================================================================
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('sugestoes', '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000001/1.webp') $$,
  'TB-18: B envia um arquivo para a própria sugestão'
);
select lives_ok(
  $$ insert into public.prints_sugeridos (sugestao_id, caminho, largura, altura)
     values ('dddddddd-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000001/1.webp', 1920, 1080) $$,
  'TB-18: e grava a linha do print'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('sugestoes', '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000003/1.webp') $$,
  '42501', null, 'TB-18: problema não leva print'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('sugestoes', '22222222-2222-2222-2222-222222222222/cccccccc-0000-0000-0000-000000000009/1.webp') $$,
  '42501', null, 'TB-18: nem uma sugestão que não existe'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000001/2.webp') $$,
  '42501', null, 'TB-18: o print da sugestão não vai para o bucket do mapa'
);
select throws_ok(
  $$ insert into public.prints_sugeridos (sugestao_id, caminho)
     values ('dddddddd-0000-0000-0000-000000000001',
             '33333333-3333-3333-3333-333333333333/dddddddd-0000-0000-0000-000000000001/2.webp') $$,
  '23514', null, 'TB-18: o caminho fica na pasta do autor'
);
select lives_ok(
  $$ insert into public.prints_sugeridos (sugestao_id, caminho)
     select 'dddddddd-0000-0000-0000-000000000002',
            '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000002/' || n || '.webp'
     from generate_series(1, 10) as n $$,
  'TB-18: até 10 prints numa sugestão'
);
select throws_ok(
  $$ insert into public.prints_sugeridos (sugestao_id, caminho)
     values ('dddddddd-0000-0000-0000-000000000002',
             '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000002/11.webp') $$,
  '23514', 'Limite de 10 prints por sugestão', 'TB-18: o 11º é recusado'
);

-- C não vê nem apaga os arquivos de B; o anônimo também não
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'sugestoes' $$,
  'TB-18: C não vê os arquivos das sugestões de B'
);
select is_empty('select 1 from public.prints_sugeridos', 'TB-18: nem as linhas');
set local storage.allow_delete_query = 'true';
select is_empty(
  $$ delete from storage.objects where bucket_id = 'sugestoes' returning 1 $$,
  'TB-18: C não apaga os arquivos de B'
);
reset storage.allow_delete_query;
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('sugestoes', '33333333-3333-3333-3333-333333333333/dddddddd-0000-0000-0000-000000000001/x.webp') $$,
  '42501', null, 'TB-18: C não envia para a sugestão de B'
);

reset role;
set local role anon;
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '{"role": "anon"}';
select is_empty(
  $$ select 1 from storage.objects where bucket_id = 'sugestoes' $$,
  'TB-18: anônimo não vê os arquivos das sugestões'
);
select throws_ok(
  $$ insert into public.sugestoes (tipo, local_id, texto)
     values ('problema', 'aaaaaaaa-0000-0000-0000-000000000001', 'Anônimo') $$,
  '42501', null, 'TB-17: anônimo não manda sugestão'
);
select throws_ok(
  $$ insert into public.encontrados (local_id) values ('aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', null, 'TB-16: anônimo não marca encontrado'
);
select is(public.eh_admin(), false, 'TB-15: sem login, ninguém é admin');

-- ===========================================================================
-- Como A, o admin: vê tudo, aprova, resolve e recusa
-- ===========================================================================
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(public.eh_admin(), true, 'TB-15: A é admin');
select results_eq('select texto from public.pautas', array['Pauta do posto'], 'TB-15: o admin lê a pauta');
select isnt_empty(
  $$ update public.pautas set texto = 'Pauta nova' returning 1 $$,
  'TB-15: o admin altera a pauta'
);
select is_empty('select 1 from public.encontrados', 'TB-16: nem o admin vê os encontrados de B');
-- (só as de B e de C: os testes ponta a ponta e o `npm run dev` deixam outras no banco local)
select is(
  (select count(*)::int from public.sugestoes
    where autor_id in ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333')),
  20,
  'TB-17: o admin vê todas as sugestões'
);
select is(
  (select count(*)::int from storage.objects
    where bucket_id = 'sugestoes' and (storage.foldername(name))[1] in (
      '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333')),
  1,
  'TB-18: o admin vê os arquivos das sugestões'
);

-- Aprovar o local novo: o app cria o local, marca a sugestão e copia os prints.
select lives_ok(
  $$ insert into public.locais (id, nome, categoria_id, x, y)
     values ('aaaaaaaa-0000-0000-0000-000000000003', 'Galpão do porto', 'arma', 0.42, 0.67) $$,
  'o admin cria o local que veio na sugestão'
);
select isnt_empty(
  $$ update public.sugestoes set situacao = 'aprovada', local_id = 'aaaaaaaa-0000-0000-0000-000000000003'
     where id = 'dddddddd-0000-0000-0000-000000000001' returning 1 $$,
  'TB-17: o admin aprova a sugestão de local novo, com o local criado'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('prints', '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000003/1.webp') $$,
  'TB-18: o print vai para o bucket do mapa, na pasta do local'
);
set local storage.allow_delete_query = 'true';
select isnt_empty(
  $$ delete from storage.objects
     where name = '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000001/1.webp'
     returning 1 $$,
  'TB-18: e o admin apaga o arquivo da sugestão'
);
reset storage.allow_delete_query;
select isnt_empty(
  $$ delete from public.prints_sugeridos where sugestao_id = 'dddddddd-0000-0000-0000-000000000001' returning 1 $$,
  'TB-18: e a linha'
);

select throws_ok(
  $$ update public.sugestoes set situacao = 'resolvida' where id = 'dddddddd-0000-0000-0000-000000000002' $$,
  '23514', null, 'TB-17: mudança é aprovada, não resolvida'
);
select isnt_empty(
  $$ update public.sugestoes set situacao = 'resolvida' where id = 'dddddddd-0000-0000-0000-000000000003' returning 1 $$,
  'TB-17: o admin marca o problema como resolvido'
);
select throws_ok(
  $$ update public.sugestoes set autor_id = '11111111-1111-1111-1111-111111111111'
     where id = 'dddddddd-0000-0000-0000-000000000003' $$,
  '42501', null, 'TB-17: ninguém troca o autor'
);
select isnt_empty(
  $$ delete from public.sugestoes where id = 'dddddddd-0000-0000-0000-000000000002' returning 1 $$,
  'TB-17: o admin recusa (apaga) a mudança'
);
select is_empty(
  $$ select 1 from public.prints_sugeridos where sugestao_id = 'dddddddd-0000-0000-0000-000000000002' $$,
  'TB-18: as linhas dos prints dela saem junto'
);

-- ===========================================================================
-- B vê a situação das próprias sugestões
-- ===========================================================================
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select results_eq(
  $$ select tipo, situacao, local_id from public.sugestoes
     where id in ('dddddddd-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000003')
     order by tipo $$,
  $$ values ('novo', 'aprovada', 'aaaaaaaa-0000-0000-0000-000000000003'::uuid),
            ('problema', 'resolvida', 'aaaaaaaa-0000-0000-0000-000000000002'::uuid) $$,
  'TB-17: B vê a aprovada (com o local criado) e o problema resolvido'
);
select is(
  (select count(*)::int from public.sugestoes where situacao = 'aguardando'),
  17,
  'TB-17: a recusada sumiu; as outras continuam aguardando'
);
select throws_ok(
  $$ insert into public.prints_sugeridos (sugestao_id, caminho)
     values ('dddddddd-0000-0000-0000-000000000001',
             '22222222-2222-2222-2222-222222222222/dddddddd-0000-0000-0000-000000000001/9.webp') $$,
  '42501', null, 'TB-18: depois de aprovada, a sugestão não recebe mais prints'
);

-- ===========================================================================
-- Exclusões em cascata (como postgres)
-- ===========================================================================
reset role;
delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is_empty(
  $$ select 1 from public.pautas where local_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'excluir o local apaga a pauta dele'
);
select is_empty(
  $$ select 1 from public.encontrados where local_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'e os encontrados'
);
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$ select 1 from public.sugestoes where autor_id = '22222222-2222-2222-2222-222222222222' $$,
  'excluir a conta apaga as sugestões dela'
);

select * from finish();
rollback;
