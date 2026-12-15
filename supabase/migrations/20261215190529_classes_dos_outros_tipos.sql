-- Tipos e classes do jogo (issue #70): Animais vira tipo; "Colecionáveis" passa a se chamar
-- "Coleções"; "Missões e atividades" se divide em Atividades (que fica com os locais, a cor e
-- o ícone de antes) e Missões. Armas, Animais, Coleções e Atividades ganham as classes do
-- jogo, como os veículos (#68). Explicação em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('animal',    'Animais',    '#9c6b30', 'paw',  3),
  ('atividade', 'Atividades', '#8e5bd6', 'flag', 5);

update public.categorias set nome = 'Coleções' where id = 'colecionavel';
update public.categorias
set nome = 'Missões', cor = '#4c51bf', icone = 'target'
where id = 'missao';

update public.categorias as c
set ordem = v.ordem
from (values
  ('arma', 1), ('veiculo', 2), ('animal', 3), ('colecionavel', 4), ('atividade', 5),
  ('missao', 6), ('dinheiro', 7), ('servico', 8), ('segredo', 9), ('outro', 10)
) as v (id, ordem)
where c.id = v.id;

-- Os locais de "Missões e atividades" vão para Atividades, com a mesma cor e o mesmo ícone
-- de antes; os de missão o dono move à mão. Sem o gatilho, `atualizado_em` fica como estava:
-- o local não mudou, só o nome do tipo.
alter table public.locais disable trigger locais_atualizado_em;
update public.locais set categoria_id = 'atividade' where categoria_id = 'missao';
alter table public.locais enable trigger locais_atualizado_em;

-- ---------------------------------------------------------------------------
-- Classes (a ordem recomeça em cada tipo; o grupo vira um <optgroup> no formulário)
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, grupo, nome, ordem) values
  -- Armas
  ('armas',                 'arma', null, 'Armas',          1),
  ('corpo-a-corpo',         'arma', null, 'Corpo a corpo',  2),
  ('explosivo',             'arma', null, 'Explosivos',     3),
  ('variante',              'arma', null, 'Variantes',      4),

  -- Animais
  ('caca',                  'animal', null, 'Caça',               1),
  ('pesca',                 'animal', null, 'Pesca',              2),
  ('mamifero',              'animal', null, 'Mamíferos',          3),
  ('cao-e-gato',            'animal', null, 'Cães e gatos',       4),
  ('reptil-e-anfibio',      'animal', null, 'Répteis e anfíbios', 5),
  ('ave',                   'animal', null, 'Aves',               6),
  ('animal-aquatico',       'animal', null, 'Animais aquáticos',  7),
  ('animal-outro',          'animal', null, 'Outros',             8),

  -- Coleções
  ('nuestra-senora-del-ocio',          'colecionavel', 'Tesouros do Kenton',   'Nuestra Señora del Ocio',          1),
  ('nuestra-senora-de-la-etica-laxa',  'colecionavel', 'Tesouros do Kenton',   'Nuestra Señora de la Ética Laxa',  2),
  ('nuestra-senora-de-la-noche',       'colecionavel', 'Tesouros do Kenton',   'Nuestra Señora de la Noche',       3),
  ('urca-de-cinco-torres',             'colecionavel', 'Tesouros do Kenton',   'Urca de Cinco Torres',             4),
  ('nuestra-senora-lujuriosa',         'colecionavel', 'Tesouros do Kenton',   'Nuestra Señora Lujuriosa',         5),
  ('urca-de-santa-sierra',             'colecionavel', 'Tesouros do Kenton',   'Urca de Santa Sierra',             6),
  ('estreito-de-belpoint',             'colecionavel', 'Tesouros do Kenton',   'Estreito de Belpoint',             7),
  ('mergulho-de-bobcat',               'colecionavel', 'Tesouros do Kenton',   'Local de Mergulho de Bobcat',      8),
  ('cartas-vc-narcos',                 'colecionavel', 'Cartas Colecionáveis', 'Vice City Narcos',                 9),
  ('cartas-vc-manatees',               'colecionavel', 'Cartas Colecionáveis', 'Vice City Manatees',              10),
  ('cartas-vc-club-de-futbol',         'colecionavel', 'Cartas Colecionáveis', 'Vice City Club de Fútbol',        11),
  ('cartas-lc-penetrators',            'colecionavel', 'Cartas Colecionáveis', 'Liberty City Penetrators',        12),
  ('cartas-lc-wrath',                  'colecionavel', 'Cartas Colecionáveis', 'Liberty City Wrath',              13),
  ('cartas-ls-corkers',                'colecionavel', 'Cartas Colecionáveis', 'Los Santos Corkers',              14),
  ('cartas-ls-panic',                  'colecionavel', 'Cartas Colecionáveis', 'Los Santos Panic',                15),
  ('cartas-ls-pounders',               'colecionavel', 'Cartas Colecionáveis', 'Los Santos Pounders',             16),
  ('cartas-luta-de-quintal',           'colecionavel', 'Cartas Colecionáveis', 'Luta de Quintal',                 17),
  ('cartas-americas-next-top-hooker',  'colecionavel', 'Cartas Colecionáveis', 'America''s Next Top Hooker',      18),
  ('cartas-artistas-do-delights',      'colecionavel', 'Cartas Colecionáveis', 'Artistas do Delights',            19),
  ('cartas-dancarinas-jack-of-hearts', 'colecionavel', 'Cartas Colecionáveis', 'Dançarinas do Jack of Hearts',    20),
  ('cartas-dancarinas-nine1nine',      'colecionavel', 'Cartas Colecionáveis', 'Dançarinas da NINE1NINE',         21),
  ('cartas-lendas-do-ratface',         'colecionavel', 'Cartas Colecionáveis', 'Lendas do Ratface',               22),
  ('cartas-direitasa',                 'colecionavel', 'Cartas Colecionáveis', 'Direitasa: Herói Americano',      23),
  ('cartas-ed-comics',                 'colecionavel', 'Cartas Colecionáveis', 'Universo da ED Comics',           24),
  ('waink-ponto-de-interesse',         'colecionavel', 'Locais de Waink',      'Pontos de Interesse',             25),
  ('waink-curiosidade',                'colecionavel', 'Locais de Waink',      'Curiosidades',                    26),
  ('waink-escultura',                  'colecionavel', 'Locais de Waink',      'Esculturas',                      27),
  ('ahol-pneus',                       'colecionavel', 'Arte de Rua do Ahol',  'Geografias do Lixo - Pneus',      28),
  ('ahol-aros',                        'colecionavel', 'Arte de Rua do Ahol',  'Geografias do Lixo - Aros',       29),
  ('ahol-baldes',                      'colecionavel', 'Arte de Rua do Ahol',  'Geografias do Lixo - Baldes',     30),
  ('ahol-cadeiras',                    'colecionavel', 'Arte de Rua do Ahol',  'Geografias do Lixo - Cadeiras',   31),
  ('murais-1010',                      'colecionavel', null,                   'Murais 1010',                     32),
  ('descoberta-subaquatica',           'colecionavel', 'Exploração',           'Descobertas Subaquáticas',        33),
  ('revista-livro-gibi',               'colecionavel', 'Exploração',           'Revistas, livros e gibis',        34),
  ('meditacao',                        'colecionavel', 'Exploração',           'Meditações',                      35),
  ('flamingo-de-cocaina',              'colecionavel', 'Exploração',           'Flamingos de cocaína',            36),
  ('playlist-notavel',                 'colecionavel', 'Exploração',           'Playlists notáveis',              37),
  ('estilo-de-revista-jason',          'colecionavel', 'Exploração',           'Estilos de revista do Jason',     38),
  ('estilo-de-revista-lucia',          'colecionavel', 'Exploração',           'Estilos de revista da Lucia',     39),
  ('tatuagem-de-revista',              'colecionavel', 'Exploração',           'Tatuagens de revista',            40),
  ('relogio-de-luxo',                  'colecionavel', 'Exploração',           'Relógios de luxo',                41),
  ('carros-do-wyman',                  'colecionavel', 'Exploração',           'Carros do Wyman',                 42),

  -- Atividades
  ('esporte-pesca',                    'atividade', 'Esportes',            'Pesca',                                              1),
  ('esporte-caca',                     'atividade', 'Esportes',            'Caça',                                               2),
  ('minigolfe-king-gator',             'atividade', 'Esportes',            'Minigolfe King Gator',                               3),
  ('minigolfe-frontier',               'atividade', 'Esportes',            'Minigolfe Frontier',                                 4),
  ('golfe-minigolfe-dino',             'atividade', 'Esportes',            'Desafio de golfe - Minigolfe Dino',                  5),
  ('golfe-leaf-links',                 'atividade', 'Esportes',            'Desafio de golfe - Leaf Links',                      6),
  ('golfe-monte-hailes',               'atividade', 'Esportes',            'Desafio de golfe - Monte Hailes',                    7),
  ('basquete',                         'atividade', 'Esportes',            'Basquete',                                           8),
  ('sinuca',                           'atividade', 'Esportes',            'Sinuca',                                             9),
  ('corrida-vc-corre-solto',           'atividade', 'Corridas',            'VC Corre Solto',                                    10),
  ('corrida-biscoiteiros-animais',     'atividade', 'Corridas',            'Biscoiteiros Animais',                              11),
  ('corrida-pista-de-gellhorn',        'atividade', 'Corridas',            'Pista Internacional de Gellhorn',                   12),
  ('corrida-circuito-boone',           'atividade', 'Corridas',            'Circuito Boone',                                    13),
  ('corrida-clube-de-lama',            'atividade', 'Corridas',            'Clube de Lama Caipiração',                          14),
  ('desafio-circuito-boone',           'atividade', 'Desafios de corrida', 'Desafio do Circuito Boone',                         15),
  ('desafio-pista-de-gellhorn',        'atividade', 'Desafios de corrida', 'Desafio da Pista de Gellhorn',                      16),
  ('desafio-ciclismo-kalaga',          'atividade', 'Desafios de corrida', 'Desafio de Ciclismo no Kalaga',                     17),
  ('desafio-lama-tempo-aereo',         'atividade', 'Desafios de corrida', 'Percurso de manobras de Tempo Aéreo do Clube de Lama', 18),
  ('desafio-lama-arrancada',           'atividade', 'Desafios de corrida', 'Desafio de Arrancada do Clube de Lama',             19),
  ('desafio-lama-subida',              'atividade', 'Desafios de corrida', 'Desafio de Subida de Colina do Clube de Lama',      20),
  ('desafio-lama-pista-de-terra',      'atividade', 'Desafios de corrida', 'Desafio de Pista de Terra do Clube de Lama',        21),
  ('desafio-lama-oval',                'atividade', 'Desafios de corrida', 'Desafio Oval do Clube de Lama',                     22),
  ('desafio-lama-pantano',             'atividade', 'Desafios de corrida', 'Desafio de Corrida no Pântano do Clube de Lama',    23),
  ('desafio-motocross-areias-poentes', 'atividade', 'Desafios de corrida', 'Percurso de Manobras de Motocross de Areias Poentes', 24),
  ('estande-rodgers',                  'atividade', 'Estandes de Tiro',    'Rancho e Estande de Tiro Rodgers',                  25),
  ('estande-griffin',                  'atividade', 'Estandes de Tiro',    'Estande de Tiro Griffin',                           26),
  ('jogo-bang-for-your-buck',          'atividade', 'Jogos',               'Bang For Your Buck',                                27),
  ('jogo-street-trash-3',              'atividade', 'Jogos',               'Street Trash 3: Dezombifier',                       28),
  ('jogo-tenebrae-lux',                'atividade', 'Jogos',               'Tenebrae Lux',                                      29),
  ('jogo-time-jackers',                'atividade', 'Jogos',               'Time Jackers: Rewind',                              30),
  ('salto-acrobatico',                 'atividade', 'Acrobacias',          'Saltos Acrobáticos',                                31),
  ('ponte-aerea',                      'atividade', 'Acrobacias',          'Ponte Aérea',                                       32),
  ('voo-de-faca',                      'atividade', 'Acrobacias',          'Voos de Faca',                                      33),
  ('base-jump',                        'atividade', 'Acrobacias',          'Base Jumps',                                        34),
  ('drones-da-top-fun',                'atividade', null,                  'Drones da Top Fun',                                 35);
