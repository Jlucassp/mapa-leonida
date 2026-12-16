import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { filtrarLocais, SEM_FILTROS, type Filtros } from '../lib/busca'
import type { PontoNormalizado } from '../lib/coordenadas'
import { camposDoLocal, paraNovoLocal, paraOBanco, type DadosDoLocal } from '../lib/validacao'
import { BotaoConta } from '../features/conta/BotaoConta'
import { useSessao } from '../features/conta/sessao'
import type { Local } from '../features/locais/api'
import type { Aviso } from '../features/locais/CaixaDeAviso'
import { CamadaPinos } from '../features/locais/CamadaPinos'
import { ConfirmarExclusao } from '../features/locais/ConfirmarExclusao'
import {
  regioesUsadas,
  trocarNaLista,
  useAtualizarLocal,
  useCategorias,
  useClasses,
  useCriarLocal,
  useExcluirLocal,
  useLocais,
  temPosicao,
} from '../features/locais/consultas'
import { FormularioLocal, type AoProgresso } from '../features/locais/FormularioLocal'
import { PainelLocais } from '../features/locais/PainelLocais'
import { focarLocal } from '../features/locais/pino'
import { SecaoDeDados } from '../features/dados/SecaoDeDados'
import { BotaoDaLive } from '../features/obs/BotaoDaLive'
import { SecaoDaLive } from '../features/obs/SecaoDaLive'
import { focarBusca } from '../features/filtros/foco'
import { focarMapa } from '../features/mapa/foco'
import { mensagemDosPrints, type MudancasDosPrints } from '../features/prints/api'
import { usePrints, useSincronizarPrints } from '../features/prints/consultas'
import { MapaLeonida } from '../features/mapa/MapaLeonida'
import estilos from './App.module.css'

const ERRO_AO_SALVAR = 'Não deu para salvar agora. Confira a internet e tente de novo.'
const ERRO_NO_COLETADO: Aviso = { texto: ERRO_AO_SALVAR, erro: true }
const ERRO_AO_EXCLUIR = 'Não deu para excluir agora. Confira a internet e tente de novo.'
const POSICAO_SALVA: Aviso = { texto: 'Posição atualizada.', erro: false }
const POSICIONADO: Aviso = { texto: 'Local posicionado no mapa.', erro: false }
const ERRO_NA_POSICAO: Aviso = {
  texto: 'Não deu para mudar a posição. Confira a internet e tente de novo.',
  erro: true,
}

/** O toque no mapa é para um local novo ou para a nova posição do local aberto. */
type Escolha = 'novo' | 'mover'
/** Local novo com o ponto tocado, ou sem posição (US-08: "Cadastrar sem posição"). */
type Formulario = { tipo: 'novo'; ponto: PontoNormalizado | null } | { tipo: 'editar'; id: string }

/** Quem está digitando num campo não quer que "N" vire atalho. */
function estaDigitando(alvo: EventTarget | null): boolean {
  return (
    alvo instanceof HTMLElement &&
    (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))
  )
}

/**
 * A tela do app: barra superior, mapa com os pinos, painel e o formulário do local.
 * Estados de docs/05-ux.md: Lista → EscolhendoPonto (Esc volta) → Formulário → Detalhe;
 * Lista → Detalhe tocando num pino; Detalhe → Formulário (Editar) ou → EscolhendoPonto
 * (Mudar posição) → Detalhe; Detalhe → ConfirmarExclusao → Lista (Excluir) ou Detalhe (Manter).
 * A busca (US-11) e os filtros (US-12) limitam a lista e os pinos; escolher na lista
 * centraliza o mapa (RF-34).
 */
export function TelaPrincipal() {
  const sessao = useSessao()
  const locais = useLocais()
  const categorias = useCategorias()
  const classes = useClasses()
  const criarLocal = useCriarLocal()
  const atualizarLocal = useAtualizarLocal()
  const excluirLocal = useExcluirLocal()
  const sincronizarPrints = useSincronizarPrints()

  const [escolha, setEscolha] = useState<Escolha | null>(null)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
  const [centralizarEm, setCentralizarEm] = useState<PontoNormalizado | null>(null)
  // De onde o detalhe foi aberto: "← Voltar" devolve o foco para lá.
  const abertoPor = useRef<'pino' | 'lista'>('pino')
  const botaoNovoLocal = useRef<HTMLButtonElement>(null)
  // "Já peguei" pedido e ainda não confirmado: vale na tela desde o clique (a caixa não
  // pisca de volta enquanto a atualização otimista do cache não chega).
  const [coletadoPendente, setColetadoPendente] = useState<{
    id: string
    coletado: boolean
  } | null>(null)

  const listaDeLocais = useMemo(() => {
    const lista = locais.data ?? []
    return coletadoPendente
      ? trocarNaLista(lista, coletadoPendente.id, { coletado: coletadoPendente.coletado })
      : lista
  }, [locais.data, coletadoPendente])
  const marcandoColetado = coletadoPendente !== null
  const porCategoria = useMemo(
    () => new Map((categorias.data ?? []).map((categoria) => [categoria.id, categoria])),
    [categorias.data],
  )
  const porClasse = useMemo(
    () => new Map((classes.data ?? []).map((classe) => [classe.id, classe])),
    [classes.data],
  )
  // Ao sair, tudo isto se desfaz sozinho: sem usuário não há tipos nem locais.
  const podeCriar = sessao.usuario !== null && categorias.isSuccess
  const selecionado = listaDeLocais.find((local) => local.id === selecionadoId)
  // O mapa mostra só o que passa pela busca e pelos filtros, e sempre o local aberto
  // (US-11, US-12).
  const pinosVisiveis = useMemo(() => {
    const resultados = filtrarLocais(listaDeLocais, filtros, porClasse)
    return selecionado && !resultados.includes(selecionado)
      ? [...resultados, selecionado]
      : resultados
  }, [listaDeLocais, filtros, porClasse, selecionado])
  const printsDoSelecionado = usePrints(selecionado?.id)
  const escolhaAtiva = !podeCriar || (escolha === 'mover' && !selecionado) ? null : escolha
  const escolhendoPonto = escolhaAtiva !== null
  const emEdicao =
    formulario?.tipo === 'editar'
      ? listaDeLocais.find((local) => local.id === formulario.id)
      : undefined
  const formularioAberto = podeCriar && (formulario?.tipo === 'novo' || emEdicao !== undefined)

  // Atalhos (docs/05-ux.md): N = novo local; / = buscar; Esc = cancelar a escolha do ponto.
  // `useEffectEvent`: o ouvinte é um só e sempre vê o estado de agora.
  const aoTeclar = useEffectEvent((evento: KeyboardEvent) => {
    if (evento.key === 'Escape' && escolhendoPonto) {
      setEscolha(null)
      return
    }
    const semModificador = !evento.ctrlKey && !evento.metaKey && !evento.altKey
    const livre =
      semModificador && !estaDigitando(evento.target) && !document.querySelector('dialog[open]')
    if (!livre) return
    if (evento.key.toLowerCase() === 'n' && podeCriar && !escolhendoPonto && !formularioAberto) {
      evento.preventDefault()
      setEscolha('novo')
    }
    if (evento.key === '/' && sessao.usuario !== null) {
      evento.preventDefault()
      if (selecionadoId) fecharDetalhe() // a busca fica na lista
      focarBusca()
    }
  })
  useEffect(() => {
    function ouvinte(evento: KeyboardEvent) {
      aoTeclar(evento)
    }
    document.addEventListener('keydown', ouvinte)
    return () => document.removeEventListener('keydown', ouvinte)
  }, [])

  /** Pelo pino: abre o detalhe (o pino já está à vista). */
  function selecionar(id: string) {
    if (escolhendoPonto) return // escolhendo o ponto, o toque é para o mapa
    abertoPor.current = 'pino'
    setSelecionadoId(id)
    setAviso(null)
    setConfirmandoExclusao(false)
  }

  /** Pela lista: abre o detalhe e o mapa centraliza e aproxima no local (RF-34). */
  function selecionarDaLista(id: string) {
    if (escolhendoPonto) return
    selecionar(id)
    abertoPor.current = 'lista'
    const local = listaDeLocais.find((item) => item.id === id)
    if (local && local.x !== null && local.y !== null) setCentralizarEm({ x: local.x, y: local.y })
  }

  /** Fecha o detalhe já (flushSync): a lista precisa existir para receber o foco. */
  function fecharDetalhe() {
    flushSync(() => {
      setSelecionadoId(null)
      setAviso(null)
      setConfirmandoExclusao(false)
      setEscolha((antes) => (antes === 'mover' ? null : antes))
    })
  }

  function voltar() {
    const id = selecionadoId
    fecharDetalhe()
    if (id) focarLocal(id, abertoPor.current) // volta para o pino (ou item) de onde saiu
  }

  /**
   * Fecha o formulário sem salvar (já, com flushSync: com a janela aberta, o resto da página
   * não recebe o foco). O navegador devolve o foco a quem a abriu: o botão Editar, o mapa.
   * No local novo sem posição, quem abriu ("Cadastrar sem posição") já sumiu, e o foco iria
   * para o começo da página: ele volta para "+ Novo local", onde o cadastro começou.
   */
  function cancelarFormulario() {
    const eraNovo = formulario?.tipo === 'novo'
    flushSync(() => setFormulario(null))
    const perdido = document.activeElement === null || document.activeElement === document.body
    if (eraNovo && perdido) botaoNovoLocal.current?.focus()
  }

  function alternarEscolha(qual: Escolha) {
    setEscolha((antes) => (antes === qual ? null : qual))
    setAviso(null)
  }

  function aoEscolherPonto(ponto: PontoNormalizado) {
    setEscolha(null)
    if (escolhaAtiva === 'novo') {
      setFormulario({ tipo: 'novo', ponto })
      return
    }
    if (escolhaAtiva === 'mover' && selecionado) {
      // O pino vai na hora (otimista); se o banco recusar, volta e o detalhe avisa.
      const sucesso = temPosicao(selecionado) ? POSICAO_SALVA : POSICIONADO
      atualizarLocal.mutate(
        { id: selecionado.id, alteracao: { x: ponto.x, y: ponto.y } },
        {
          onSuccess: () => setAviso(sucesso),
          onError: () => setAviso(ERRO_NA_POSICAO),
        },
      )
    }
  }

  /**
   * "Já peguei" (US-10): salva na hora, otimista (a caixa e o pino mudam já). Um clique de
   * cada vez: a resposta de um não chega depois da do outro. Se falhar, volta e avisa.
   */
  function marcarColetado(coletado: boolean) {
    if (!selecionado || marcandoColetado) return
    setAviso(null)
    setColetadoPendente({ id: selecionado.id, coletado })
    atualizarLocal.mutate(
      { id: selecionado.id, alteracao: { coletado } },
      {
        onError: () => setAviso(ERRO_NO_COLETADO),
        // Respondeu: o cache já tem a versão do banco (ou voltou, no erro).
        onSettled: () => setColetadoPendente(null),
      },
    )
  }

  async function excluir(local: Local): Promise<string | null> {
    try {
      await excluirLocal.mutateAsync(local)
    } catch {
      return ERRO_AO_EXCLUIR
    }
    // Fecha a janela e o detalhe agora, para depois levar o foco ao mapa: o botão
    // "Excluir", que receberia o foco de volta, saiu da tela junto com o detalhe.
    flushSync(() => {
      setConfirmandoExclusao(false)
      setSelecionadoId(null)
      setAviso({ texto: `“${local.nome}” foi excluído.`, erro: false })
    })
    focarMapa()
    return null
  }

  async function salvar(
    dados: DadosDoLocal,
    mudancasDosPrints: MudancasDosPrints,
    aoProgresso: AoProgresso,
  ): Promise<string | null> {
    if (!formulario) return null
    let local: Local
    try {
      local =
        formulario.tipo === 'novo'
          ? await criarLocal.mutateAsync(paraNovoLocal(dados, formulario.ponto))
          : await atualizarLocal.mutateAsync({ id: formulario.id, alteracao: paraOBanco(dados) })
    } catch {
      return ERRO_AO_SALVAR // nada foi salvo: o formulário fica com o que foi digitado
    }

    // O local já está salvo; agora os prints (docs/03, "Cadastrar local com print"). Um
    // print que falhar não desfaz o local: o formulário fecha e o detalhe avisa.
    let resultado
    try {
      resultado = await sincronizarPrints(local, mudancasDosPrints, aoProgresso)
    } catch {
      resultado = {
        falhasAoEnviar: mudancasDosPrints.novos.length,
        falhasAoRemover: mudancasDosPrints.removidos.length,
      }
    }
    setSelecionadoId(local.id) // o pino (se tiver posição) já está no mapa; o detalhe abre
    setFormulario(null)
    const mensagem = mensagemDosPrints(resultado)
    setAviso(mensagem ? { texto: mensagem, erro: true } : null)
    return null
  }

  return (
    <div className={estilos.app}>
      <header className={estilos.barraSuperior}>
        <h1 className={estilos.titulo}>Mapa de Leonida</h1>
        {podeCriar && (
          <button
            ref={botaoNovoLocal}
            type="button"
            className={estilos.novoLocal}
            aria-pressed={escolhaAtiva === 'novo'}
            onClick={() => alternarEscolha('novo')}
          >
            + Novo local
          </button>
        )}
        <BotaoConta />
      </header>

      <main className={sessao.disponivel ? estilos.principalComPainel : estilos.principal}>
        <MapaLeonida
          escolhendoPonto={escolhendoPonto}
          dicaDaEscolha={
            escolhaAtiva === 'mover' && selecionado
              ? temPosicao(selecionado)
                ? `Toque no mapa na nova posição de “${selecionado.nome}”.`
                : `Toque no mapa onde fica “${selecionado.nome}”.`
              : undefined
          }
          acaoDaEscolha={
            escolhaAtiva === 'novo'
              ? {
                  // Sem tocar no mapa: também é o jeito de cadastrar só pelo teclado.
                  texto: 'Cadastrar sem posição',
                  aoEscolher: () => {
                    setEscolha(null)
                    setFormulario({ tipo: 'novo', ponto: null })
                  },
                }
              : undefined
          }
          centralizarEm={centralizarEm}
          aoEscolherPonto={aoEscolherPonto}
          aoCancelarEscolha={() => setEscolha(null)}
        >
          <CamadaPinos
            locais={pinosVisiveis}
            categorias={porCategoria}
            classes={porClasse}
            selecionadoId={selecionado?.id ?? null}
            aoSelecionar={selecionar}
          />
        </MapaLeonida>

        {sessao.disponivel && (
          <PainelLocais
            logado={sessao.usuario !== null}
            carregando={sessao.carregando || locais.isLoading}
            erro={locais.isError}
            locais={listaDeLocais}
            categorias={porCategoria}
            classes={porClasse}
            selecionado={selecionado}
            prints={{
              lista: printsDoSelecionado.data ?? [],
              carregando: printsDoSelecionado.isLoading,
              erro: printsDoSelecionado.isError,
              aoTentarDeNovo: () => void printsDoSelecionado.refetch(),
            }}
            mudandoPosicao={escolhaAtiva === 'mover'}
            marcandoColetado={marcandoColetado}
            aviso={aviso}
            filtros={filtros}
            aoMudarFiltros={setFiltros}
            aoSelecionar={selecionarDaLista}
            aoMarcarColetado={marcarColetado}
            aoVoltar={voltar}
            aoEditar={() => {
              if (!selecionado) return
              setEscolha(null)
              setAviso(null)
              setFormulario({ tipo: 'editar', id: selecionado.id })
            }}
            aoMudarPosicao={() => alternarEscolha('mover')}
            aoExcluir={() => {
              setEscolha(null)
              setAviso(null)
              setConfirmandoExclusao(true)
            }}
            aoTentarDeNovo={() => void locais.refetch()}
            acaoDaLive={selecionado && <BotaoDaLive local={selecionado} aoAvisar={setAviso} />}
            rodape={
              <>
                <SecaoDaLive locais={listaDeLocais} />
                <SecaoDeDados
                  locais={listaDeLocais}
                  categorias={porCategoria}
                  classes={porClasse}
                />
              </>
            }
          />
        )}
      </main>

      {formularioAberto && (
        <FormularioLocal
          titulo={emEdicao ? 'Editar local' : 'Novo local'}
          inicial={emEdicao ? camposDoLocal(emEdicao, porClasse) : undefined}
          printsExistentes={
            emEdicao && emEdicao.id === selecionado?.id ? printsDoSelecionado.data : undefined
          }
          categorias={categorias.data ?? []}
          classes={classes.data ?? []}
          regioes={regioesUsadas(listaDeLocais)}
          aoSalvar={salvar}
          aoCancelar={cancelarFormulario}
        />
      )}

      {confirmandoExclusao && selecionado && (
        <ConfirmarExclusao
          nome={selecionado.nome}
          aoConfirmar={() => excluir(selecionado)}
          aoCancelar={() => setConfirmandoExclusao(false)}
        />
      )}
    </div>
  )
}
