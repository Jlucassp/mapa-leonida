import type { ReactNode } from 'react'
import type { Categoria, Local } from './api'
import { CaixaDeAviso, type Aviso } from './CaixaDeAviso'
import { emOrdemDeNome, temPosicao } from './consultas'
import type { EstadoDosPrints } from '../prints/GaleriaDePrints'
import { DetalheLocal } from './DetalheLocal'
import { ListaDeLocais } from './ListaDeLocais'
import estilos from './locais.module.css'

type Props = {
  logado: boolean
  carregando: boolean
  erro: boolean
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  selecionado: Local | undefined
  /** Os prints do local aberto. */
  prints: EstadoDosPrints
  mudandoPosicao: boolean
  marcandoColetado: boolean
  aviso: Aviso | null
  /** Tocar num item da lista abre o detalhe (RF-13), como tocar no pino. */
  aoSelecionar: (id: string) => void
  aoMarcarColetado: (coletado: boolean) => void
  aoVoltar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
  aoExcluir: () => void
  aoTentarDeNovo: () => void
  /** No fim da lista (não no detalhe): a seção "Seus dados" (US-15). */
  rodape?: ReactNode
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
  prints,
  mudandoPosicao,
  marcandoColetado,
  aviso,
  aoSelecionar,
  aoMarcarColetado,
  aoVoltar,
  aoEditar,
  aoMudarPosicao,
  aoExcluir,
  aoTentarDeNovo,
  rodape,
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
        prints={prints}
        mudandoPosicao={mudandoPosicao}
        marcandoColetado={marcandoColetado}
        aviso={aviso}
        aoMarcarColetado={aoMarcarColetado}
        aoVoltar={aoVoltar}
        aoEditar={aoEditar}
        aoMudarPosicao={aoMudarPosicao}
        aoExcluir={aoExcluir}
      />
    )
  }
  // A lista com busca e filtros chega no M5 (US-11, US-12). Até lá: os locais sem posição
  // (US-08, primeiro, como no protótipo) e quantos estão no mapa. O aviso é o "foi excluído".
  const semPosicao = emOrdemDeNome(locais.filter((local) => !temPosicao(local)))
  const noMapa = locais.length - semPosicao.length
  return (
    <div className={estilos.lista}>
      {aviso && <CaixaDeAviso aviso={aviso} />}
      {semPosicao.length > 0 && (
        <ListaDeLocais
          titulo={`Sem posição no mapa (${semPosicao.length})`}
          locais={semPosicao}
          categorias={categorias}
          aoSelecionar={aoSelecionar}
        />
      )}
      <p className={estilos.aviso}>
        {locais.length === 0
          ? 'Nenhum local ainda. Use + Novo local e toque no mapa.'
          : noMapa === 0
            ? 'Nenhum local no mapa ainda.'
            : noMapa === 1
              ? '1 local no mapa.'
              : `${noMapa} locais no mapa.`}
      </p>
      {rodape}
    </div>
  )
}
