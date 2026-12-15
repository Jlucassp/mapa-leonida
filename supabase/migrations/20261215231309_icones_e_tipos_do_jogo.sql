-- Ícones do jogo e tipos novos (issue #75): os pinos passam a usar os desenhos escolhidos
-- (src/features/locais/pino.ts), e os tipos seguem o mapa do jogo. "Veículos" vira "Veículos
-- de destaque"; os carros do Wyman ganham tipo próprio; entra "Eventos aleatórios";
-- "Dinheiro" vira "Cofres". Explicação em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Tipos: nomes, ícones e os dois novos
-- ---------------------------------------------------------------------------

update public.categorias set icone = 'pistola' where id = 'arma';
update public.categorias set nome = 'Veículos de destaque', icone = 'carro' where id = 'veiculo';
-- O id fica `dinheiro`: os locais, os backups e os filtros salvos continuam valendo.
update public.categorias set nome = 'Cofres', icone = 'cofre' where id = 'dinheiro';

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('wyman',  'Ache carros para o Wyman', '#d3acff', 'carro-lilas', 3),
  ('evento', 'Eventos aleatórios',       '#ff6eb4', 'exclamacao',  8);

update public.categorias as c
set ordem = v.ordem
from (values
  ('arma', 1), ('veiculo', 2), ('wyman', 3), ('animal', 4), ('colecionavel', 5),
  ('atividade', 6), ('missao', 7), ('evento', 8), ('dinheiro', 9), ('servico', 10),
  ('segredo', 11), ('outro', 12)
) as v (id, ordem)
where c.id = v.id;

-- ---------------------------------------------------------------------------
-- Ache carros para o Wyman: os 5 carros viram as classes do tipo novo
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, grupo, nome, ordem) values
  ('transgressor',     'wyman', null, 'Transgressor (1967)', 1),
  ('riata',            'wyman', null, 'Riata (1970)',        2),
  ('mamba-gt',         'wyman', null, 'Mamba GT (1964)',     3),
  ('reynolds-kit-car', 'wyman', null, 'Reynolds Kit Car',    4),
  ('deviant',          'wyman', null, 'Deviant (1972)',      5);

-- Os locais da classe "Carros do Wyman" (Coleções › Exploração) vão para o tipo novo. O carro
-- estava no nome do local: quando o nome cita um dos 5, ele vira a classe; senão, fica sem
-- classe. Sem o gatilho, `atualizado_em` fica como estava (o local não mudou, só o tipo).
alter table public.locais disable trigger locais_atualizado_em;
update public.locais
set categoria_id = 'wyman',
    classe_id = case
      when nome ilike '%transgressor%' then 'transgressor'
      when nome ilike '%riata%' then 'riata'
      when nome ilike '%mamba%' then 'mamba-gt'
      when nome ilike '%reynolds%' or nome ilike '%kit car%' then 'reynolds-kit-car'
      when nome ilike '%deviant%' then 'deviant'
    end
where classe_id = 'carros-do-wyman';
alter table public.locais enable trigger locais_atualizado_em;

delete from public.classes where id = 'carros-do-wyman';

-- ---------------------------------------------------------------------------
-- Meditações (Coleções › Exploração): ícone próprio, como as Cartas Colecionáveis (#72)
-- ---------------------------------------------------------------------------

update public.classes set icone = 'meditacao' where id = 'meditacao';
