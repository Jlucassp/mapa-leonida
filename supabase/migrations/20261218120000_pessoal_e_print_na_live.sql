-- Categoria Pessoal, classes novas, um nome corrigido e o print na live (issue #93). Explicação
-- em docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Pessoal: a primeira da coluna, com a seta (iconesDaBarra.ts). As outras descem uma posição.
-- Refúgios (onde o Jason e a Lucia ficam; o capítulo vai na descrição) e Garagens têm os
-- desenhos do João (src/features/locais/desenhos.ts).
-- ---------------------------------------------------------------------------

update public.categorias set ordem = ordem + 1;

insert into public.categorias (id, nome, cor, icone, ordem) values
  ('pessoal', 'Pessoal', '#be4bdb', 'seta', 1);

insert into public.classes (id, categoria_id, nome, ordem, icone) values
  ('refugios', 'pessoal', 'Refúgios', 1, 'refugio'),
  ('garagens', 'pessoal', 'Garagens', 2, 'garagem');

-- ---------------------------------------------------------------------------
-- Locais de WAiNK: mais uma subclasse, depois de Esculturas. Sem ícone: herda a flor da mãe.
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, pai_id, nome, ordem, icone) values
  ('waink-marca-sem-descarga', 'exploracao', 'locais-de-waink', 'Marcas Sem Descarga', 4, null);

-- O nome da cartinha é DireitAsa (o id continua).
update public.classes set nome = 'DireitAsa: Herói Americano' where id = 'cartas-direitasa';

-- ---------------------------------------------------------------------------
-- Sobreposição do OBS: o primeiro print do local, para aparecer ao lado do texto
-- ---------------------------------------------------------------------------
-- Igual à de 20261216211749_admin_e_sugestoes.sql (a chave tem de ser de um admin), mais
-- `print`: o caminho no Storage e as medidas do primeiro print (na ordem do cartão), ou nulo.
-- Os prints já são públicos (ADR-0009): a página no OBS pede a URL assinada ao Storage, sem
-- login. Continua sem pauta, descrição, situação ou "já peguei". O `create or replace` mantém
-- os privilégios (anon e authenticated chamam; PUBLIC não).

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
      ),
      'print', (
        select jsonb_build_object('caminho', pr.caminho, 'largura', pr.largura, 'altura', pr.altura)
        from public.prints pr
        where pr.local_id = l.id
        order by pr.ordem, pr.criado_em
        limit 1
      )
    ) end
  )
  from public.sobreposicoes s
  join public.admins a on a.user_id = s.owner_id
  left join public.locais l on l.id = s.local_id
  left join public.categorias c on c.id = l.categoria_id
  left join public.classes k on k.id = l.classe_id
  left join public.classes p on p.id = k.pai_id
  where s.chave = local_na_live.chave
$$;
