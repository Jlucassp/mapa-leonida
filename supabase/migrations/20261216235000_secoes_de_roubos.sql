-- Seções da barra lateral (issue #81): dentro de uma categoria, as classes podem vir em seções
-- com título, como no mapa do jogo ("ALVOS", "LOCAIS DE ENTREGA"). O título é `classes.grupo`
-- (nulo: a classe fica fora de seção, no alto). Por enquanto só Roubos tem seções; as outras
-- categorias continuam sem. Explicação em docs/04-modelo-de-dados.md.

-- Roubos: Cofres e Laboratórios no alto, sem seção; depois os Alvos e, no fim, os Locais de
-- entrega. A ordem muda para as seções ficarem juntas; os locais não mudam.
update public.classes as c
set grupo = v.grupo, ordem = v.ordem
from (values
  ('cofre',                    null::text,          1),
  ('laboratorio-de-bala-gato', null,                2),
  ('operacao-ilegal',          'Alvos',             3),
  ('assalto-a-banco',          'Alvos',             4),
  ('assalto-a-banco-grande',   'Alvos',             5),
  ('agencia-de-emprestimo',    'Alvos',             6),
  ('roubo-rapido',             'Alvos',             7),
  ('caixa-eletronico',         'Alvos',             8),
  ('assalto',                  'Alvos',             9),
  ('receptador',               'Locais de entrega', 10)
) as v (id, grupo, ordem)
where c.id = v.id;

-- Os receptadores de veículos do jogo, como subclasses de Receptadores (combinado na #79).
insert into public.classes (id, categoria_id, pai_id, nome, ordem) values
  ('receptador-randy', 'roubo', 'receptador', 'Randy',           1),
  ('receptador-moses', 'roubo', 'receptador', 'Moses',           2),
  ('pay-n-spray',      'roubo', 'receptador', 'Pay ''n'' Sprays', 3);
