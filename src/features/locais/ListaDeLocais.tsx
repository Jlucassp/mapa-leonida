import { useId } from 'react'
import { maeDaClasse, type Classe } from '../../lib/classes'
import type { Categoria, Local } from './api'
import { IconeDoTipo } from './IconeDoTipo'
import { iconeDoLocal } from './pino'
import estilos from './locais.module.css'

const SEM_CLASSES: ReadonlyMap<string, Classe> = new Map()

type Props = {
  titulo: string
  /** O nível do título: 2 na lista da busca; 3 dentro de uma classe da barra lateral (#81). */
  nivel?: 2 | 3
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  /** Por id: o nome da classe (US-18) aparece ao lado da região; a mãe dá o ícone (#79). */
  classes?: ReadonlyMap<string, Classe>
  aoSelecionar: (id: string) => void
}

/**
 * Uma seção da lista de locais ("Sem posição no mapa", US-08, ou "N locais no mapa", RF-30;
 * na busca e dentro de uma classe da barra lateral, #81),
 * como no protótipo: o pino em miniatura (o mesmo do mapa, #75), nome, região (ou o tipo), a
 * classe (US-18) e quantos itens. Texto do usuário é sempre texto.
 */
export function ListaDeLocais({
  titulo,
  nivel = 2,
  locais,
  categorias,
  classes = SEM_CLASSES,
  aoSelecionar,
}: Props) {
  const idDoTitulo = useId()
  const Titulo = nivel === 3 ? 'h3' : 'h2'
  return (
    <section className={estilos.secao} aria-labelledby={idDoTitulo}>
      <Titulo id={idDoTitulo} className={estilos.tituloDaSecao}>
        {titulo}
      </Titulo>
      <ul className={estilos.itens}>
        {locais.map((local) => {
          const categoria = categorias.get(local.categoria_id)
          const classe = local.classe_id ? classes.get(local.classe_id) : undefined
          const quantos = local.itens.length
          return (
            <li key={local.id}>
              <button
                type="button"
                className={local.coletado ? estilos.itemColetado : estilos.item}
                data-local-id={local.id}
                onClick={() => aoSelecionar(local.id)}
              >
                <IconeDoTipo
                  className={estilos.icone}
                  icone={iconeDoLocal(classe, categoria, maeDaClasse(classe, classes))}
                  cor={categoria?.cor}
                />
                <span className={estilos.textoDoItem}>
                  <strong>{local.nome}</strong>
                  <small>
                    {local.regiao || categoria?.nome || 'Outros'}
                    {classe && ` · ${classe.nome}`}
                    {local.coletado && ' · já peguei'}
                  </small>
                </span>
                <span className={estilos.quantos}>
                  {quantos === 1 ? '1 item' : `${quantos} itens`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
