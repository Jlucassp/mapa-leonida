import type { ReactNode } from 'react'
import type { Categoria, Local } from './api'
import { DetalheLocal, type Aviso } from './DetalheLocal'
import estilos from './locais.module.css'

type Props = {
  logado: boolean
  carregando: boolean
  erro: boolean
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  selecionado: Local | undefined
  mudandoPosicao: boolean
  aviso: Aviso | null
  aoVoltar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
  aoTentarDeNovo: () => void
}

/** Painel ao lado do mapa (embaixo, no celular). Estados de docs/05-ux.md. */
export function PainelLocais(props: Props) {
  return (
    <aside className={estilos.painel} aria-label="Locais">
      <Conteudo {...props} />
    </aside>
  )
}

function Conteudo({
  logado,
  carregando,
  erro,
  locais,
  categorias,
  selecionado,
  mudandoPosicao,
  aviso,
  aoVoltar,
  aoEditar,
  aoMudarPosicao,
  aoTentarDeNovo,
}: Props): ReactNode {
  if (!logado) {
    return <p className={estilos.aviso}>Entre para ver e salvar seus locais.</p>
  }
  if (carregando) {
    return (
      <p className={estilos.aviso} role="status">
        Carregando seus locais…
      </p>
    )
  }
  if (erro) {
    return (
      <div className={estilos.aviso} role="alert">
        <p>Não deu para carregar seus locais.</p>
        <button type="button" className={estilos.botao} onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (selecionado) {
    return (
      <DetalheLocal
        local={selecionado}
        categoria={categorias.get(selecionado.categoria_id)}
        mudandoPosicao={mudandoPosicao}
        aviso={aviso}
        aoVoltar={aoVoltar}
        aoEditar={aoEditar}
        aoMudarPosicao={aoMudarPosicao}
      />
    )
  }
  if (locais.length === 0) {
    return <p className={estilos.aviso}>Nenhum local ainda. Use + Novo local e toque no mapa.</p>
  }
  // A lista com busca e filtros chega no M5 (US-11, US-12).
  return (
    <p className={estilos.aviso}>
      {locais.length === 1 ? '1 local no mapa.' : `${locais.length} locais no mapa.`}
    </p>
  )
}
