import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { Classe } from '../../lib/classes'
import estilosJanela from '../../styles/janela.module.css'
import type { Categoria, Local } from '../locais/api'
import { CaixaDeAviso, type Aviso } from '../locais/CaixaDeAviso'
import { mensagemDosPrints } from '../prints/api'
import {
  usePrintsSugeridos,
  useAprovarSugestao,
  useRecusarSugestao,
  useResolverProblema,
} from './consultas'
import {
  camposEmTexto,
  dataDaSugestao,
  diferencas,
  lerDados,
  nomeDaSugestao,
  rotuloDaSituacao,
  ROTULO_DO_TIPO,
  tipoDa,
  type Sugestao,
} from './dados'
import estilos from './sugestoes.module.css'

type Props = {
  /** O admin revisa e decide; o usuário padrão só vê as dele e a situação de cada uma. */
  papel: 'admin' | 'usuario'
  sugestoes: readonly Sugestao[]
  carregando: boolean
  erro: boolean
  locais: ReadonlyMap<string, Local>
  categorias: ReadonlyMap<string, Categoria>
  classes: ReadonlyMap<string, Classe>
  /** "Ajustar e aprovar": abre o formulário do local com a sugestão (fecha esta janela). */
  aoAjustar: (sugestao: Sugestao) => void
  aoFechar: () => void
}

const ERRO_NA_ACAO = 'Não deu agora. Confira a internet e tente de novo.'

/**
 * "Sugestões" (US-22). Para o admin: as que aguardam, cada uma com o que veio (local novo),
 * o antes e o depois de cada campo (mudança) ou o relato (problema), e Aprovar, Ajustar e
 * aprovar, Recusar ou Marcar como resolvido. Para o usuário padrão: as dele, com a situação.
 */
export function JanelaDeSugestoes(props: Props) {
  const { papel, aoFechar } = props
  const janela = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [abertaId, setAbertaId] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [ocupada, setOcupada] = useState(false)

  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  const aberta =
    papel === 'admin' ? props.sugestoes.find((item) => item.id === abertaId) : undefined

  return (
    <dialog
      ref={janela}
      className={`${estilosJanela.janela} ${estilosJanela.janelaLarga}`}
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        if (!ocupada) aoFechar()
      }}
    >
      <div className={estilosJanela.conteudo}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={`${id}-titulo`}>{papel === 'admin' ? 'Sugestões' : 'Suas sugestões'}</h2>
          <button
            type="button"
            className={estilosJanela.fechar}
            aria-label="Fechar"
            disabled={ocupada}
            onClick={aoFechar}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {aberta ? (
          <Revisar
            {...props}
            sugestao={aberta}
            ocupada={ocupada}
            aoOcupar={setOcupada}
            aoVoltar={(resultado) => {
              setAbertaId(null)
              setAviso(resultado)
            }}
          />
        ) : (
          <>
            {aviso && <CaixaDeAviso aviso={aviso} />}
            <Lista
              {...props}
              aoAbrir={(sugestao) => {
                setAviso(null)
                setAbertaId(sugestao.id)
              }}
            />
          </>
        )}
      </div>
    </dialog>
  )
}

function Lista({
  papel,
  sugestoes,
  carregando,
  erro,
  locais,
  aoAbrir,
}: Props & { aoAbrir: (sugestao: Sugestao) => void }) {
  if (carregando) return <p role="status">Carregando as sugestões…</p>
  if (erro) {
    return (
      <p className={estilosJanela.alerta} role="alert">
        Não deu para carregar as sugestões. Confira a internet e abra de novo.
      </p>
    )
  }

  const aguardando = sugestoes.filter((sugestao) => sugestao.situacao === 'aguardando')
  const decididas = sugestoes.filter((sugestao) => sugestao.situacao !== 'aguardando')
  const titulo = (sugestao: Sugestao) =>
    `${ROTULO_DO_TIPO[tipoDa(sugestao)]}: ${nomeDaSugestao(sugestao, locais)}`

  if (papel === 'usuario') {
    return (
      <>
        <p className={estilosJanela.texto}>
          Elas só aparecem no mapa depois que o admin aprovar. Uma sugestão recusada sai desta
          lista.
        </p>
        {sugestoes.length === 0 ? (
          <p className={estilosJanela.texto}>Você ainda não mandou nenhuma sugestão.</p>
        ) : (
          <ul className={estilos.lista} aria-label="Suas sugestões">
            {sugestoes.map((sugestao) => (
              <li key={sugestao.id} className={estilos.item}>
                <strong>{titulo(sugestao)}</strong>
                <small>
                  {rotuloDaSituacao(sugestao)} · enviada em {dataDaSugestao(sugestao)}
                </small>
              </li>
            ))}
          </ul>
        )}
      </>
    )
  }

  return (
    <>
      <h3 className={estilos.subtitulo}>Aguardando ({aguardando.length})</h3>
      {aguardando.length === 0 ? (
        <p className={estilosJanela.texto}>Nenhuma sugestão aguardando.</p>
      ) : (
        <ul className={estilos.lista} aria-label="Sugestões aguardando">
          {aguardando.map((sugestao) => (
            <li key={sugestao.id}>
              <button type="button" className={estilos.item} onClick={() => aoAbrir(sugestao)}>
                <strong>{titulo(sugestao)}</strong>
                <small>Enviada em {dataDaSugestao(sugestao)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {decididas.length > 0 && (
        <details className={estilos.decididas}>
          <summary>Já decididas ({decididas.length})</summary>
          <ul className={estilos.lista} aria-label="Sugestões já decididas">
            {decididas.map((sugestao) => (
              <li key={sugestao.id} className={estilos.item}>
                <strong>{titulo(sugestao)}</strong>
                <small>
                  {rotuloDaSituacao(sugestao)} · enviada em {dataDaSugestao(sugestao)}
                </small>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

type PropsDaRevisao = Props & {
  sugestao: Sugestao
  ocupada: boolean
  aoOcupar: (ocupada: boolean) => void
  /** Volta para a lista, com o resultado (ou nada, em "← Voltar à lista"). */
  aoVoltar: (resultado: Aviso | null) => void
}

function Revisar({
  sugestao,
  locais,
  categorias,
  classes,
  ocupada,
  aoOcupar,
  aoVoltar,
  aoAjustar,
}: PropsDaRevisao) {
  const titulo = useRef<HTMLHeadingElement>(null)
  const prints = usePrintsSugeridos(sugestao.tipo === 'problema' ? undefined : sugestao.id)
  const aprovar = useAprovarSugestao()
  const recusar = useRecusarSugestao()
  const resolver = useResolverProblema()
  const [confirmandoRecusa, setConfirmandoRecusa] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // Abriu: o foco vai para o título (o leitor de tela anuncia qual sugestão é).
  useLayoutEffect(() => {
    titulo.current?.focus()
  }, [])

  const tipo = tipoDa(sugestao)
  const dados = tipo === 'problema' ? null : lerDados(sugestao)
  const local = sugestao.local_id ? locais.get(sugestao.local_id) : undefined
  const nome = nomeDaSugestao(sugestao, locais)
  const nomes = { categorias, classes }

  async function agir(acao: () => Promise<Aviso>) {
    if (ocupada) return
    aoOcupar(true)
    setErro(null)
    try {
      aoVoltar(await acao())
    } catch {
      setErro(ERRO_NA_ACAO)
    } finally {
      aoOcupar(false)
    }
  }

  const aprovarDireto = () =>
    agir(async () => {
      if (!dados) throw new Error('Sugestão sem dados')
      const { local: aprovado, falhasDosPrints } = await aprovar.mutateAsync({ sugestao, dados })
      const falha = mensagemDosPrints({ falhasAoEnviar: falhasDosPrints, falhasAoRemover: 0 })
      return falha
        ? { texto: falha, erro: true }
        : { texto: `Aprovada: “${aprovado.nome}” está no mapa.`, erro: false }
    })

  return (
    <div className={estilosJanela.conteudo}>
      <button
        type="button"
        className={`${estilosJanela.secundario} ${estilos.voltar}`}
        disabled={ocupada}
        onClick={() => aoVoltar(null)}
      >
        ← Voltar à lista
      </button>

      <h3 ref={titulo} tabIndex={-1} className={estilos.subtitulo}>
        {ROTULO_DO_TIPO[tipo]}: {nome}
      </h3>
      <p className={estilos.rotulo}>Enviada em {dataDaSugestao(sugestao)}</p>

      {tipo === 'problema' && <p className={estilos.relato}>{sugestao.texto}</p>}

      {tipo !== 'problema' && !dados && (
        <p className={estilosJanela.alerta} role="alert">
          Esta sugestão veio num formato que o app não lê. Só dá para recusar.
        </p>
      )}

      {tipo === 'novo' && dados && (
        <dl className={estilos.campos} aria-label="O que veio na sugestão">
          {camposEmTexto(dados, nomes).map(({ campo, valor }) => (
            <div key={campo}>
              <dt>{campo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
          <div>
            <dt>Posição</dt>
            <dd>
              {dados.x != null && dados.y != null ? 'No ponto escolhido no mapa' : 'Sem posição'}
            </dd>
          </div>
        </dl>
      )}

      {tipo === 'mudanca' && dados && local && (
        <dl className={estilos.campos} aria-label="Antes e depois">
          {diferencas(local, dados, nomes).map(({ campo, antes, depois, mudou }) => (
            <div key={campo} className={mudou ? estilos.mudou : estilos.igual}>
              <dt>
                {campo}
                {mudou ? ' (muda)' : ''}
              </dt>
              {mudou ? (
                <>
                  <dd>
                    <span className={estilos.rotulo}>Antes: </span>
                    {antes}
                  </dd>
                  <dd>
                    <span className={estilos.rotulo}>Depois: </span>
                    {depois}
                  </dd>
                </>
              ) : (
                <dd>{antes}</dd>
              )}
            </div>
          ))}
        </dl>
      )}

      {tipo !== 'problema' && (prints.data?.length ?? 0) > 0 && (
        <section aria-label={tipo === 'mudanca' ? 'Prints novos' : 'Prints'}>
          <p className={estilos.rotulo}>
            {tipo === 'mudanca' ? 'Prints novos (entram no local ao aprovar)' : 'Prints'}
          </p>
          <ul className={estilos.miniaturas}>
            {prints.data?.map((print, indice) =>
              print.url ? (
                <li key={print.id}>
                  <img src={print.url} alt={`Print ${indice + 1} da sugestão`} />
                </li>
              ) : null,
            )}
          </ul>
        </section>
      )}

      {erro && (
        <p className={estilosJanela.alerta} role="alert">
          {erro}
        </p>
      )}

      {confirmandoRecusa ? (
        <div className={estilosJanela.conteudo}>
          <p className={estilosJanela.texto}>
            Recusar apaga a sugestão{tipo === 'problema' ? '' : ' e os prints dela'}. Não dá para
            desfazer.
          </p>
          <div className={estilosJanela.botoes}>
            <button
              type="button"
              className={estilosJanela.primario}
              aria-disabled={ocupada}
              onClick={() =>
                void agir(async () => {
                  await recusar.mutateAsync(sugestao)
                  return { texto: 'Sugestão recusada e apagada.', erro: false }
                })
              }
            >
              {ocupada ? 'Recusando…' : 'Recusar e apagar'}
            </button>
            <button
              type="button"
              className={estilosJanela.secundario}
              disabled={ocupada}
              onClick={() => setConfirmandoRecusa(false)}
            >
              Manter
            </button>
          </div>
        </div>
      ) : (
        <div className={estilosJanela.botoes}>
          {tipo === 'problema' ? (
            <button
              type="button"
              className={estilosJanela.primario}
              aria-disabled={ocupada}
              onClick={() =>
                void agir(async () => {
                  await resolver.mutateAsync(sugestao)
                  return { texto: 'Problema marcado como resolvido.', erro: false }
                })
              }
            >
              {ocupada ? 'Salvando…' : 'Marcar como resolvido'}
            </button>
          ) : (
            dados &&
            (tipo === 'novo' || local) && (
              <>
                <button
                  type="button"
                  className={estilosJanela.primario}
                  aria-disabled={ocupada}
                  onClick={() => void aprovarDireto()}
                >
                  {ocupada ? 'Aprovando…' : 'Aprovar'}
                </button>
                <button
                  type="button"
                  className={estilosJanela.secundario}
                  disabled={ocupada}
                  onClick={() => aoAjustar(sugestao)}
                >
                  Ajustar e aprovar
                </button>
              </>
            )
          )}
          <button
            type="button"
            className={estilosJanela.secundario}
            disabled={ocupada}
            onClick={() => setConfirmandoRecusa(true)}
          >
            Recusar
          </button>
        </div>
      )}
    </div>
  )
}
