import type { Caracteristica } from '../../lib/caracteristicas'
import estilos from './cartao.module.css'
import { IconeDoTipo } from './IconeDoTipo'

type Props = {
  caracteristicas: readonly Caracteristica[]
  /** A cor de cada ícone (a da categoria que o usa): pinta o círculo dos que não são soltos. */
  coresDosIcones: ReadonlyMap<string, string>
}

/**
 * As características do local (#97), como no cartão do jogo: o título à esquerda, em
 * maiúsculas (pelo CSS: o leitor de tela lê como foi escrito), e o valor à direita, na mesma
 * linha. O valor é um texto ou etiquetas como as dos itens, cada uma com o ícone, se tiver.
 * Sem características, não mostra nada. Texto do usuário é sempre texto.
 */
export function Caracteristicas({ caracteristicas, coresDosIcones }: Props) {
  if (caracteristicas.length === 0) return null
  return (
    <dl className={estilos.caracteristicas}>
      {caracteristicas.map((caracteristica, indice) => (
        <div key={indice} className={estilos.caracteristica}>
          <dt>{caracteristica.titulo}</dt>
          <dd>
            {caracteristica.tipo === 'texto' ? (
              caracteristica.texto
            ) : (
              <ul className={`${estilos.etiquetas} ${estilos.etiquetasDaCaracteristica}`}>
                {caracteristica.etiquetas.map((etiqueta, posicao) => (
                  <li key={posicao}>
                    {etiqueta.icone && (
                      <IconeDoTipo
                        className={estilos.iconeDaEtiqueta}
                        icone={etiqueta.icone}
                        cor={coresDosIcones.get(etiqueta.icone)}
                      />
                    )}
                    {etiqueta.nome}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
