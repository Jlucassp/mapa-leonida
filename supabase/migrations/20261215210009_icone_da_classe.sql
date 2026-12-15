-- Ícone por classe (issue #72): uma classe pode ter o próprio ícone no pino; sem ele, o pino
-- usa o do tipo. As Cartas Colecionáveis são as primeiras, com duas cartas ("cards").
-- Explicação em docs/04-modelo-de-dados.md.

-- Nome de um desenho de src/features/locais/pino.ts, como `categorias.icone`. Nulo: o do tipo.
alter table public.classes add column icone text;

update public.classes
set icone = 'cards'
where categoria_id = 'colecionavel' and grupo = 'Cartas Colecionáveis';

-- ---------------------------------------------------------------------------
-- Sobreposição do OBS: o pino do mapinha igual ao do app
-- ---------------------------------------------------------------------------
-- Igual à de 20261212223000_live_obs.sql, menos o `icone` do tipo, que passa a ser o do pino:
-- o da classe do local, se ela tiver um, ou o do tipo. Os mesmos campos de antes; nada de
-- pauta, "como chegar", prints, situação ou "já peguei". O `create or replace` mantém os
-- privilégios (anon e authenticated chamam; PUBLIC não).

create or replace function public.local_na_live(chave uuid) returns jsonb
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select jsonb_build_object(
    'local',
    case when l.id is null then null else jsonb_build_object(
      'nome', l.nome,
      'regiao', l.regiao,
      'itens', to_jsonb(l.itens),
      'x', l.x,
      'y', l.y,
      'tipo', jsonb_build_object('nome', c.nome, 'cor', c.cor, 'icone', coalesce(k.icone, c.icone))
    ) end
  )
  from public.sobreposicoes s
  left join public.locais l on l.id = s.local_id and l.owner_id = s.owner_id
  left join public.categorias c on c.id = l.categoria_id
  left join public.classes k on k.id = l.classe_id
  where s.chave = local_na_live.chave
$$;
