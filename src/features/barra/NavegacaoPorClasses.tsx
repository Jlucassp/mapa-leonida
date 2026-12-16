import { useEffect, useMemo, useRef } from 'react'
import {
  alternarChaves,
  chaveDaCategoria,
  chaveDaClasse,
  chaveDoLocal,
  chavesDaCategoria,
  chavesDaClasse,
  filtrarLocais,
  visibilidade,
  type Filtros,
} from '../../lib/busca'
import { classesDaCategoria, subclassesDe, type Classe } from '../../lib/classes'
import type { Categoria, Local } from '../locais/api'
import { emOrdemDeNome, temPosicao } from '../locais/consultas'
import { IconeDoTipo } from '../locais/IconeDoTipo'
import { ListaDeLocais } from '../locais/ListaDeLocais'
import { iconeDoLocal } from '../locais/pino'
import { ColunaDeCategorias } from './ColunaDeCategorias'
import type { Vista, VistaDaCategoria } from './vista'
import estilos from './barra.module.css'

type Props = {
  vista: Vista
  aoMudarVista: (vista: Vista) => void
  /** Todos os locais (a busca não passa por aqui: com busca, a barra mostra os resultados). */
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  classes: ReadonlyMap<string, Classe>
  filtros: Filtros
  aoMudarFiltros: (filtros: Filtros) => void
  aoSelecionar: (id: string) => void
}

/** Uma linha de classe: tocar mostra ou esconde no mapa; o "›" abre o que tem dentro. */
type Linha = {
  /** A classe, ou `sem-classe`/`sem-subclasse`: o foco volta para o "›" desta linha. */
  id: string
  nome: string
  icone: string | undefined
  /** O título de seção da classe (`classes.grupo`; ex.: Roubos › "Alvos"). */
  grupo: string | null
  chaves: string[]
  quantos: number
  rotuloDoAbrir: string
  destino: VistaDaCategoria
}

type Voltar = { nome: string; destino: Vista; foco: string }

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

const FOCO_NO_TITULO = 'titulo'

/** Linhas em seções: um título sempre que o grupo muda; as sem grupo, sem título. */
function emSecoes(linhas: readonly Linha[]): { titulo: string | null; linhas: Linha[] }[] {
  const secoes: { titulo: string | null; linhas: Linha[] }[] = []
  for (const linha of linhas) {
    const ultima = secoes.at(-1)
    if (ultima && ultima.titulo === linha.grupo) ultima.linhas.push(linha)
    else secoes.push({ titulo: linha.grupo, linhas: [linha] })
  }
  return secoes
}

/**
 * O filtro por classe da barra lateral (US-23), como no mapa do jogo: a coluna de ícones das
 * categorias e, ao lado, as classes da categoria aberta, em linhas com o ícone de cada uma e
 * títulos de seção quando há. Tocar na linha mostra ou esconde a classe no mapa (com as
 * subclasses); o "›" abre as subclasses ou, sem subclasse, a lista dos locais da classe. No
 * alto, "Sem posição no mapa" leva aos locais que ainda não têm ponto (US-08).
 */
export function NavegacaoPorClasses({
  vista,
  aoMudarVista,
  locais,
  categorias,
  classes,
  filtros,
  aoMudarFiltros,
  aoSelecionar,
}: Props) {
  const raiz = useRef<HTMLDivElement>(null)
  // Ao trocar de vista, o botão tocado sai da tela: o foco vai para o título da vista nova
  // ou, ao voltar, para o "›" de onde se saiu.
  const focoPendente = useRef<string | null>(null)

  const ordenadas = useMemo(
    () => [...categorias.values()].sort((a, b) => a.ordem - b.ordem),
    [categorias],
  )
  const todasAsClasses = useMemo(() => [...classes.values()], [classes])
  // Com "Só o que ainda não encontrei", as contagens e as listas também ficam só com esses.
  const considerados = useMemo(
    () => (filtros.soNaoPegos ? locais.filter((local) => !local.coletado) : locais),
    [locais, filtros.soNaoPegos],
  )
  const porChave = useMemo(() => {
    const mapa = new Map<string, Local[]>()
    for (const local of considerados) {
      const chave = chaveDoLocal(local, classes)
      const lista = mapa.get(chave)
      if (lista) lista.push(local)
      else mapa.set(chave, [local])
    }
    return mapa
  }, [considerados, classes])
  const comAlgoAMostra = useMemo(
    () =>
      new Set(
        filtrarLocais(locais, { ...filtros, busca: '' }, classes)
          .filter(temPosicao)
          .map((local) => local.categoria_id),
      ),
    [locais, filtros, classes],
  )
  const semPosicao = considerados.filter((local) => !temPosicao(local))

  useEffect(() => {
    const foco = focoPendente.current
    focoPendente.current = null
    if (!foco || !raiz.current) return
    const alvo =
      foco === FOCO_NO_TITULO
        ? raiz.current.querySelector<HTMLElement>('[data-titulo-da-vista]')
        : [...raiz.current.querySelectorAll<HTMLElement>('[data-abrir]')].find(
            (botao) => botao.dataset['abrir'] === foco,
          )
    alvo?.focus()
  }, [vista])

  function irPara(destino: Vista, foco: string) {
    focoPendente.current = foco
    aoMudarVista(destino)
  }

  const quantosEm = (chaves: readonly string[]) =>
    chaves.reduce((total, chave) => total + (porChave.get(chave)?.length ?? 0), 0)

  const daVista: VistaDaCategoria = vista.tipo === 'semPosicao' ? vista.anterior : vista
  const categoria = categorias.get(daVista.categoriaId ?? '') ?? ordenadas[0]
  if (!categoria) return null

  if (vista.tipo === 'semPosicao') {
    return (
      <div ref={raiz} className={estilos.navegacao}>
        <CabecalhoDaVista
          titulo="Sem posição no mapa"
          voltar={{ nome: 'Categorias', destino: vista.anterior, foco: 'sem-posicao' }}
          aoVoltar={irPara}
        />
        <ListaDosLocais
          locais={semPosicao}
          categorias={categorias}
          classes={classes}
          vazio="Todos os locais têm posição no mapa."
          aoSelecionar={aoSelecionar}
        />
      </div>
    )
  }

  /** O conteúdo ao lado da coluna, conforme a vista. */
  function conteudo(categoria: Categoria, vista: VistaDaCategoria) {
    const nivel1 = classesDaCategoria(todasAsClasses, categoria.id)

    if (vista.tipo === 'subclasses') {
      const mae = classes.get(vista.classeId)
      if (mae) {
        const proprios = quantosEm([chaveDaClasse(mae.id)])
        const linhas: Linha[] = [
          ...(proprios > 0
            ? [
                {
                  id: 'sem-subclasse',
                  nome: 'Sem subclasse',
                  icone: iconeDoLocal(mae, categoria),
                  grupo: null,
                  chaves: [chaveDaClasse(mae.id)],
                  quantos: proprios,
                  rotuloDoAbrir: `Ver os locais de ${mae.nome} sem subclasse`,
                  destino: { tipo: 'locais', categoriaId: categoria.id, classeId: mae.id },
                } satisfies Linha,
              ]
            : []),
          ...subclassesDe(todasAsClasses, mae.id).map((filha): Linha => ({
            id: filha.id,
            nome: filha.nome,
            icone: iconeDoLocal(filha, categoria, mae),
            grupo: null,
            chaves: [chaveDaClasse(filha.id)],
            quantos: quantosEm([chaveDaClasse(filha.id)]),
            rotuloDoAbrir: `Ver os locais de ${filha.nome}`,
            destino: { tipo: 'locais', categoriaId: categoria.id, classeId: filha.id },
          })),
        ]
        return (
          <>
            <CabecalhoDaVista
              titulo={mae.nome}
              voltar={{
                nome: categoria.nome,
                destino: { tipo: 'categoria', categoriaId: categoria.id },
                foco: mae.id,
              }}
              aoVoltar={irPara}
              todas={chavesDaClasse(mae, todasAsClasses)}
              filtros={filtros}
              aoMudarFiltros={aoMudarFiltros}
            />
            <Linhas
              linhas={linhas}
              cor={categoria.cor}
              filtros={filtros}
              aoMudarFiltros={aoMudarFiltros}
              irPara={irPara}
            />
          </>
        )
      }
    }

    if (vista.tipo === 'locais') {
      const classe = vista.classeId ? classes.get(vista.classeId) : undefined
      if (!vista.classeId || classe) {
        const mae = classe?.pai_id ? classes.get(classe.pai_id) : undefined
        const temFilhas = classe !== undefined && subclassesDe(todasAsClasses, classe.id).length > 0
        const voltar: Voltar = mae
          ? {
              nome: mae.nome,
              destino: { tipo: 'subclasses', categoriaId: categoria.id, classeId: mae.id },
              foco: classe?.id ?? '',
            }
          : classe && temFilhas
            ? {
                nome: classe.nome,
                destino: { tipo: 'subclasses', categoriaId: categoria.id, classeId: classe.id },
                foco: 'sem-subclasse',
              }
            : {
                nome: categoria.nome,
                destino: { tipo: 'categoria', categoriaId: categoria.id },
                foco: classe?.id ?? 'sem-classe',
              }
        const chave = classe ? chaveDaClasse(classe.id) : chaveDaCategoria(categoria.id)
        return (
          <>
            <CabecalhoDaVista
              titulo={!classe ? 'Sem classe' : temFilhas ? 'Sem subclasse' : classe.nome}
              voltar={voltar}
              aoVoltar={irPara}
              todas={[chave]}
              filtros={filtros}
              aoMudarFiltros={aoMudarFiltros}
            />
            <ListaDosLocais
              locais={porChave.get(chave) ?? []}
              categorias={categorias}
              classes={classes}
              vazio={
                filtros.soNaoPegos ? 'Nada aqui que falte encontrar.' : 'Nenhum local aqui ainda.'
              }
              aoSelecionar={aoSelecionar}
            />
          </>
        )
      }
    }

    // As classes da categoria (ou, se ela não tem classes, os locais dela).
    const todas = chavesDaCategoria(categoria.id, todasAsClasses)
    if (nivel1.length === 0) {
      return (
        <>
          <CabecalhoDaVista
            titulo={categoria.nome}
            todas={todas}
            filtros={filtros}
            aoMudarFiltros={aoMudarFiltros}
            aoVoltar={irPara}
          />
          <ListaDosLocais
            locais={porChave.get(chaveDaCategoria(categoria.id)) ?? []}
            categorias={categorias}
            classes={classes}
            vazio={
              filtros.soNaoPegos
                ? 'Nada aqui que falte encontrar.'
                : `Nenhum local em ${categoria.nome} ainda.`
            }
            aoSelecionar={aoSelecionar}
          />
        </>
      )
    }
    const semClasse = quantosEm([chaveDaCategoria(categoria.id)])
    const linhas: Linha[] = [
      ...(semClasse > 0
        ? [
            {
              id: 'sem-classe',
              nome: 'Sem classe',
              icone: iconeDoLocal(undefined, categoria),
              grupo: null,
              chaves: [chaveDaCategoria(categoria.id)],
              quantos: semClasse,
              rotuloDoAbrir: `Ver os locais de ${categoria.nome} sem classe`,
              destino: { tipo: 'locais', categoriaId: categoria.id, classeId: null },
            } satisfies Linha,
          ]
        : []),
      ...nivel1.map((classe): Linha => {
        const chaves = chavesDaClasse(classe, todasAsClasses)
        const temFilhas = chaves.length > 1
        return {
          id: classe.id,
          nome: classe.nome,
          icone: iconeDoLocal(classe, categoria),
          grupo: classe.grupo,
          chaves,
          quantos: quantosEm(chaves),
          rotuloDoAbrir: temFilhas
            ? `Ver as subclasses de ${classe.nome}`
            : `Ver os locais de ${classe.nome}`,
          destino: temFilhas
            ? { tipo: 'subclasses', categoriaId: categoria.id, classeId: classe.id }
            : { tipo: 'locais', categoriaId: categoria.id, classeId: classe.id },
        }
      }),
    ]
    return (
      <>
        <CabecalhoDaVista
          titulo={categoria.nome}
          todas={todas}
          filtros={filtros}
          aoMudarFiltros={aoMudarFiltros}
          aoVoltar={irPara}
        />
        <Linhas
          linhas={linhas}
          cor={categoria.cor}
          filtros={filtros}
          aoMudarFiltros={aoMudarFiltros}
          irPara={irPara}
        />
      </>
    )
  }

  return (
    <div ref={raiz} className={estilos.navegacao}>
      {semPosicao.length > 0 && (
        <button
          type="button"
          className={estilos.semPosicao}
          data-abrir="sem-posicao"
          onClick={() => irPara({ tipo: 'semPosicao', anterior: daVista }, FOCO_NO_TITULO)}
        >
          Sem posição no mapa ({semPosicao.length})<span aria-hidden="true">›</span>
        </button>
      )}
      <div className={estilos.corpo}>
        <ColunaDeCategorias
          categorias={ordenadas}
          aberta={categoria.id}
          comAlgoAMostra={comAlgoAMostra}
          aoAbrir={(id) => aoMudarVista({ tipo: 'categoria', categoriaId: id })}
        />
        <div className={estilos.conteudo}>{conteudo(categoria, daVista)}</div>
      </div>
    </div>
  )
}

/** "← Roubos", o título da vista e "Esconder todos"/"Mostrar todos". */
function CabecalhoDaVista({
  titulo,
  voltar,
  aoVoltar,
  todas,
  filtros,
  aoMudarFiltros,
}: {
  titulo: string
  voltar?: Voltar
  aoVoltar: (destino: Vista, foco: string) => void
  todas?: readonly string[]
  filtros?: Filtros
  aoMudarFiltros?: (filtros: Filtros) => void
}) {
  return (
    <>
      {voltar && (
        <button
          type="button"
          className={estilos.voltar}
          aria-label={`Voltar para ${voltar.nome}`}
          onClick={() => aoVoltar(voltar.destino, voltar.foco)}
        >
          <span aria-hidden="true">←</span> {voltar.nome}
        </button>
      )}
      <div className={estilos.cabecalhoDaVista}>
        <h2 className={estilos.tituloDaVista} tabIndex={-1} data-titulo-da-vista="">
          {titulo}
        </h2>
        {todas && filtros && aoMudarFiltros && (
          <button
            type="button"
            className={estilos.todos}
            onClick={() =>
              aoMudarFiltros({ ...filtros, ocultos: alternarChaves(filtros.ocultos, todas) })
            }
          >
            {visibilidade(filtros.ocultos, todas) === 'todas' ? 'Esconder todos' : 'Mostrar todos'}
          </button>
        )}
      </div>
    </>
  )
}

/** As linhas, em seções com título (em maiúsculas, fonte condensada) quando há grupo. */
function Linhas({
  linhas,
  cor,
  filtros,
  aoMudarFiltros,
  irPara,
}: {
  linhas: readonly Linha[]
  /** A cor da categoria: pinta o círculo dos ícones (como no pino). */
  cor: string | undefined
  filtros: Filtros
  aoMudarFiltros: (filtros: Filtros) => void
  irPara: (destino: Vista, foco: string) => void
}) {
  return emSecoes(linhas).map((secao) => (
    <div key={secao.titulo ?? `sem-titulo-${secao.linhas[0]?.id ?? ''}`} className={estilos.secao}>
      {secao.titulo && <h3 className={estilos.tituloDaSecao}>{secao.titulo}</h3>}
      <ul className={estilos.linhas}>
        {secao.linhas.map((linha) => {
          const estado = visibilidade(filtros.ocultos, linha.chaves)
          return (
            <li key={linha.id} className={estilos.linha}>
              <button
                type="button"
                className={estilos.alternar}
                aria-pressed={estado === 'todas' ? true : estado === 'nenhuma' ? false : 'mixed'}
                onClick={() =>
                  aoMudarFiltros({
                    ...filtros,
                    ocultos: alternarChaves(filtros.ocultos, linha.chaves),
                  })
                }
              >
                <IconeDoTipo className={estilos.iconeDaLinha} icone={linha.icone} cor={cor} />
                <span className={estilos.nomeDaLinha}>{linha.nome}</span>
              </button>
              <span className={estilos.quantos}>
                <span aria-hidden="true">{linha.quantos}</span>
                <span className={estilos.soParaLeitor}>
                  {plural(linha.quantos, 'local', 'locais')}
                </span>
              </span>
              <button
                type="button"
                className={estilos.abrir}
                aria-label={linha.rotuloDoAbrir}
                data-abrir={linha.id}
                onClick={() => irPara(linha.destino, FOCO_NO_TITULO)}
              >
                <span aria-hidden="true">›</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  ))
}

/** Os locais de uma classe (ou os sem posição): os sem posição primeiro, depois os do mapa. */
function ListaDosLocais({
  locais,
  categorias,
  classes,
  vazio,
  aoSelecionar,
}: {
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  classes: ReadonlyMap<string, Classe>
  vazio: string
  aoSelecionar: (id: string) => void
}) {
  if (locais.length === 0) return <p className={estilos.vazio}>{vazio}</p>
  const semPosicao = emOrdemDeNome(locais.filter((local) => !temPosicao(local)))
  const noMapa = emOrdemDeNome(locais.filter(temPosicao))
  return (
    <>
      {semPosicao.length > 0 && (
        <ListaDeLocais
          titulo={`Sem posição no mapa (${semPosicao.length})`}
          nivel={3}
          locais={semPosicao}
          categorias={categorias}
          classes={classes}
          aoSelecionar={aoSelecionar}
        />
      )}
      {noMapa.length > 0 && (
        <ListaDeLocais
          titulo={plural(noMapa.length, 'local no mapa', 'locais no mapa')}
          nivel={3}
          locais={noMapa}
          categorias={categorias}
          classes={classes}
          aoSelecionar={aoSelecionar}
        />
      )}
    </>
  )
}
