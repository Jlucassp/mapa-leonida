import {
  estaFiltrando,
  filtrarLocais,
  normalizar,
  SEM_FILTROS,
  temFiltroDeClasseOuColetado,
  type Filtros,
} from '../../lib/busca'
import type { Classe } from '../../lib/classes'
import { NavegacaoPorClasses } from '../barra/NavegacaoPorClasses'
import type { Vista } from '../barra/vista'
import type { Papel } from '../conta/papel'
import { CampoDeBusca } from '../filtros/CampoDeBusca'
import { focarBusca } from '../filtros/foco'
import type { Categoria, Local } from './api'
import { emOrdemDeNome, temPosicao } from './consultas'
import { ListaDeLocais } from './ListaDeLocais'
import { Progresso } from './Progresso'
import estilos from './locais.module.css'
import estilosDosFiltros from '../filtros/filtros.module.css'

type Props = {
  /** O mapa é aberto (US-22): todos veem a lista; o papel decide as ações e o "já peguei". */
  papel: Papel
  carregando: boolean
  erro: boolean
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  /** As classes por id (US-18): nome na lista e busca (com a mãe, #79). */
  classes: ReadonlyMap<string, Classe>
  /** A busca (US-11) e os filtros (US-12, por classe desde a US-23). */
  filtros: Filtros
  aoMudarFiltros: (filtros: Filtros) => void
  /** O que aparece ao lado da coluna de ícones (US-23): categoria, subclasses, locais… */
  vista: Vista
  aoMudarVista: (vista: Vista) => void
  /** Tocar num item da lista abre o cartão do local (RF-13) e o mapa voa até ele (RF-34). */
  aoSelecionar: (id: string) => void
  aoTentarDeNovo: () => void
}

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/** O botão diz o que vai limpar: a busca, os filtros ou os dois. */
function textoDoLimpar(filtros: Filtros): string {
  const comBusca = normalizar(filtros.busca) !== ''
  const comFiltro = temFiltroDeClasseOuColetado(filtros)
  if (comBusca && comFiltro) return 'Limpar busca e filtros'
  return comFiltro ? 'Limpar filtros' : 'Limpar busca'
}

/**
 * O miolo da barra lateral (US-23), entre o título e o rodapé: carregando, erro ou a lista
 * (busca, progresso e o filtro por classe). O local aberto fica no cartão, no mapa (US-24).
 * Estados de docs/05-ux.md.
 */
export function PainelLocais({
  papel,
  carregando,
  erro,
  locais,
  categorias,
  classes,
  filtros,
  aoMudarFiltros,
  vista,
  aoMudarVista,
  aoSelecionar,
  aoTentarDeNovo,
}: Props) {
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
  // Lista: a busca e o progresso no alto (US-23). Com busca, os resultados (US-11), os sem posição
  // primeiro (US-08) e depois os do mapa, em ordem alfabética e com a contagem; sem busca, a
  // coluna de ícones e as classes da categoria aberta (US-23).
  const logado = papel !== 'visitante'
  const buscando = normalizar(filtros.busca) !== ''
  const resultados = buscando ? filtrarLocais(locais, filtros, classes) : []
  const semPosicao = emOrdemDeNome(resultados.filter((local) => !temPosicao(local)))
  const noMapa = emOrdemDeNome(resultados.filter(temPosicao))

  return (
    <div className={estilos.lista}>
      {locais.length === 0 ? (
        <p className={estilos.aviso}>
          {papel === 'admin'
            ? 'Nenhum local ainda. Use + Novo local e toque no mapa.'
            : papel === 'usuario'
              ? 'Nenhum local ainda. Use Sugerir local novo e toque no mapa.'
              : 'Nenhum local ainda.'}
        </p>
      ) : (
        <>
          <CampoDeBusca
            valor={filtros.busca}
            aoMudar={(busca) => aoMudarFiltros({ ...filtros, busca })}
          />
          {logado && <Progresso locais={locais} />}
          {logado && (
            <label className={estilosDosFiltros.soNaoPegos}>
              <input
                type="checkbox"
                checked={filtros.soNaoPegos}
                onChange={(evento) =>
                  aoMudarFiltros({ ...filtros, soNaoPegos: evento.target.checked })
                }
              />
              Só o que ainda não encontrei
            </label>
          )}
          {/* Sempre na tela (vazio sem busca): o leitor de tela anuncia cada resultado novo. */}
          <p className={estilos.resultadoDaBusca} role="status">
            {!buscando
              ? ''
              : resultados.length === 0
                ? temFiltroDeClasseOuColetado(filtros)
                  ? 'Nada com esses filtros.'
                  : 'Nada com essa busca.'
                : `${plural(resultados.length, 'local encontrado', 'locais encontrados')}.`}
          </p>
          {!buscando ? (
            <NavegacaoPorClasses
              vista={vista}
              aoMudarVista={aoMudarVista}
              locais={locais}
              categorias={categorias}
              classes={classes}
              filtros={filtros}
              aoMudarFiltros={aoMudarFiltros}
              aoSelecionar={aoSelecionar}
            />
          ) : (
            <>
              {resultados.length === 0 && estaFiltrando(filtros) && (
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
            </>
          )}
        </>
      )}
    </div>
  )
}
