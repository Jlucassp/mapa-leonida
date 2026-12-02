import type { ReactNode } from 'react'
import { buscarLocais, normalizar } from '../../lib/busca'
import { CampoDeBusca } from '../filtros/CampoDeBusca'
import { focarBusca } from '../filtros/foco'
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
  /** O que está escrito na busca (US-11): a lista mostra só os resultados. */
  busca: string
  aoBuscar: (busca: string) => void
  /** Tocar num item da lista abre o detalhe (RF-13) e centraliza o mapa nele (RF-34). */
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

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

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
  busca,
  aoBuscar,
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
  // Lista (RF-30): a busca no alto; depois os sem posição (US-08, primeiro, como no protótipo)
  // e os que estão no mapa, em ordem alfabética e com a contagem; só os resultados (US-11).
  // O aviso aqui é o "foi excluído"; os filtros por tipo chegam com a US-12.
  const buscando = normalizar(busca) !== ''
  const resultados = buscarLocais(locais, busca)
  const semPosicao = emOrdemDeNome(resultados.filter((local) => !temPosicao(local)))
  const noMapa = emOrdemDeNome(resultados.filter(temPosicao))

  if (locais.length === 0) {
    return (
      <div className={estilos.lista}>
        {aviso && <CaixaDeAviso aviso={aviso} />}
        <p className={estilos.aviso}>Nenhum local ainda. Use + Novo local e toque no mapa.</p>
        {rodape}
      </div>
    )
  }
  return (
    <div className={estilos.lista}>
      {aviso && <CaixaDeAviso aviso={aviso} />}
      <CampoDeBusca valor={busca} aoMudar={aoBuscar} />
      {/* Sempre na tela (vazio sem busca): o leitor de tela anuncia cada resultado novo. */}
      <p className={estilos.resultadoDaBusca} role="status">
        {!buscando
          ? ''
          : resultados.length === 0
            ? 'Nada com essa busca.'
            : `${plural(resultados.length, 'local encontrado', 'locais encontrados')}.`}
      </p>
      {buscando && resultados.length === 0 && (
        <button
          type="button"
          className={estilos.botao}
          onClick={() => {
            aoBuscar('')
            focarBusca()
          }}
        >
          Limpar busca
        </button>
      )}
      {semPosicao.length > 0 && (
        <ListaDeLocais
          titulo={`Sem posição no mapa (${semPosicao.length})`}
          locais={semPosicao}
          categorias={categorias}
          aoSelecionar={aoSelecionar}
        />
      )}
      {noMapa.length > 0 && (
        <ListaDeLocais
          titulo={plural(noMapa.length, 'local no mapa', 'locais no mapa')}
          locais={noMapa}
          categorias={categorias}
          aoSelecionar={aoSelecionar}
        />
      )}
      {!buscando && noMapa.length === 0 && (
        <p className={estilos.aviso}>Nenhum local no mapa ainda.</p>
      )}
      {rodape}
    </div>
  )
}
