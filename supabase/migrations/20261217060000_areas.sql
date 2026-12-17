-- Áreas no mapa (issue #83, US-25): um local pode ter uma área em volta do pino, como no mapa do
-- jogo. Um círculo em volta do pino (os Locais de Pesca) ou uma região desenhada ponto a ponto
-- (os Locais de Caça, os animais notáveis e raros). Tudo normalizado de 0 a 1, como x e y
-- (ADR-0004). Explicação em docs/04-modelo-de-dados.md.
--
--   círculo: {"tipo": "circulo", "raio": 0.0136}
--            o centro é o pino; o raio é uma fração da largura do mundo (18432 px, cerca de
--            1 px por metro): 0.0136 dá uns 250 m.
--   região:  {"tipo": "regiao", "pontos": [[0.41, 0.52], [0.43, 0.55], [0.40, 0.57]]}
--            de 3 a 100 pontos [x, y], na ordem em que foram tocados.

-- O formato da área. `case` em vez de `and`: o Postgres não promete a ordem do `and`, e o
-- `::double precision` de um texto qualquer daria erro em vez de "não vale". O `coalesce` no
-- fim: um `check` que dá nulo deixa passar.
create function public.area_valida(area jsonb) returns boolean
  language sql
  immutable
  set search_path = ''
as $$
  select coalesce(case
    when jsonb_typeof(area) is distinct from 'object' then false
    when area ->> 'tipo' = 'circulo' then
      case
        when (select array_agg(chave order by chave) from jsonb_object_keys(area) as chave)
             <> array['raio', 'tipo'] then false
        when jsonb_typeof(area -> 'raio') <> 'number' then false
        else (area ->> 'raio')::double precision > 0
             and (area ->> 'raio')::double precision <= 0.2
      end
    when area ->> 'tipo' = 'regiao' then
      case
        when (select array_agg(chave order by chave) from jsonb_object_keys(area) as chave)
             <> array['pontos', 'tipo'] then false
        when jsonb_typeof(area -> 'pontos') <> 'array' then false
        when jsonb_array_length(area -> 'pontos') not between 3 and 100 then false
        else coalesce((
          select bool_and(
            case
              when jsonb_typeof(ponto) <> 'array' or jsonb_array_length(ponto) <> 2 then false
              when jsonb_typeof(ponto -> 0) <> 'number' or jsonb_typeof(ponto -> 1) <> 'number'
                then false
              else (ponto ->> 0)::double precision between 0 and 1
                   and (ponto ->> 1)::double precision between 0 and 1
            end)
          from jsonb_array_elements(area -> 'pontos') as ponto
        ), false)
      end
    else false
  end, false)
$$;

-- A área fica em volta do pino: sem posição, sem área. Tirar a posição de um local com área é
-- recusado (o app não tem como, mas o banco confere).
alter table public.locais
  add column area jsonb check (area is null or public.area_valida(area)),
  add constraint locais_area_com_posicao check (area is null or x is not null);

-- Só o admin altera locais (política "locais: admin altera", ADR-0009); a coluna nova entra na
-- lista das que o app pode mudar. Ler é para todos, como o resto do local.
grant update (area) on public.locais to authenticated;
