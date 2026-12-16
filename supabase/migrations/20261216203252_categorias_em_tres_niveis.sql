-- Categorias em 3 níveis (issue #79): Categoria › Classe › Subclasse, como o mapa do jogo. Os
-- "grupos" viram classes-mães; entram as categorias Roubos, Exploração e Comida; saem
-- Ache carros para o Wyman, Eventos aleatórios, Cofres, Segredos e Animais, com os locais
-- levados para o lugar novo. Explicação em docs/04-modelo-de-dados.md.

-- Os locais mudam de categoria ou de classe, mas não foram editados: sem o gatilho, a data de
-- atualização fica como estava (como nas migrações do #70 e da #75).
alter table public.locais disable trigger locais_atualizado_em;

-- ---------------------------------------------------------------------------
-- Estrutura: a classe-mãe, e a classe leva os locais quando muda de categoria
-- ---------------------------------------------------------------------------

-- A classe-mãe é da mesma categoria (chave estrangeira composta, como a do local). Nula: a
-- classe está no primeiro nível. Mover a mãe de categoria leva as filhas junto.
alter table public.classes add column pai_id text;

alter table public.classes
  add constraint classes_pai_da_mesma_categoria
  foreign key (categoria_id, pai_id) references public.classes (categoria_id, id)
  on update cascade;

create index classes_pai_idx on public.classes (categoria_id, pai_id);

-- No máximo dois níveis: a mãe não tem mãe, e uma classe com filhas não vira filha.
create function public.classes_dois_niveis() returns trigger
  language plpgsql
  set search_path = ''
as $$
begin
  if new.pai_id is not null and (
    exists (select 1 from public.classes where id = new.pai_id and pai_id is not null)
    or exists (select 1 from public.classes where pai_id = new.id)
  ) then
    raise exception 'classes: no máximo dois níveis (classe › subclasse)';
  end if;
  return new;
end
$$;

revoke execute on function public.classes_dois_niveis() from public, anon, authenticated;

create trigger classes_dois_niveis
  before insert or update of pai_id on public.classes
  for each row execute function public.classes_dois_niveis();

-- A classe do local continua sendo da categoria dele; agora, mudar a classe de categoria (numa
-- migração) leva os locais dela junto, em vez de ser recusado.
alter table public.locais drop constraint locais_classe_do_tipo;
alter table public.locais
  add constraint locais_classe_do_tipo
  foreign key (categoria_id, classe_id) references public.classes (categoria_id, id)
  on update cascade;

-- ---------------------------------------------------------------------------
-- Categorias novas (a ordem final fica no fim)
-- ---------------------------------------------------------------------------

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('roubo',      'Roubos',     '#2f9e66', 'saco-de-dinheiro', 20),
  ('exploracao', 'Exploração', '#0e9b9b', 'lupa',             21),
  ('comida',     'Comida',     '#9c6b30', 'talheres',         22);

-- O id fica `servico`: os locais, os backups e os filtros continuam valendo.
update public.categorias set nome = 'Lojas' where id = 'servico';

-- ---------------------------------------------------------------------------
-- Classes novas, no primeiro nível (nome, ordem e ícone de todas ficam no fim)
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, nome) values
  -- Missões
  ('evento-aleatorio',          'missao',       'Eventos aleatórios'),
  ('easter-egg',                'missao',       'Easter Eggs'),
  -- Roubos
  ('cofre',                     'roubo',        'Cofres'),
  ('receptador',                'roubo',        'Receptadores'),
  ('operacao-ilegal',           'roubo',        'Operações ilegais'),
  ('assalto-a-banco',           'roubo',        'Assaltos a banco'),
  ('assalto-a-banco-grande',    'roubo',        'Assaltos a bancos grandes'),
  ('agencia-de-emprestimo',     'roubo',        'Agências de empréstimo'),
  ('roubo-rapido',              'roubo',        'Roubos rápidos'),
  ('caixa-eletronico',          'roubo',        'Caixas eletrônicos rebocáveis'),
  ('assalto',                   'roubo',        'Assaltos'),
  -- Atividades
  ('animal-notavel',            'atividade',    'Animais notáveis'),
  ('animal-raro',               'atividade',    'Animais raros'),
  ('receptador-da-caca',        'atividade',    'Receptador da caça (Provisões Killtelligence)'),
  ('campos-de-golfe',           'atividade',    'Campos de Golfe'),
  ('academia',                  'atividade',    'Academias'),
  ('boate',                     'atividade',    'Boates'),
  ('estandes-de-tiro',          'atividade',    'Estandes de Tiro'),
  ('corridas',                  'atividade',    'Corridas'),
  -- Exploração
  ('maquinas-de-fliperama',     'exploracao',   'Máquinas de fliperama'),
  ('locais-de-waink',           'exploracao',   'Locais de WAiNK'),
  ('ahol-sniffs-glue',          'exploracao',   'Ahol Sniffs Glue'),
  ('carros-do-wyman',           'exploracao',   'Ache carros para o Wyman'),
  ('outdoor-do-peewees',        'exploracao',   'Ache Outdoors do Peewees'),
  -- Coleções
  ('tesouros-do-kenton',        'colecionavel', 'Tesouros do Kenton'),
  ('cartas-colecionaveis',      'colecionavel', 'Cartas Colecionáveis'),
  ('revistas-de-estilo',        'colecionavel', 'Revistas de estilo'),
  -- Veículos de destaque
  ('carros',                    'veiculo',      'Carros'),
  ('veiculos-de-servico',       'veiculo',      'Serviço'),
  ('distintos',                 'veiculo',      'Distintos');

-- ---------------------------------------------------------------------------
-- Classes que mudam de categoria: os locais vão junto (on update cascade)
-- ---------------------------------------------------------------------------

update public.classes set categoria_id = 'roubo' where id = 'laboratorio-de-bala-gato';

update public.classes
set categoria_id = 'exploracao'
where id in (
  'meditacao', 'salto-acrobatico', 'ponte-aerea', 'voo-de-faca', 'base-jump', 'basquete',
  'sinuca', 'jogo-bang-for-your-buck', 'jogo-street-trash-3', 'jogo-tenebrae-lux',
  'jogo-time-jackers', 'waink-ponto-de-interesse', 'waink-curiosidade', 'waink-escultura',
  'ahol-pneus', 'ahol-aros', 'ahol-baldes', 'ahol-cadeiras', 'descoberta-subaquatica',
  'murais-1010', 'transgressor', 'riata', 'mamba-gt', 'reynolds-kit-car', 'deviant'
);

-- ---------------------------------------------------------------------------
-- Todas as classes: mãe, nome, ordem (recomeça em cada nível) e ícone. As filhas herdam o
-- ícone da mãe: as cartas, o Ahol, as revistas de estilo e os carros do Wyman ficam com o
-- desenho na mãe. O grupo fica para os títulos de seção da barra lateral (#81).
-- ---------------------------------------------------------------------------

update public.classes as c
set pai_id = v.pai_id, nome = v.nome, ordem = v.ordem, icone = v.icone, grupo = null
from (values
  -- Missões
  ('evento-aleatorio',          null::text,             'Eventos aleatórios',                                  1, 'exclamacao'),
  ('easter-egg',                null,                   'Easter Eggs',                                         2, null),
  -- Roubos
  ('cofre',                     null,                   'Cofres',                                              1, 'cofre'),
  ('laboratorio-de-bala-gato',  null,                   'Laboratórios de bala-gato',                           2, 'laboratorio'),
  ('receptador',                null,                   'Receptadores',                                        3, null),
  ('operacao-ilegal',           null,                   'Operações ilegais',                                   4, null),
  ('assalto-a-banco',           null,                   'Assaltos a banco',                                    5, null),
  ('assalto-a-banco-grande',    null,                   'Assaltos a bancos grandes',                           6, null),
  ('agencia-de-emprestimo',     null,                   'Agências de empréstimo',                              7, null),
  ('roubo-rapido',              null,                   'Roubos rápidos',                                      8, null),
  ('caixa-eletronico',          null,                   'Caixas eletrônicos rebocáveis',                       9, null),
  ('assalto',                   null,                   'Assaltos',                                           10, null),
  -- Atividades
  ('esporte-pesca',             null,                   'Locais de Pesca',                                     1, null),
  ('esporte-caca',              null,                   'Locais de Caça',                                      2, null),
  ('animal-notavel',            null,                   'Animais notáveis',                                    3, null),
  ('animal-raro',               null,                   'Animais raros',                                       4, null),
  ('receptador-da-caca',        null,                   'Receptador da caça (Provisões Killtelligence)',       5, null),
  ('campos-de-golfe',           null,                   'Campos de Golfe',                                     6, null),
  ('minigolfe-king-gator',      'campos-de-golfe',      'Minigolfe King Gator',                                1, null),
  ('minigolfe-frontier',        'campos-de-golfe',      'Minigolfe Frontier',                                  2, null),
  ('golfe-minigolfe-dino',      'campos-de-golfe',      'Desafio de golfe - Minigolfe Dino',                   3, null),
  ('golfe-leaf-links',          'campos-de-golfe',      'Desafio de golfe - Leaf Links',                       4, null),
  ('golfe-monte-hailes',        'campos-de-golfe',      'Desafio de golfe - Monte Hailes',                     5, null),
  ('academia',                  null,                   'Academias',                                           7, null),
  ('drones-da-top-fun',         null,                   'Corridas de drone',                                   8, null),
  ('boate',                     null,                   'Boates',                                              9, null),
  ('estandes-de-tiro',          null,                   'Estandes de Tiro',                                   10, null),
  ('estande-rodgers',           'estandes-de-tiro',     'Rancho e Estande de Tiro Rodgers',                    1, null),
  ('estande-griffin',           'estandes-de-tiro',     'Estande de Tiro Griffin',                             2, null),
  ('corridas',                  null,                   'Corridas',                                           11, null),
  ('corrida-vc-corre-solto',    'corridas',             'VC Corre Solto',                                      1, null),
  ('corrida-biscoiteiros-animais', 'corridas',          'Biscoiteiros Animais',                                2, null),
  ('corrida-pista-de-gellhorn', 'corridas',             'Pista Internacional de Gellhorn',                     3, null),
  ('corrida-circuito-boone',    'corridas',             'Circuito Boone',                                      4, null),
  ('corrida-clube-de-lama',     'corridas',             'Clube de Lama Caipiração',                            5, null),
  ('desafio-circuito-boone',    'corridas',             'Desafio do Circuito Boone',                           6, null),
  ('desafio-pista-de-gellhorn', 'corridas',             'Desafio da Pista de Gellhorn',                        7, null),
  ('desafio-ciclismo-kalaga',   'corridas',             'Desafio de Ciclismo no Kalaga',                       8, null),
  ('desafio-lama-tempo-aereo',  'corridas',             'Percurso de manobras de Tempo Aéreo do Clube de Lama', 9, null),
  ('desafio-lama-arrancada',    'corridas',             'Desafio de Arrancada do Clube de Lama',              10, null),
  ('desafio-lama-subida',       'corridas',             'Desafio de Subida de Colina do Clube de Lama',       11, null),
  ('desafio-lama-pista-de-terra', 'corridas',           'Desafio de Pista de Terra do Clube de Lama',         12, null),
  ('desafio-lama-oval',         'corridas',             'Desafio Oval do Clube de Lama',                      13, null),
  ('desafio-lama-pantano',      'corridas',             'Desafio de Corrida no Pântano do Clube de Lama',     14, null),
  ('desafio-motocross-areias-poentes', 'corridas',      'Percurso de Manobras de Motocross de Areias Poentes', 15, null),
  -- Exploração
  ('meditacao',                 null,                   'Locais de meditação',                                 1, 'meditacao'),
  ('salto-acrobatico',          null,                   'Saltos acrobáticos',                                  2, 'salto'),
  ('ponte-aerea',               null,                   'Ponte aérea',                                         3, null),
  ('voo-de-faca',               null,                   'Voos de faca',                                        4, null),
  ('base-jump',                 null,                   'Base jumps',                                          5, null),
  ('basquete',                  null,                   'Cestas de basquete',                                  6, null),
  ('sinuca',                    null,                   'Mesas de sinuca',                                     7, null),
  ('maquinas-de-fliperama',     null,                   'Máquinas de fliperama',                               8, null),
  ('jogo-bang-for-your-buck',   'maquinas-de-fliperama', 'Bang For Your Buck',                                 1, null),
  ('jogo-street-trash-3',       'maquinas-de-fliperama', 'Street Trash 3: Dezombifier',                        2, null),
  ('jogo-tenebrae-lux',         'maquinas-de-fliperama', 'Tenebrae Lux',                                       3, null),
  ('jogo-time-jackers',         'maquinas-de-fliperama', 'Time Jackers: Rewind',                               4, null),
  ('locais-de-waink',           null,                   'Locais de WAiNK',                                     9, null),
  ('waink-ponto-de-interesse',  'locais-de-waink',      'Pontos de Interesse',                                 1, null),
  ('waink-curiosidade',         'locais-de-waink',      'Curiosidades',                                        2, null),
  ('waink-escultura',           'locais-de-waink',      'Esculturas',                                          3, null),
  ('ahol-sniffs-glue',          null,                   'Ahol Sniffs Glue',                                   10, 'ahol'),
  ('ahol-pneus',                'ahol-sniffs-glue',     'Pneus',                                               1, null),
  ('ahol-aros',                 'ahol-sniffs-glue',     'Aros',                                                2, null),
  ('ahol-baldes',               'ahol-sniffs-glue',     'Baldes',                                              3, null),
  ('ahol-cadeiras',             'ahol-sniffs-glue',     'Cadeiras',                                            4, null),
  ('descoberta-subaquatica',    null,                   'Descobertas subaquáticas',                           11, null),
  ('carros-do-wyman',           null,                   'Ache carros para o Wyman',                           12, 'carro-lilas'),
  ('transgressor',              'carros-do-wyman',      'Transgressor (1967)',                                 1, null),
  ('riata',                     'carros-do-wyman',      'Riata (1970)',                                        2, null),
  ('mamba-gt',                  'carros-do-wyman',      'Mamba GT (1964)',                                     3, null),
  ('reynolds-kit-car',          'carros-do-wyman',      'Reynolds Kit Car',                                    4, null),
  ('deviant',                   'carros-do-wyman',      'Deviant (1972)',                                      5, null),
  ('murais-1010',               null,                   'Encontre os murais do 1010',                         13, null),
  ('outdoor-do-peewees',        null,                   'Ache Outdoors do Peewees',                           14, null),
  -- Coleções
  ('tesouros-do-kenton',        null,                   'Tesouros do Kenton',                                  1, null),
  ('nuestra-senora-del-ocio',   'tesouros-do-kenton',   'Nuestra Señora del Ocio',                             1, null),
  ('nuestra-senora-de-la-etica-laxa', 'tesouros-do-kenton', 'Nuestra Señora de la Ética Laxa',                 2, null),
  ('nuestra-senora-de-la-noche', 'tesouros-do-kenton',  'Nuestra Señora de la Noche',                          3, null),
  ('urca-de-cinco-torres',      'tesouros-do-kenton',   'Urca de Cinco Torres',                                4, null),
  ('nuestra-senora-lujuriosa',  'tesouros-do-kenton',   'Nuestra Señora Lujuriosa',                            5, null),
  ('urca-de-santa-sierra',      'tesouros-do-kenton',   'Urca de Santa Sierra',                                6, null),
  ('estreito-de-belpoint',      'tesouros-do-kenton',   'Estreito de Belpoint',                                7, null),
  ('mergulho-de-bobcat',        'tesouros-do-kenton',   'Local de Mergulho de Bobcat',                         8, null),
  ('cartas-colecionaveis',      null,                   'Cartas Colecionáveis',                                2, 'cards'),
  ('cartas-vc-narcos',          'cartas-colecionaveis', 'Vice City Narcos',                                    1, null),
  ('cartas-vc-manatees',        'cartas-colecionaveis', 'Vice City Manatees',                                  2, null),
  ('cartas-vc-club-de-futbol',  'cartas-colecionaveis', 'Vice City Club de Fútbol',                            3, null),
  ('cartas-lc-penetrators',     'cartas-colecionaveis', 'Liberty City Penetrators',                            4, null),
  ('cartas-lc-wrath',           'cartas-colecionaveis', 'Liberty City Wrath',                                  5, null),
  ('cartas-ls-corkers',         'cartas-colecionaveis', 'Los Santos Corkers',                                  6, null),
  ('cartas-ls-panic',           'cartas-colecionaveis', 'Los Santos Panic',                                    7, null),
  ('cartas-ls-pounders',        'cartas-colecionaveis', 'Los Santos Pounders',                                 8, null),
  ('cartas-luta-de-quintal',    'cartas-colecionaveis', 'Luta de Quintal',                                     9, null),
  ('cartas-americas-next-top-hooker', 'cartas-colecionaveis', 'America''s Next Top Hooker',                   10, null),
  ('cartas-artistas-do-delights', 'cartas-colecionaveis', 'Artistas do Delights',                             11, null),
  ('cartas-dancarinas-jack-of-hearts', 'cartas-colecionaveis', 'Dançarinas do Jack of Hearts',                12, null),
  ('cartas-dancarinas-nine1nine', 'cartas-colecionaveis', 'Dançarinas da NINE1NINE',                          13, null),
  ('cartas-lendas-do-ratface',  'cartas-colecionaveis', 'Lendas do Ratface',                                  14, null),
  ('cartas-direitasa',          'cartas-colecionaveis', 'Direitasa: Herói Americano',                         15, null),
  ('cartas-ed-comics',          'cartas-colecionaveis', 'Universo da ED Comics',                              16, null),
  ('revista-livro-gibi',        null,                   'Revistas, livros e gibis',                            3, 'livro'),
  ('flamingo-de-cocaina',       null,                   'Flamingos de cocaína',                                4, null),
  ('playlist-notavel',          null,                   'Playlists notáveis',                                  5, 'musica'),
  ('revistas-de-estilo',        null,                   'Revistas de estilo',                                  6, 'cabide'),
  ('estilo-de-revista-jason',   'revistas-de-estilo',   'Jason',                                               1, null),
  ('estilo-de-revista-lucia',   'revistas-de-estilo',   'Lucia',                                               2, null),
  ('tatuagem-de-revista',       'revistas-de-estilo',   'Tatuagens',                                           3, null),
  ('relogio-de-luxo',           null,                   'Relógios de luxo',                                    7, null),
  ('caixa-de-saque-amarela',    null,                   'Caixas de saque amarelas',                            8, 'saque'),
  ('conteiner-da-scoop',        null,                   'Contêineres da Scoop',                                9, 'scoop'),
  -- Armas (como estavam)
  ('armas',                     null,                   'Armas',                                               1, null),
  ('corpo-a-corpo',             null,                   'Corpo a corpo',                                       2, null),
  ('explosivo',                 null,                   'Explosivos',                                          3, null),
  ('variante',                  null,                   'Variantes',                                           4, null),
  -- Veículos de destaque: os grupos de antes viram as mães
  ('carros',                    null,                   'Carros',                                              1, null),
  ('coupe',                     'carros',               'Coupés',                                              1, null),
  ('carro-potente',             'carros',               'Carros potentes',                                     2, null),
  ('off-road',                  'carros',               'Veículos off-road',                                   3, null),
  ('picape',                    'carros',               'Picapes',                                             4, null),
  ('sedan',                     'carros',               'Sedans',                                              5, null),
  ('esportivo',                 'carros',               'Carros esportivos',                                   6, null),
  ('supercarro',                'carros',               'Supercarros',                                         7, null),
  ('suv',                       'carros',               'SUVs',                                                8, null),
  ('van',                       'carros',               'Vans',                                                9, null),
  ('moto-e-outros',             null,                   'Motos e outros',                                      2, null),
  ('aquatico',                  null,                   'Veículos aquáticos',                                  3, null),
  ('aeronave',                  null,                   'Aeronaves',                                           4, null),
  ('veiculos-de-servico',       null,                   'Serviço',                                             5, null),
  ('caminhao',                  'veiculos-de-servico',  'Caminhões',                                           1, null),
  ('utilitario',                'veiculos-de-servico',  'Veículos utilitários',                                2, null),
  ('emergencia',                'veiculos-de-servico',  'Veículos de emergência',                              3, null),
  ('militar',                   'veiculos-de-servico',  'Veículos militares',                                  4, null),
  ('industrial',                'veiculos-de-servico',  'Veículos industriais',                                5, null),
  ('transporte',                'veiculos-de-servico',  'Veículos de transporte',                              6, null),
  ('distintos',                 null,                   'Distintos',                                           6, null),
  ('ultraluxuoso',              'distintos',            'Ultraluxuosos',                                       1, null),
  ('corrida-de-rua',            'distintos',            'Corrida de rua',                                      2, null),
  ('stock-car',                 'distintos',            'Stock car',                                           3, null),
  ('moto-de-corrida',           'distintos',            'Motos de corrida',                                    4, null),
  ('corrida-de-demolicao',      'distintos',            'Corrida de demolição',                                5, null),
  ('lamaceiro',                 'distintos',            'Lamaceiros',                                          6, null),
  ('donk',                      'distintos',            'Donks',                                               7, null),
  ('lowrider',                  'distintos',            'Lowriders',                                           8, null),
  ('hot-rod',                   'distintos',            'Hot rods',                                            9, null),
  ('poderoso-e-turbinado',      'distintos',            'Poderosos e turbinados',                             10, null),
  ('retro',                     'distintos',            'Retrôs',                                             11, null),
  ('todos-os-terrenos',         'distintos',            'Todos os terrenos',                                  12, null),
  ('famoso-da-driveshaft',      'distintos',            'Famosos da Driveshaft',                              13, null),
  ('chopper',                   'distintos',            'Choppers',                                           14, null),
  ('promocional',               'distintos',            'Promocionais',                                       15, null),
  ('ostentacao',                'distintos',            'Ostentação',                                         16, null),
  ('poder-rosa',                'distintos',            'Poder rosa',                                         17, null),
  ('patriota',                  'distintos',            'Patriotas',                                          18, null),
  ('estilo-do-pantano',         'distintos',            'Estilo do pântano',                                  19, null),
  ('homem-de-leonida',          'distintos',            'Homem de Leonida',                                   20, null),
  ('belas-artes',               'distintos',            'Belas artes',                                        21, null),
  ('lei-e-ordem',               'distintos',            'Lei e ordem',                                        22, null),
  ('sede-de-fama',              'distintos',            'Sede de fama',                                       23, null),
  ('pedaladas-potentes',        'distintos',            'Pedaladas potentes',                                 24, null),
  ('saudosista',                'distintos',            'Saudosistas',                                        25, null)
) as v (id, pai_id, nome, ordem, icone)
where c.id = v.id;

-- ---------------------------------------------------------------------------
-- Locais das categorias que saem
-- ---------------------------------------------------------------------------

update public.locais set categoria_id = 'missao', classe_id = 'evento-aleatorio'
where categoria_id = 'evento';

update public.locais set categoria_id = 'missao', classe_id = 'easter-egg'
where categoria_id = 'segredo';

update public.locais set categoria_id = 'roubo', classe_id = 'cofre'
where categoria_id = 'dinheiro';

-- Os que tinham o carro como classe já foram com ele (on update cascade); os sem carro ficam
-- na classe-mãe.
update public.locais set categoria_id = 'exploracao', classe_id = 'carros-do-wyman'
where categoria_id = 'wyman';

-- Animais: caça e pesca viram os locais de Atividades; o resto vai para Outros, sem classe
-- (os animais andam pelo mapa, sem ponto fixo).
update public.locais set categoria_id = 'atividade', classe_id = 'esporte-caca'
where categoria_id = 'animal' and classe_id = 'caca';

update public.locais set categoria_id = 'atividade', classe_id = 'esporte-pesca'
where categoria_id = 'animal' and classe_id = 'pesca';

update public.locais set categoria_id = 'outro', classe_id = null
where categoria_id = 'animal';

delete from public.classes where categoria_id = 'animal';
delete from public.categorias where id in ('wyman', 'animal', 'evento', 'dinheiro', 'segredo');

update public.categorias as c
set ordem = v.ordem
from (values
  ('missao', 1), ('roubo', 2), ('atividade', 3), ('exploracao', 4), ('colecionavel', 5),
  ('arma', 6), ('veiculo', 7), ('servico', 8), ('comida', 9), ('outro', 10)
) as v (id, ordem)
where c.id = v.id;

alter table public.locais enable trigger locais_atualizado_em;

-- ---------------------------------------------------------------------------
-- Sobreposição do OBS: o ícone da classe-mãe quando a classe não tem um
-- ---------------------------------------------------------------------------
-- Igual à de 20261215210009_icone_da_classe.sql, mais a classe-mãe: os mesmos campos de antes;
-- nada de pauta, "como chegar", prints, situação ou "já peguei". O `create or replace` mantém os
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
      'tipo', jsonb_build_object(
        'nome', c.nome,
        'cor', c.cor,
        'icone', coalesce(k.icone, p.icone, c.icone)
      )
    ) end
  )
  from public.sobreposicoes s
  left join public.locais l on l.id = s.local_id and l.owner_id = s.owner_id
  left join public.categorias c on c.id = l.categoria_id
  left join public.classes k on k.id = l.classe_id
  left join public.classes p on p.id = k.pai_id
  where s.chave = local_na_live.chave
$$;
