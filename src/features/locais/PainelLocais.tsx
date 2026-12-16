import type { ReactNode } from 'react'
import {
  estaFiltrando,
  filtrarLocais,
  normalizar,
  SEM_FILTROS,
  temFiltroDeTipoOuColetado,
  type Filtros,
} from '../../lib/busca'
import { maeDaClasse, type Classe } from '../../lib/classes'
import type { Papel } from '../conta/papel'
import { CampoDeBusca } from '../filtros/CampoDeBusca'
import { FiltrosDaLista } from '../filtros/FiltrosDaLista'
import { focarBusca } from '../filtros/foco'
import type { Categoria, Local } from './api'
import { CaixaDeAviso, type Aviso } from './CaixaDeAviso'
import { emOrdemDeNome, temPosicao } from './consultas'
import type { EstadoDosPrints } from '../prints/GaleriaDePrints'
import { DetalheLocal } from './DetalheLocal'
import { ListaDeLocais } from './ListaDeLocais'
import { Progresso } from './Progresso'
import estilos from './locais.module.css'

type Props = {
  /** O mapa é aberto (US-22): todos veem a lista; o papel decide as ações e o "já peguei". */
  papel: Papel
  carregando: boolean
  erro: boolean
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  /** As classes por id (US-18): etiqueta no detalhe, nome na lista e busca (com a mãe, #79). */
  classes: ReadonlyMap<string, Classe>
  selecionado: Local | undefined
  /** Os prints do local aberto. */
  prints: EstadoDosPrints
  mudandoPosicao: boolean
  marcandoColetado: boolean
  aviso: Aviso | null
  /** A busca (US-11) e os filtros (US-12): a lista mostra só os resultados. */
  filtros: Filtros
  aoMudarFiltros: (filtros: Filtros) => void
  /** Tocar num item da lista abre o detalhe (RF-13) e centraliza o mapa nele (RF-34). */
  aoSelecionar: (id: string) => void
  aoMarcarColetado: (coletado: boolean) => void
  aoVoltar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
  aoExcluir: () => void
  aoSugerirMudanca: () => void
  aoRelatarProblema: () => void
  aoTentarDeNovo: () => void
  /**
   * No fim da lista (não no detalhe): "Sugestões" (US-22), "Na live (OBS)" (US-17) e "Seus
   * dados" (US-15).
   */
  rodape?: ReactNode
  /** Nas ações do detalhe: "Mostrar na live" (US-17). */
  acaoDaLive?: ReactNode
}

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/** O botão diz o que vai limpar: a busca, os filtros ou os dois. */
function textoDoLimpar(filtros: Filtros): string {
  const comBusca = normalizar(filtros.busca) !== ''
  const comFiltro = temFiltroDeTipoOuColetado(filtros)
  if (comBusca && comFiltro) return 'Limpar busca e filtros'
  return comFiltro ? 'Limpar filtros' : 'Limpar busca'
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
  papel,
  carregando,
  erro,
  locais,
  categorias,
  classes,
  selecionado,
  prints,
  mudandoPosicao,
  marcandoColetado,
  aviso,
  filtros,
  aoMudarFiltros,
  aoSelecionar,
  aoMarcarColetado,
  aoVoltar,
  aoEditar,
  aoMudarPosicao,
  aoExcluir,
  aoSugerirMudanca,
  aoRelatarProblema,
  aoTentarDeNovo,
  rodape,
  acaoDaLive,
}: Props): ReactNode {
  if (carregando) {
    return (
      <p className={estilos.aviso} role="status">
        Carregando os locais…
      </p>
    )
  }
  if (erro) {
    return (
      <div className={estilos.aviso} role="alert">
        <p>Não deu para carregar os locais.</p>
        <button type="button" className={estilos.botao} onClick={aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (selecionado) {
    const classe = selecionado.classe_id ? classes.get(selecionado.classe_id) : undefined
    return (
      <DetalheLocal
        local={selecionado}
        papel={papel}
        categoria={categorias.get(selecionado.categoria_id)}
        classe={classe}
        mae={maeDaClasse(classe, classes)}
        prints={prints}
        mudandoPosicao={mudandoPosicao}
        marcandoColetado={marcandoColetado}
        aviso={aviso}
        aoMarcarColetado={aoMarcarColetado}
        aoVoltar={aoVoltar}
        aoEditar={aoEditar}
        aoMudarPosicao={aoMudarPosicao}
        aoExcluir={aoExcluir}
        aoSugerirMudanca={aoSugerirMudanca}
        aoRelatarProblema={aoRelatarProblema}
        acaoDaLive={acaoDaLive}
      />
    )
  }
  // Lista (RF-30): a busca e os filtros no alto; depois os sem posição (US-08, primeiro, como
  // no protótipo) e os que estão no mapa, em ordem alfabética e com a contagem; só os
  // resultados (US-11, US-12). O aviso aqui é o "foi excluído".
  const filtrando = estaFiltrando(filtros)
  const resultados = filtrarLocais(locais, filtros, classes)
  const semPosicao = emOrdemDeNome(resultados.filter((local) => !temPosicao(local)))
  const noMapa = emOrdemDeNome(resultados.filter(temPosicao))

  const logado = papel !== 'visitante'
  const dicaDoVisitante = !logado && (
    <p className={estilos.suave}>Entre para marcar o que já pegou e sugerir locais.</p>
  )

  // Vazia ou não, a lista tem a mesma forma: o rodapé fica no mesmo lugar e não é montado de
  // novo (a janela de sugestões, aberta nele, continua aberta quando o primeiro local entra).
  const conteudo =
    locais.length === 0 ? (
      <p className={estilos.aviso}>
        {papel === 'admin'
          ? 'Nenhum local ainda. Use + Novo local e toque no mapa.'
          : papel === 'usuario'
            ? 'Nenhum local ainda. Use Sugerir local novo e toque no mapa.'
            : 'Nenhum local ainda.'}
      </p>
    ) : (
      <>
        {logado && <Progresso locais={locais} />}
        <CampoDeBusca
          valor={filtros.busca}
          aoMudar={(busca) => aoMudarFiltros({ ...filtros, busca })}
        />
        <FiltrosDaLista
          categorias={[...categorias.values()].sort((a, b) => a.ordem - b.ordem)}
          filtros={filtros}
          comNaoPegos={logado}
          aoMudar={aoMudarFiltros}
        />
        {/* Sempre na tela (vazio sem filtro): o leitor de tela anuncia cada resultado novo. */}
        <p className={estilos.resultadoDaBusca} role="status">
          {!filtrando
            ? ''
            : resultados.length === 0
              ? temFiltroDeTipoOuColetado(filtros)
                ? 'Nada com esses filtros.'
                : 'Nada com essa busca.'
              : `${plural(resultados.length, 'local encontrado', 'locais encontrados')}.`}
        </p>
        {filtrando && resultados.length === 0 && (
          <button
            type="button"
            className={estilos.botao}
            onClick={() => {
              aoMudarFiltros(SEM_FILTROS)
              focarBusca()
            }}
          >
            {textoDoLimpar(filtros)}
          </button>
        )}
        {semPosicao.length > 0 && (
          <ListaDeLocais
            titulo={`Sem posição no mapa (${semPosicao.length})`}
            locais={semPosicao}
            categorias={categorias}
            classes={classes}
            aoSelecionar={aoSelecionar}
          />
        )}
        {noMapa.length > 0 && (
          <ListaDeLocais
            titulo={plural(noMapa.length, 'local no mapa', 'locais no mapa')}
            locais={noMapa}
            categorias={categorias}
            classes={classes}
            aoSelecionar={aoSelecionar}
          />
        )}
        {!filtrando && noMapa.length === 0 && (
          <p className={estilos.aviso}>Nenhum local no mapa ainda.</p>
        )}
      </>
    )
  return (
    <div className={estilos.lista}>
      {aviso && <CaixaDeAviso aviso={aviso} />}
      {conteudo}
      {dicaDoVisitante}
      {rodape}
    </div>
  )
}
