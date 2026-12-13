-- Classes dos locais (issue #68): uma divisão dentro do tipo, começando pelos veículos
-- (Carros › Coupés, Serviço › Caminhões, Distintos › Retrôs…). Uma por local, ou nenhuma.
-- Explicação de cada parte em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Classes: referência, só leitura para quem está logado (como as categorias)
-- ---------------------------------------------------------------------------

create table public.classes (
  id            text primary key,
  categoria_id  text not null references public.categorias,
  -- Para agrupar no formulário ("Carros", "Serviço", "Distintos"); nulo: classe solta.
  grupo         text,
  nome          text not null,
  ordem         int  not null default 0,
  -- Alvo da chave estrangeira de locais: a classe vem junto com o tipo dela.
  unique (categoria_id, id)
);

insert into public.classes (id, categoria_id, grupo, nome, ordem) values
  ('coupe',                'veiculo', 'Carros',    'Coupés',                   1),
  ('carro-potente',        'veiculo', 'Carros',    'Carros potentes',          2),
  ('off-road',             'veiculo', 'Carros',    'Veículos off-road',        3),
  ('picape',               'veiculo', 'Carros',    'Picapes',                  4),
  ('sedan',                'veiculo', 'Carros',    'Sedans',                   5),
  ('esportivo',            'veiculo', 'Carros',    'Carros esportivos',        6),
  ('supercarro',           'veiculo', 'Carros',    'Supercarros',              7),
  ('suv',                  'veiculo', 'Carros',    'SUVs',                     8),
  ('van',                  'veiculo', 'Carros',    'Vans',                     9),
  ('moto-e-outros',        'veiculo', null,        'Motos e outros',          10),
  ('aquatico',             'veiculo', null,        'Veículos aquáticos',      11),
  ('aeronave',             'veiculo', null,        'Aeronaves',               12),
  ('caminhao',             'veiculo', 'Serviço',   'Caminhões',               13),
  ('utilitario',           'veiculo', 'Serviço',   'Veículos utilitários',    14),
  ('emergencia',           'veiculo', 'Serviço',   'Veículos de emergência',  15),
  ('militar',              'veiculo', 'Serviço',   'Veículos militares',      16),
  ('industrial',           'veiculo', 'Serviço',   'Veículos industriais',    17),
  ('transporte',           'veiculo', 'Serviço',   'Veículos de transporte',  18),
  ('ultraluxuoso',         'veiculo', 'Distintos', 'Ultraluxuosos',           19),
  ('corrida-de-rua',       'veiculo', 'Distintos', 'Corrida de rua',          20),
  ('stock-car',            'veiculo', 'Distintos', 'Stock car',               21),
  ('moto-de-corrida',      'veiculo', 'Distintos', 'Motos de corrida',        22),
  ('corrida-de-demolicao', 'veiculo', 'Distintos', 'Corrida de demolição',    23),
  ('lamaceiro',            'veiculo', 'Distintos', 'Lamaceiros',              24),
  ('donk',                 'veiculo', 'Distintos', 'Donks',                   25),
  ('lowrider',             'veiculo', 'Distintos', 'Lowriders',               26),
  ('hot-rod',              'veiculo', 'Distintos', 'Hot rods',                27),
  ('poderoso-e-turbinado', 'veiculo', 'Distintos', 'Poderosos e turbinados',  28),
  ('retro',                'veiculo', 'Distintos', 'Retrôs',                  29),
  ('todos-os-terrenos',    'veiculo', 'Distintos', 'Todos os terrenos',       30),
  ('famoso-da-driveshaft', 'veiculo', 'Distintos', 'Famosos da Driveshaft',   31),
  ('chopper',              'veiculo', 'Distintos', 'Choppers',                32),
  ('promocional',          'veiculo', 'Distintos', 'Promocionais',            33),
  ('ostentacao',           'veiculo', 'Distintos', 'Ostentação',              34),
  ('poder-rosa',           'veiculo', 'Distintos', 'Poder rosa',              35),
  ('patriota',             'veiculo', 'Distintos', 'Patriotas',               36),
  ('estilo-do-pantano',    'veiculo', 'Distintos', 'Estilo do pântano',       37),
  ('homem-de-leonida',     'veiculo', 'Distintos', 'Homem de Leonida',        38),
  ('belas-artes',          'veiculo', 'Distintos', 'Belas artes',             39),
  ('lei-e-ordem',          'veiculo', 'Distintos', 'Lei e ordem',             40),
  ('sede-de-fama',         'veiculo', 'Distintos', 'Sede de fama',            41),
  ('pedaladas-potentes',   'veiculo', 'Distintos', 'Pedaladas potentes',      42),
  ('saudosista',           'veiculo', 'Distintos', 'Saudosistas',             43);

-- ---------------------------------------------------------------------------
-- A classe do local: nula, ou uma do mesmo tipo dele
-- ---------------------------------------------------------------------------
-- Chave estrangeira composta (tipo, classe): com a classe nula, nada é conferido; com ela,
-- a classe precisa ser do tipo do local. Trocar o tipo sem trocar a classe é recusado.

alter table public.locais add column classe_id text;

alter table public.locais
  add constraint locais_classe_do_tipo
  foreign key (categoria_id, classe_id) references public.classes (categoria_id, id);

create index locais_classe_idx on public.locais (categoria_id, classe_id);

-- ---------------------------------------------------------------------------
-- Acesso: como categorias (leitura para logados; anônimo e TRUNCATE, nada)
-- ---------------------------------------------------------------------------

alter table public.classes enable row level security;

revoke all on public.classes from anon;
revoke truncate on public.classes from authenticated;

create policy "classes: leitura para logados"
  on public.classes for select
  to authenticated
  using (true);
