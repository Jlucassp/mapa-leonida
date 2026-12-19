-- Características dos locais e as classes de Estilo, Comidas e Bebidas e Lojas de armas
-- (issue #97). Explicação em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Estilo (era Lojas) e Comidas e Bebidas (era Comida): os ids, as cores e os ícones ficam. O
-- pino de um local sem classe continua com a sacola (shopping-bag); a coluna da barra lateral
-- continua com a camisa (iconesDaBarra.ts). Os locais que já existem ficam onde estão.
-- ---------------------------------------------------------------------------

update public.categorias set nome = 'Estilo' where id = 'servico';
update public.categorias set nome = 'Comidas e Bebidas' where id = 'comida';

-- As classes, cada uma com o desenho do João (src/features/locais/desenhos.ts).
insert into public.classes (id, categoria_id, nome, ordem, icone) values
  ('casual-e-urbano',             'servico', 'Casual e urbano',             1, 'camiseta'),
  ('lembrancinhas-e-moda-praia',  'servico', 'Lembrancinhas e moda praia',  2, 'camisa-havaiana'),
  ('brechos',                     'servico', 'Brechós',                     3, 'camiseta-rasgada'),
  ('calcados',                    'servico', 'Calçados',                    4, 'tenis'),
  ('cabelo-e-estetica',           'servico', 'Cabelo e estética',           5, 'tesoura'),
  ('tatuagens',                   'servico', 'Tatuagens',                   6, 'tatuagem'),
  ('lojas-de-conveniencia',       'comida',  'Lojas de conveniência',       1, 'cesta'),
  ('fast-food',                   'comida',  'Fast-food',                   2, 'hamburguer'),
  ('cafes-e-comida-para-viagem',  'comida',  'Cafés e comida para viagem',  3, 'garfo-e-faca'),
  ('lojas-de-bebidas',            'comida',  'Lojas de bebidas',            4, 'garrafa'),
  ('bares',                       'comida',  'Bares',                       5, 'taca'),
  ('comida-de-rua',               'comida',  'Comida de rua',               6, 'food-truck');

-- ---------------------------------------------------------------------------
-- Armas › Lojas de armas, depois de Variantes. Os tipos de loja que já se sabem viram
-- subclasses, cada uma com a letra no canto de cima do ícone (R, P). A loja de tipo ainda não
-- descoberto fica na mãe, sem letra.
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, pai_id, nome, ordem, icone) values
  ('lojas-de-armas',          'arma', null,             'Lojas de armas', 5, 'loja-de-armas'),
  ('loja-de-armas-regular',   'arma', 'lojas-de-armas', 'Regular',        1, 'loja-de-armas-r'),
  ('loja-de-armas-premium',   'arma', 'lojas-de-armas', 'Premium',        2, 'loja-de-armas-p');

-- ---------------------------------------------------------------------------
-- Ícones que faltavam em Atividades. As subclasses dos Campos de Golfe (os minigolfes e os
-- desafios de golfe) não têm ícone próprio: herdam o da mãe.
-- ---------------------------------------------------------------------------

update public.classes set icone = v.icone
from (values
  ('esporte-pesca',   'peixe'),
  ('campos-de-golfe', 'golfe'),
  ('academia',        'halter')
) as v (id, icone)
where public.classes.id = v.id;

-- ---------------------------------------------------------------------------
-- Características: linhas "título ….. valor", como no cartão do jogo ("ESTILO ….. Lembrancinhas",
-- "DESTAQUES ….. [ícone]"). Cada uma tem um título livre e um texto ou etiquetas (nome e,
-- se quiser, um ícone do app):
--
--   [{"titulo": "Estilo", "tipo": "texto", "texto": "Lembrancinhas"},
--    {"titulo": "Destaques", "tipo": "etiquetas",
--     "etiquetas": [{"nome": "Camisas", "icone": "cabide"}, {"nome": "Bonés", "icone": null}]}]
--
-- Até 10 linhas; título até 40 caracteres; texto até 120; de 1 a 10 etiquetas, nome até 40;
-- o ícone é o nome de um desenho (letras minúsculas, números e hífen) ou nulo.
-- ---------------------------------------------------------------------------

-- O formato. `case` em vez de `and`: o Postgres não promete a ordem do `and`, e o `jsonb_typeof`
-- vem antes de ler o valor como texto. O `coalesce` no fim: um `check` que dá nulo deixa passar.
create function public.caracteristicas_validas(caracteristicas jsonb) returns boolean
  language sql
  immutable
  set search_path = ''
as $$
  select coalesce(case
    when jsonb_typeof(caracteristicas) is distinct from 'array' then false
    when jsonb_array_length(caracteristicas) > 10 then false
    else coalesce((
      select bool_and(
        case
          when jsonb_typeof(linha) <> 'object' then false
          when jsonb_typeof(linha -> 'titulo') is distinct from 'string' then false
          when char_length(linha ->> 'titulo') > 40
               or char_length(btrim(linha ->> 'titulo')) = 0 then false
          when linha ->> 'tipo' = 'texto' then
            case
              when (select array_agg(chave order by chave) from jsonb_object_keys(linha) as chave)
                   <> array['texto', 'tipo', 'titulo'] then false
              when jsonb_typeof(linha -> 'texto') <> 'string' then false
              else char_length(linha ->> 'texto') <= 120
                   and char_length(btrim(linha ->> 'texto')) > 0
            end
          when linha ->> 'tipo' = 'etiquetas' then
            case
              when (select array_agg(chave order by chave) from jsonb_object_keys(linha) as chave)
                   <> array['etiquetas', 'tipo', 'titulo'] then false
              when jsonb_typeof(linha -> 'etiquetas') <> 'array' then false
              when jsonb_array_length(linha -> 'etiquetas') not between 1 and 10 then false
              else coalesce((
                select bool_and(
                  case
                    when jsonb_typeof(etiqueta) <> 'object' then false
                    when (select array_agg(chave order by chave)
                          from jsonb_object_keys(etiqueta) as chave)
                         <> array['icone', 'nome'] then false
                    when jsonb_typeof(etiqueta -> 'nome') <> 'string' then false
                    when char_length(etiqueta ->> 'nome') > 40
                         or char_length(btrim(etiqueta ->> 'nome')) = 0 then false
                    when jsonb_typeof(etiqueta -> 'icone') = 'null' then true
                    when jsonb_typeof(etiqueta -> 'icone') <> 'string' then false
                    else (etiqueta ->> 'icone') ~ '^[a-z0-9-]{1,40}$'
                  end)
                from jsonb_array_elements(linha -> 'etiquetas') as etiqueta
              ), false)
            end
          else false
        end)
      from jsonb_array_elements(caracteristicas) as linha
    ), true)
  end, false)
$$;

-- Sem características: a lista vazia (os locais que já existem ficam assim).
alter table public.locais
  add column caracteristicas jsonb not null default '[]'::jsonb
    check (public.caracteristicas_validas(caracteristicas));

-- Só o admin altera locais (política "locais: admin altera", ADR-0009); a coluna nova entra na
-- lista das que o app pode mudar. Ler é para todos, como o resto do local.
grant update (caracteristicas) on public.locais to authenticated;
