-- Ícones de mais classes e três classes novas (issue #77): os desenhos escolhidos, passados para
-- SVG sem mudanças (src/features/locais/desenhos.ts), como os da #75. Explicação em
-- docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Classes novas, em Coleções › Exploração, no fim do grupo (a ordem 42 era a dos Carros do
-- Wyman, que viraram tipo na #75)
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, grupo, nome, ordem, icone) values
  ('laboratorio-de-bala-gato', 'colecionavel', 'Exploração', 'Laboratórios de bala-gato', 42, 'laboratorio'),
  ('caixa-de-saque-amarela',   'colecionavel', 'Exploração', 'Caixas de saque amarelas',  43, 'saque'),
  ('conteiner-da-scoop',       'colecionavel', 'Exploração', 'Contêineres da Scoop',      44, 'scoop');

-- ---------------------------------------------------------------------------
-- Ícones das classes que já existiam
-- ---------------------------------------------------------------------------

update public.classes as c
set icone = v.icone
from (values
  ('revista-livro-gibi',      'livro'),
  ('ahol-pneus',              'ahol'),
  ('ahol-aros',               'ahol'),
  ('ahol-baldes',             'ahol'),
  ('ahol-cadeiras',           'ahol'),
  ('salto-acrobatico',        'salto'),
  ('playlist-notavel',        'musica'),
  ('estilo-de-revista-jason', 'cabide'),
  ('estilo-de-revista-lucia', 'cabide'),
  ('tatuagem-de-revista',     'cabide')
) as v (id, icone)
where c.id = v.id;
