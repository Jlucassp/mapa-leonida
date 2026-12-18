-- Estrutura do banco: tabelas, RLS ligada, privilégios, categorias padrão, restrições e
-- gatilhos (migração inicial, #7). Roda com `npm run test:db`; tudo é desfeito no fim.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- ---------------------------------------------------------------------------
-- Tabelas, RLS e políticas (RNF-06, ADR-0005)
-- ---------------------------------------------------------------------------
select tables_are(
  'public',
  array['admins', 'categorias', 'classes', 'encontrados', 'etapas', 'locais', 'pautas', 'prints',
        'prints_sugeridos', 'sequencias', 'sobreposicoes', 'sugestoes'],
  'public tem só as 12 tabelas do app (classes: 05_classes.sql; sobreposicoes: 04_live.sql; '
  'admins, pautas, encontrados e sugestões: 11_admin_e_sugestoes.sql; sequências e etapas: '
  '16_etapas.sql)'
);
select ok(
  (select bool_and(rowsecurity) from pg_tables where schemaname = 'public'),
  'RLS ligada em todas as tabelas de public'
);
select policies_are('public', 'categorias', array['categorias: leitura para todos']);
select policies_are(
  'public', 'locais',
  array['locais: todos veem', 'locais: admin cria', 'locais: admin altera', 'locais: admin exclui']
);
select policies_are(
  'public', 'prints',
  array['prints: todos veem', 'prints: admin envia', 'prints: admin altera', 'prints: admin apaga']
);

-- ---------------------------------------------------------------------------
-- Privilégios: anônimo só lê (o mapa é aberto, #80); ninguém de fora com TRUNCATE (ele
-- ignora a RLS)
-- ---------------------------------------------------------------------------
select table_privs_are('public', 'categorias', 'anon', array['SELECT'], 'anônimo só lê categorias');
select table_privs_are('public', 'locais', 'anon', array['SELECT'], 'anônimo só lê locais');
select table_privs_are('public', 'prints', 'anon', array['SELECT'], 'anônimo só lê prints');
select ok(
  not has_table_privilege('authenticated', 'public.categorias', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.locais', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.prints', 'TRUNCATE'),
  'logado não pode TRUNCATE em nenhuma tabela'
);

-- ---------------------------------------------------------------------------
-- Categorias padrão (RN-06)
-- ---------------------------------------------------------------------------
select results_eq(
  'select id from public.categorias order by ordem',
  array['pessoal', 'missao', 'roubo', 'atividade', 'exploracao', 'colecionavel', 'arma',
        'veiculo', 'servico', 'comida', 'outro'],
  'as 11 categorias padrão, na ordem (#70, #75, #79, #93)'
);

-- ---------------------------------------------------------------------------
-- Restrições de locais (como postgres, dono das tabelas: a RLS não interfere aqui)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@teste.local');

select lives_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', 'Galpão do porto') $$,
  'local só com dono e nome é válido; tipo "outro" e sem posição (RN-02)'
);
select is(
  (select categoria_id || '/' || status from public.locais
    where owner_id = '11111111-1111-1111-1111-111111111111' and nome = 'Galpão do porto'),
  'outro/confirmado',
  'padrões: tipo "outro" e situação "confirmado"'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', '   ') $$,
  '23514', null, 'nome vazio é recusado (RN-03)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome) values ('11111111-1111-1111-1111-111111111111', repeat('a', 121)) $$,
  '23514', null, 'nome com mais de 120 caracteres é recusado (RN-03)'
);
select lives_ok(
  $$ insert into public.locais (owner_id, nome, itens)
     values ('11111111-1111-1111-1111-111111111111', 'Cheio', array_fill('Item'::text, array[50])) $$,
  '50 itens são aceitos (RN-03)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, itens)
     values ('11111111-1111-1111-1111-111111111111', 'Demais', array_fill('Item'::text, array[51])) $$,
  '23514', null, 'mais de 50 itens é recusado (RN-03)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, itens)
     values ('11111111-1111-1111-1111-111111111111', 'Item longo', array[repeat('x', 121)]) $$,
  '23514', null, 'item com mais de 120 caracteres é recusado (RN-03)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, itens)
     values ('11111111-1111-1111-1111-111111111111', 'Item vazio', array['  ']) $$,
  '23514', null, 'item vazio é recusado'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, x) values ('11111111-1111-1111-1111-111111111111', 'Só x', 0.5) $$,
  '23514', null, 'x sem y é recusado (RN-02)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, x, y) values ('11111111-1111-1111-1111-111111111111', 'Fora', 1.5, 0.5) $$,
  '23514', null, 'coordenada fora de 0 a 1 é recusada (RN-01)'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, status) values ('11111111-1111-1111-1111-111111111111', 'Hífen', 'a-confirmar') $$,
  '23514', null, 'situação só aceita "confirmado" ou "a_confirmar"'
);
select throws_ok(
  $$ insert into public.locais (owner_id, nome, categoria_id) values ('11111111-1111-1111-1111-111111111111', 'Sem tipo', 'nave') $$,
  '23503', null, 'tipo que não existe é recusado'
);

-- ---------------------------------------------------------------------------
-- Gatilho: atualizado_em acompanha as alterações
-- ---------------------------------------------------------------------------
insert into public.locais (id, owner_id, nome, atualizado_em)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Antigo', '2000-01-01');
update public.locais set nome = 'Renovado' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select ok(
  (select atualizado_em > '2000-01-01' from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'alterar um local atualiza atualizado_em'
);

-- ---------------------------------------------------------------------------
-- Caminho do print: {owner_id}/{local_id}/{arquivo}
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.prints (local_id, owner_id, caminho, largura, altura)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp', 1920, 1080) $$,
  'print na pasta do dono e do local é aceito'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000001/2.webp') $$,
  '23514', null, 'print com caminho na pasta de outro usuário é recusado'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             'prints/11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/3.webp') $$,
  '23514', null, 'o caminho não leva o nome do bucket'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/') $$,
  '23514', null, 'caminho sem nome de arquivo é recusado'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/1.webp') $$,
  '23505', null, 'o mesmo caminho não entra duas vezes'
);
select throws_ok(
  $$ insert into public.prints (local_id, owner_id, caminho, largura)
     values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
             '11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001/4.webp', 0) $$,
  '23514', null, 'largura zero é recusada'
);

-- ---------------------------------------------------------------------------
-- Exclusões em cascata
-- ---------------------------------------------------------------------------
delete from public.locais where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select is_empty(
  $$ select 1 from public.prints where local_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'excluir o local exclui as linhas dos prints dele (RN-05; os arquivos saem pelo app)'
);
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is_empty(
  $$ select 1 from public.locais where owner_id = '11111111-1111-1111-1111-111111111111' $$,
  'excluir a conta exclui os locais dela'
);

select * from finish();
rollback;
