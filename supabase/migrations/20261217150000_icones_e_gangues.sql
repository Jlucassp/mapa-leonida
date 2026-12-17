-- Mais desenhos do jogo nos pinos e as gangues de Operações ilegais (issue #89). Os desenhos ficam
-- em src/features/locais/desenhos.ts (o do ovo é nosso, em SVG; os outros vêm dos PNGs do João,
-- passados para SVG sem mudanças, como os da #75 e da #77). Explicação em
-- docs/04-modelo-de-dados.md.

-- ---------------------------------------------------------------------------
-- Ícones de classes que já existiam. Nas mães (Operações ilegais e Locais de WAiNK), as
-- subclasses herdam o desenho.
-- ---------------------------------------------------------------------------

update public.classes as c
set icone = v.icone
from (values
  ('easter-egg',          'ovo-de-pascoa'),
  ('operacao-ilegal',     'mascara'),
  ('locais-de-waink',     'waink'),
  ('basquete',            'basquete'),
  ('flamingo-de-cocaina', 'flamingo')
) as v (id, icone)
where c.id = v.id;

-- ---------------------------------------------------------------------------
-- As gangues, como subclasses de Operações ilegais, cada uma com o desenho dela no octógono da
-- máscara. Outros criminosos fica sem: herda a máscara da mãe. Os locais que já estão em
-- Operações ilegais continuam lá.
-- ---------------------------------------------------------------------------

insert into public.classes (id, categoria_id, pai_id, nome, ordem, icone) values
  ('kingfishers',       'roubo', 'operacao-ilegal', 'Kingfishers',       1, 'kingfishers'),
  ('kolt-e-associados', 'roubo', 'operacao-ilegal', 'Kolt e Associados', 2, 'kolt-e-associados'),
  ('m7',                'roubo', 'operacao-ilegal', 'M7',                3, 'm7'),
  ('la-polilla-negra',  'roubo', 'operacao-ilegal', 'La Polilla Negra',  4, 'la-polilla-negra'),
  ('capitulo-final',    'roubo', 'operacao-ilegal', 'Capítulo Final',    5, 'capitulo-final'),
  ('san4san',           'roubo', 'operacao-ilegal', 'San4San',           6, 'san4san'),
  ('ptt-youngins',      'roubo', 'operacao-ilegal', 'PTT Youngin$',      7, 'ptt-youngins'),
  ('irmaos-guardia',    'roubo', 'operacao-ilegal', 'Irmãos Guardia',    8, 'irmaos-guardia'),
  ('outros-criminosos', 'roubo', 'operacao-ilegal', 'Outros criminosos', 9, null);
