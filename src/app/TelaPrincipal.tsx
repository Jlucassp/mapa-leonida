import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  areaDoRascunho,
  comMaisUmPonto,
  lerArea,
  rascunhoDaArea,
  type Area,
  type Rascunho,
} from '../lib/areas'
import { filtrarLocais, SEM_FILTROS, type Filtros } from '../lib/busca'
import { opcoesDeIcone, titulosUsados } from '../lib/caracteristicas'
import { maeDaClasse } from '../lib/classes'
import type { PontoNormalizado } from '../lib/coordenadas'
import { camposDasEtapas, etapasDoLocal, montarSequencias, pedidosDasEtapas } from '../lib/etapas'
import {
  camposDoLocal,
  pautaDoFormulario,
  paraNovoLocal,
  paraOBanco,
  type CamposDoFormulario,
  type DadosDoLocal,
} from '../lib/validacao'
import { CamadaAreas } from '../features/areas/CamadaAreas'
import { DesenhoDaArea } from '../features/areas/DesenhoDaArea'
import { EdicaoDaArea } from '../features/areas/EdicaoDaArea'
import { BarraLateral, ID_DA_BARRA } from '../features/barra/BarraLateral'
import { RodapeDaBarra } from '../features/barra/RodapeDaBarra'
import { useEhCelular } from '../features/barra/useEhCelular'
import { VISTA_INICIAL, type Vista } from '../features/barra/vista'
import { usePapel } from '../features/conta/papel'
import { useSessao } from '../features/conta/sessao'
import { useEtapas, useSalvarEtapas } from '../features/etapas/consultas'
import type { LinhaDoLocal, Local } from '../features/locais/api'
import { CaixaDeAviso, type Aviso } from '../features/locais/CaixaDeAviso'
import { CamadaPinos } from '../features/locais/CamadaPinos'
import { CartaoDoLocal } from '../features/locais/CartaoDoLocal'
import { CartaoNoMapa, type Abertura } from '../features/locais/CartaoNoMapa'
import { ConfirmarExclusao } from '../features/locais/ConfirmarExclusao'
import {
  juntarLocais,
  regioesUsadas,
  trocarNaLista,
  useAtualizarLocal,
  useCategorias,
  useClasses,
  useCriarLocal,
  useEncontrados,
  useExcluirLocal,
  useLocais,
  useMarcarEncontrado,
  usePautas,
  useSalvarPauta,
  temPosicao,
} from '../features/locais/consultas'
import { FormularioLocal, type AoProgresso } from '../features/locais/FormularioLocal'
import { IconeDaAcao } from '../features/locais/IconeDaAcao'
import { PainelLocais } from '../features/locais/PainelLocais'
import { focarLocal } from '../features/locais/pino'
import { BotaoDaLive } from '../features/obs/BotaoDaLive'
import { focarBusca } from '../features/filtros/foco'
import { focarMapa } from '../features/mapa/foco'
import { mensagemDosPrints, type MudancasDosPrints } from '../features/prints/api'
import { usePrints, useSincronizarPrints } from '../features/prints/consultas'
import { MapaLeonida } from '../features/mapa/MapaLeonida'
import type { NovaSugestao } from '../features/sugestoes/api'
import {
  useConcluirAprovacao,
  useEnviarSugestao,
  usePrintsSugeridos,
} from '../features/sugestoes/consultas'
import {
  camposDaSugestao,
  dadosDaSugestao,
  lerDados,
  type DadosSugeridos,
  type Sugestao,
} from '../features/sugestoes/dados'
import { JanelaRelatarProblema } from '../features/sugestoes/JanelaRelatarProblema'
import estilos from './App.module.css'

const ERRO_AO_SALVAR = 'Não deu para salvar agora. Confira a internet e tente de novo.'
const ERRO_AO_ENVIAR = 'Não deu para enviar agora. Confira a internet e tente de novo.'
const SUGESTAO_ENVIADA: Aviso = {
  texto: 'Sugestão enviada. Ela aparece no mapa quando o admin aprovar.',
  erro: false,
}
const PROBLEMA_ENVIADO: Aviso = {
  texto: 'Problema enviado. O admin vai conferir.',
  erro: false,
}
const ERRO_NO_COLETADO: Aviso = { texto: ERRO_AO_SALVAR, erro: true }
const ERRO_AO_EXCLUIR = 'Não deu para excluir agora. Confira a internet e tente de novo.'
const POSICAO_SALVA: Aviso = { texto: 'Posição atualizada.', erro: false }
const POSICIONADO: Aviso = { texto: 'Local posicionado no mapa.', erro: false }
const ERRO_NA_POSICAO: Aviso = {
  texto: 'Não deu para mudar a posição. Confira a internet e tente de novo.',
  erro: true,
}
const AREA_SALVA: Aviso = { texto: 'Área salva.', erro: false }
const AREA_TIRADA: Aviso = { texto: 'Área tirada.', erro: false }
const ERRO_NA_AREA: Aviso = {
  texto: 'Não deu para salvar a área. Confira a internet e tente de novo.',
  erro: true,
}

/** O toque no mapa é para um local novo ou para a nova posição do local aberto. */
type Escolha = 'novo' | 'mover'
/** Abrir o cartão sem centralizar: tocando no pino, depois de salvar, depois de mudar a posição. */
const SEM_CENTRALIZAR: Abertura = { centralizar: false }
/**
 * O formulário aberto: local novo com o ponto tocado, ou sem posição (US-08: "Cadastrar sem
 * posição"), que para o usuário padrão é a sugestão de local novo (US-22); "Editar" (admin);
 * "Sugerir mudança" (usuário padrão); "Ajustar e aprovar" uma sugestão (admin).
 */
type Formulario =
  | { tipo: 'novo'; ponto: PontoNormalizado | null }
  | { tipo: 'editar'; id: string }
  | { tipo: 'sugerirMudanca'; id: string }
  | { tipo: 'ajustar'; sugestao: Sugestao; dados: DadosSugeridos }

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/** O foco ficou em algum lugar (e não sobrou no corpo da página, como quando o dono sai). */
function temFoco(): boolean {
  return document.activeElement !== null && document.activeElement !== document.body
}

/** O Esc na barra lateral é dela (a busca apaga, a gaveta fecha): não fecha o cartão. */
function naBarraLateral(alvo: EventTarget | null): boolean {
  return alvo instanceof Node && document.getElementById(ID_DA_BARRA)?.contains(alvo) === true
}

/** Quem está digitando num campo não quer que "N" vire atalho. */
function estaDigitando(alvo: EventTarget | null): boolean {
  return (
    alvo instanceof HTMLElement &&
    (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))
  )
}

/**
 * A tela do app: a barra lateral (US-23; título, busca, filtro por classe e menu), o mapa com os
 * pinos, o cartão do local aberto (US-24) e os botões que flutuam sobre ele, e o formulário.
 * Estados de docs/05-ux.md: Lista → EscolhendoPonto (Esc volta) → Formulário → Cartão;
 * Lista → Cartão tocando num pino ou num item; Cartão → Formulário (Editar) ou → EscolhendoPonto
 * (Mudar posição) → Cartão; Cartão → ConfirmarExclusao → Lista (Excluir) ou Cartão (Manter).
 * A busca (US-11) e os filtros (US-12) limitam a lista e os pinos; escolher na lista voa até o
 * local (RF-34). O mapa é aberto (US-22): o admin cuida dos locais; o usuário padrão sugere; o
 * visitante só vê.
 */
export function TelaPrincipal() {
  const sessao = useSessao()
  const papel = usePapel()
  const ehAdmin = papel === 'admin'
  const ehUsuario = papel === 'usuario'
  const locais = useLocais()
  const encontrados = useEncontrados()
  const pautas = usePautas(ehAdmin)
  const categorias = useCategorias()
  const classes = useClasses()
  const criarLocal = useCriarLocal()
  const atualizarLocal = useAtualizarLocal()
  const excluirLocal = useExcluirLocal()
  const marcarEncontrado = useMarcarEncontrado()
  const salvarPauta = useSalvarPauta()
  const dadosDasEtapas = useEtapas()
  const salvarEtapas = useSalvarEtapas()
  const sincronizarPrints = useSincronizarPrints()
  const enviarSugestao = useEnviarSugestao()
  const concluirAprovacao = useConcluirAprovacao()

  const [escolha, setEscolha] = useState<Escolha | null>(null)
  // Desenhando a área do local aberto (US-25): o que está na faixa, ainda não salvo.
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)
  const [relatando, setRelatando] = useState(false)
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS)
  // Cada abertura do cartão é um objeto novo: leva o foco a ele e, vindo da lista, voa até lá.
  const [abertura, setAbertura] = useState<Abertura>(SEM_CENTRALIZAR)
  // A barra lateral (US-23): onde se está nela, e se está aberta. No computador ela começa
  // aberta; no celular, fechada (é uma gaveta por cima do mapa). Cada tela guarda a sua.
  const [vista, setVista] = useState<Vista>(VISTA_INICIAL)
  const ehCelular = useEhCelular()
  const [abertaNoComputador, setAbertaNoComputador] = useState(true)
  const [abertaNoCelular, setAbertaNoCelular] = useState(false)
  const botaoMostrar = useRef<HTMLButtonElement>(null)
  const botaoEsconder = useRef<HTMLButtonElement>(null)
  // De onde o cartão foi aberto: ao fechar, o foco volta para lá.
  const abertoPor = useRef<'pino' | 'lista'>('pino')
  const botaoNovoLocal = useRef<HTMLButtonElement>(null)
  const botaoCancelarEscolha = useRef<HTMLButtonElement>(null)
  // "Já peguei" pedido e ainda não confirmado: vale na tela desde o clique (a caixa não
  // pisca de volta enquanto a atualização otimista do cache não chega).
  const [coletadoPendente, setColetadoPendente] = useState<{
    id: string
    coletado: boolean
  } | null>(null)

  // Sem login, ninguém pegou nada; sem ser admin, não há pautas (o banco não manda).
  const listaDeLocais = useMemo(() => {
    const lista = juntarLocais(
      locais.data ?? [],
      sessao.usuario ? encontrados.data : undefined,
      ehAdmin ? pautas.data : undefined,
    )
    return coletadoPendente
      ? trocarNaLista(lista, coletadoPendente.id, { coletado: coletadoPendente.coletado })
      : lista
  }, [locais.data, encontrados.data, pautas.data, sessao.usuario, ehAdmin, coletadoPendente])
  const marcandoColetado = coletadoPendente !== null
  // As sequências das etapas (#95), com os locais que estão na lista, e o nome de cada local
  // (para as faixas do cartão e as posições do formulário).
  const nomesDosLocais = useMemo(
    () => new Map(listaDeLocais.map((local) => [local.id, local.nome])),
    [listaDeLocais],
  )
  const sequencias = useMemo(
    () =>
      montarSequencias(
        dadosDasEtapas.data?.sequencias ?? [],
        dadosDasEtapas.data?.etapas ?? [],
        new Set(nomesDosLocais.keys()),
      ),
    [dadosDasEtapas.data, nomesDosLocais],
  )
  const porCategoria = useMemo(
    () => new Map((categorias.data ?? []).map((categoria) => [categoria.id, categoria])),
    [categorias.data],
  )
  const porClasse = useMemo(
    () => new Map((classes.data ?? []).map((classe) => [classe.id, classe])),
    [classes.data],
  )
  // A cor de cada ícone das etiquetas das características (#97): a da categoria que o usa.
  const coresDosIcones = useMemo(
    () =>
      new Map(
        opcoesDeIcone(categorias.data ?? [], classes.data ?? []).map((opcao) => [
          opcao.icone,
          opcao.cor,
        ]),
      ),
    [categorias.data, classes.data],
  )
  // O admin cadastra; o usuário padrão sugere (o mesmo caminho: tocar no mapa e o
  // formulário). Ao sair, o botão some sozinho.
  const podeCriar = (ehAdmin || ehUsuario) && categorias.isSuccess
  const selecionado = listaDeLocais.find((local) => local.id === selecionadoId)
  const classeDoSelecionado = selecionado?.classe_id
    ? porClasse.get(selecionado.classe_id)
    : undefined
  // O mapa mostra só o que passa pela busca e pelos filtros, e sempre o local aberto
  // (US-11, US-12).
  const pinosVisiveis = useMemo(() => {
    const resultados = filtrarLocais(listaDeLocais, filtros, porClasse)
    return selecionado && !resultados.includes(selecionado)
      ? [...resultados, selecionado]
      : resultados
  }, [listaDeLocais, filtros, porClasse, selecionado])
  const printsDoSelecionado = usePrints(selecionado?.id)
  const escolhaAtiva =
    !podeCriar || (escolha === 'mover' && (!selecionado || !ehAdmin)) ? null : escolha
  const escolhendoPonto = escolhaAtiva !== null
  // A área é do admin e fica em volta do pino: sem posição, não há o que desenhar.
  const editandoArea =
    rascunho !== null &&
    ehAdmin &&
    !escolhendoPonto &&
    selecionado !== undefined &&
    temPosicao(selecionado)
  // Sem o local aberto, sem posição ou sem ser admin, não há o que desenhar: o rascunho sai (e
  // não volta sozinho depois, num outro local).
  if (rascunho !== null && !editandoArea) setRascunho(null)
  // Escolhendo o ponto ou desenhando a área, o toque é para o mapa.
  const usandoOMapa = escolhendoPonto || editandoArea
  const barraAberta = ehCelular ? abertaNoCelular : abertaNoComputador
  // No celular, escolhendo o ponto ou desenhando, a gaveta sai da frente do mapa (e volta depois).
  const barraVisivel = barraAberta && !(ehCelular && usandoOMapa)
  // O local que o formulário mexe: Editar, Sugerir mudança ou a mudança de uma sugestão.
  const idDoFormulario =
    formulario?.tipo === 'editar' || formulario?.tipo === 'sugerirMudanca'
      ? formulario.id
      : formulario?.tipo === 'ajustar' && formulario.sugestao.tipo === 'mudanca'
        ? formulario.sugestao.local_id
        : null
  const emEdicao = idDoFormulario
    ? listaDeLocais.find((local) => local.id === idDoFormulario)
    : undefined
  const formularioAberto =
    formulario !== null &&
    podeCriar &&
    (formulario.tipo === 'novo' ||
      (formulario.tipo === 'editar' && ehAdmin && emEdicao !== undefined) ||
      (formulario.tipo === 'sugerirMudanca' && ehUsuario && emEdicao !== undefined) ||
      (formulario.tipo === 'ajustar' &&
        ehAdmin &&
        (formulario.sugestao.tipo === 'novo' || emEdicao !== undefined)))
  const sugestaoEmAjuste = formulario?.tipo === 'ajustar' ? formulario.sugestao : undefined
  const printsDaSugestao = usePrintsSugeridos(sugestaoEmAjuste?.id)

  // Atalhos (docs/05-ux.md): N = novo local; / = buscar; Esc = cancelar a escolha do ponto, o
  // desenho da área ou fechar o cartão. `useEffectEvent`: o ouvinte é um só e sempre vê o
  // estado de agora. Fica no documento, depois dos do React: o Esc que um campo ou uma janela
  // já usou não fecha o cartão (nem cancela o desenho).
  const aoTeclar = useEffectEvent((evento: KeyboardEvent) => {
    if (evento.key === 'Escape' && escolhendoPonto) {
      setEscolha(null)
      return
    }
    if (
      evento.key === 'Escape' &&
      editandoArea &&
      !evento.defaultPrevented &&
      !document.querySelector('dialog[open]')
    ) {
      evento.preventDefault()
      setRascunho(null) // o cartão volta, com o foco nele
      return
    }
    if (
      evento.key === 'Escape' &&
      selecionado &&
      !evento.defaultPrevented &&
      !document.querySelector('dialog[open]') &&
      !naBarraLateral(evento.target)
    ) {
      evento.preventDefault()
      fecharCartao()
      return
    }
    const semModificador = !evento.ctrlKey && !evento.metaKey && !evento.altKey
    const livre =
      semModificador && !estaDigitando(evento.target) && !document.querySelector('dialog[open]')
    if (!livre) return
    // Desenhando a área, o N não liga o "novo local" (perderia os pontos marcados).
    if (evento.key.toLowerCase() === 'n' && podeCriar && !usandoOMapa && !formularioAberto) {
      evento.preventDefault()
      alternarEscolha('novo')
    }
    if (evento.key === '/' && sessao.disponivel) {
      evento.preventDefault()
      if (!barraVisivel) flushSync(() => abrirBarra(true)) // a busca fica na barra lateral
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

  function abrirBarra(aberta: boolean) {
    if (ehCelular) setAbertaNoCelular(aberta)
    else setAbertaNoComputador(aberta)
  }

  /** Esconde a barra; o foco vai para o botão que a mostra de novo (ou para o mapa). */
  function esconderBarra() {
    flushSync(() => abrirBarra(false))
    if (botaoMostrar.current) botaoMostrar.current.focus()
    else focarMapa()
  }

  /** Mostra a barra; o foco vai para o botão que a esconde, no alto dela. */
  function mostrarBarra() {
    flushSync(() => abrirBarra(true))
    botaoEsconder.current?.focus()
  }

  /**
   * Abre o cartão do local (US-24): em cima do pino ou, sem posição, no canto do mapa. Pelo pino,
   * o mapa anda só o bastante para o cartão caber; pela lista, voa até o local (RF-34), e no
   * celular a gaveta fecha (o cartão fica no mapa).
   */
  function abrirCartao(id: string, deOnde: 'pino' | 'lista') {
    if (usandoOMapa) return // escolhendo o ponto ou desenhando, o toque é para o mapa
    abertoPor.current = deOnde
    setSelecionadoId(id)
    setAbertura({ centralizar: deOnde === 'lista' })
    setAviso(null)
    setConfirmandoExclusao(false)
    setRelatando(false)
    if (deOnde === 'lista' && ehCelular) setAbertaNoCelular(false)
  }

  /**
   * ‹ ou › de uma faixa de etapas (#95): abre o cartão da outra etapa e o mapa voa até ela, como
   * escolher na lista (RF-34). O foco fica no botão apertado (no cartão novo), e ao fechar vai
   * para o pino.
   */
  function irParaEtapa(id: string, foco: string) {
    if (usandoOMapa) return
    abertoPor.current = 'pino'
    setSelecionadoId(id)
    setAbertura({ centralizar: true, foco })
    setAviso(null)
    setConfirmandoExclusao(false)
    setRelatando(false)
  }

  /** Fecha o cartão já (flushSync): o pino ou o item precisam estar na tela para o foco. */
  function fecharDetalhe() {
    flushSync(() => {
      setSelecionadoId(null)
      setAviso(null)
      setConfirmandoExclusao(false)
      setRelatando(false)
      setEscolha((antes) => (antes === 'mover' ? null : antes))
      setRascunho(null)
    })
  }

  /**
   * X, Esc ou um toque no mapa: fecha o cartão e o foco volta para o pino (ou para o item da
   * lista, se veio de lá e ele está à vista). Sem nenhum dos dois, para perto: a lista dos sem
   * posição (com o foco nele), o título da vista, a busca, ou o botão que mostra a barra.
   */
  function fecharCartao() {
    const id = selecionadoId
    const semPosicao = selecionado !== undefined && !temPosicao(selecionado)
    fecharDetalhe()
    if (!id) return
    focarLocal(id, abertoPor.current)
    if (temFoco()) return
    if (!barraVisivel) {
      if (botaoMostrar.current) botaoMostrar.current.focus()
      else focarMapa()
      return
    }
    if (semPosicao && !filtros.busca && vista.tipo !== 'semPosicao') {
      const anterior = vista
      flushSync(() => setVista({ tipo: 'semPosicao', anterior }))
      focarLocal(id, 'lista')
      if (temFoco()) return
    }
    const titulo = document.querySelector<HTMLElement>('[data-titulo-da-vista]')
    if (titulo) titulo.focus()
    else focarBusca()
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

  /** "+ Novo local" fecha o cartão aberto; "Mudar posição" o tira da frente até escolher. */
  function alternarEscolha(qual: Escolha) {
    setEscolha((antes) => (antes === qual ? null : qual))
    setRascunho(null)
    setAviso(null)
    if (qual === 'novo') {
      setSelecionadoId(null)
      setConfirmandoExclusao(false)
      setRelatando(false)
    }
  }

  /**
   * "Mudar posição": o cartão sai da frente do mapa e o foco vai para o "Cancelar" da faixa.
   * Escolhido o ponto (ou cancelado), o cartão volta, com o foco nele.
   */
  function mudarPosicao() {
    flushSync(() => {
      setAbertura(SEM_CENTRALIZAR)
      alternarEscolha('mover')
    })
    botaoCancelarEscolha.current?.focus()
  }

  /**
   * "Desenhar a área" (US-25): o cartão sai da frente e a faixa da área toma o alto do mapa,
   * começando com a área do local (ou um círculo). Salvo ou cancelado, o cartão volta, com o
   * foco nele, sem o mapa voar de novo.
   */
  function editarArea() {
    if (!selecionado) return
    setEscolha(null)
    setAviso(null)
    setAbertura(SEM_CENTRALIZAR)
    setRascunho(rascunhoDaArea(lerArea(selecionado.area)))
  }

  /** Salva (ou tira, com `null`) a área. Otimista, como a posição: se o banco recusar, volta. */
  function salvarArea(area: Area | null) {
    if (!selecionado) return
    setRascunho(null)
    atualizarLocal.mutate(
      { id: selecionado.id, alteracao: { area } },
      {
        onSuccess: () => setAviso(area ? AREA_SALVA : AREA_TIRADA),
        onError: () => setAviso(ERRO_NA_AREA),
      },
    )
  }

  function aoEscolherPonto(ponto: PontoNormalizado) {
    setEscolha(null)
    if (escolhaAtiva === 'novo') {
      setFormulario({ tipo: 'novo', ponto })
      return
    }
    if (escolhaAtiva === 'mover' && selecionado) {
      // O pino vai na hora (otimista); se o banco recusar, volta e o cartão avisa.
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
    if (!selecionado || marcandoColetado || papel === 'visitante') return
    setAviso(null)
    setColetadoPendente({ id: selecionado.id, coletado })
    marcarEncontrado.mutate(
      { localId: selecionado.id, encontrado: coletado },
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
    // Fecha a janela e o cartão agora, para depois levar o foco ao mapa: o botão
    // "Excluir", que receberia o foco de volta, saiu da tela junto com o cartão.
    flushSync(() => {
      setConfirmandoExclusao(false)
      setSelecionadoId(null)
      setAviso({ texto: `“${local.nome}” foi excluído.`, erro: false })
    })
    focarMapa()
    return null
  }

  /**
   * Usuário padrão (US-22): manda a sugestão (local novo ou mudança) com os prints novos.
   * Nada vai para o mapa: o formulário fecha e o aviso diz que o admin vai ver.
   */
  async function enviarDoFormulario(
    nova: NovaSugestao,
    mudancasDosPrints: MudancasDosPrints,
    aoProgresso: AoProgresso,
  ): Promise<string | null> {
    let falhasDosPrints: number
    try {
      ;({ falhasDosPrints } = await enviarSugestao.mutateAsync({
        nova,
        prints: mudancasDosPrints.novos,
        aoProgresso,
      }))
    } catch {
      return ERRO_AO_ENVIAR // nada foi enviado: o formulário fica com o que foi digitado
    }
    setFormulario(null)
    setAviso(
      falhasDosPrints > 0
        ? {
            texto: `A sugestão foi enviada, mas ${plural(falhasDosPrints, 'print não foi', 'prints não foram')} junto. Confira a internet e mande outra, se precisar.`,
            erro: true,
          }
        : SUGESTAO_ENVIADA,
    )
    return null
  }

  async function salvar(
    dados: DadosDoLocal,
    mudancasDosPrints: MudancasDosPrints,
    aoProgresso: AoProgresso,
  ): Promise<string | null> {
    if (!formulario) return null
    if (formulario.tipo === 'novo' && !ehAdmin) {
      const nova = { tipo: 'novo', dados: dadosDaSugestao(dados, formulario.ponto) } as const
      return enviarDoFormulario(nova, mudancasDosPrints, aoProgresso)
    }
    if (formulario.tipo === 'sugerirMudanca') {
      const nova = {
        tipo: 'mudanca',
        local_id: formulario.id,
        dados: dadosDaSugestao(dados),
      } as const
      return enviarDoFormulario(nova, mudancasDosPrints, aoProgresso)
    }

    // Admin: cadastrar, editar ou aprovar uma sugestão ajustada.
    const anterior = emEdicao
    let local: LinhaDoLocal
    try {
      if (formulario.tipo === 'novo') {
        local = await criarLocal.mutateAsync(paraNovoLocal(dados, formulario.ponto))
      } else if (formulario.tipo === 'ajustar' && formulario.sugestao.tipo === 'novo') {
        const { x, y } = formulario.dados
        const ponto = x != null && y != null ? { x, y } : null
        local = await criarLocal.mutateAsync(paraNovoLocal(dados, ponto))
      } else if (anterior) {
        local = await atualizarLocal.mutateAsync({ id: anterior.id, alteracao: paraOBanco(dados) })
      } else {
        return ERRO_AO_SALVAR
      }
    } catch {
      return ERRO_AO_SALVAR // nada foi salvo: o formulário fica com o que foi digitado
    }

    // O local já está salvo. A pauta e o "já peguei" têm as tabelas deles (#80): uma falha
    // aqui não desfaz o local, e o aviso diz o que faltou.
    const outrasFalhas: string[] = []
    const pauta = pautaDoFormulario(dados)
    if (pauta !== (anterior?.pauta ?? null)) {
      try {
        await salvarPauta.mutateAsync({ localId: local.id, texto: pauta })
      } catch {
        outrasFalhas.push('a pauta não foi salva')
      }
    }
    if (dados.coletado !== (anterior?.coletado ?? false)) {
      try {
        await marcarEncontrado.mutateAsync({ localId: local.id, encontrado: dados.coletado })
      } catch {
        outrasFalhas.push('o “Já peguei” não foi salvo')
      }
    }
    // As etapas (#95): sem o campo (as sequências não tinham chegado), ficam como estão.
    if (dados.etapas !== undefined) {
      try {
        await salvarEtapas.mutateAsync({
          localId: local.id,
          pedidos: pedidosDasEtapas(dados.etapas),
          sequencias,
        })
      } catch {
        outrasFalhas.push('as etapas não foram salvas')
      }
    }

    // Agora os prints (docs/03, "Cadastrar local com print"). Um print que falhar não
    // desfaz o local: o formulário fecha e o cartão avisa.
    let resultado
    try {
      resultado = await sincronizarPrints(local, mudancasDosPrints, aoProgresso)
    } catch {
      resultado = {
        falhasAoEnviar: mudancasDosPrints.novos.length,
        falhasAoRemover: mudancasDosPrints.removidos.length,
      }
    }

    // Sugestão ajustada: só agora ela vira aprovada, e os prints dela passam para o local.
    if (formulario.tipo === 'ajustar') {
      try {
        const { falhasDosPrints } = await concluirAprovacao(formulario.sugestao, local)
        resultado = { ...resultado, falhasAoEnviar: resultado.falhasAoEnviar + falhasDosPrints }
      } catch {
        outrasFalhas.push('a sugestão não foi marcada como aprovada')
      }
    }

    // Local novo: o pino (se tiver posição) já está no mapa, e o cartão abre em cima dele.
    // Editado, o cartão já está aberto e fica onde está (o foco volta para "Editar").
    if (local.id !== anterior?.id) {
      abertoPor.current = 'pino'
      setSelecionadoId(local.id)
      setAbertura(SEM_CENTRALIZAR)
    }
    setFormulario(null)
    const mensagem = mensagemDosPrints(resultado, outrasFalhas)
    setAviso(
      mensagem
        ? { texto: mensagem, erro: true }
        : formulario.tipo === 'ajustar'
          ? { texto: `Sugestão aprovada: “${local.nome}” está no mapa.`, erro: false }
          : null,
    )
    return null
  }

  /** "Relatar problema" (US-22): manda o relato; o cartão avisa. */
  async function relatarProblema(texto: string): Promise<string | null> {
    if (!selecionado) return null
    try {
      await enviarSugestao.mutateAsync({
        nova: { tipo: 'problema', local_id: selecionado.id, texto },
      })
    } catch {
      return ERRO_AO_ENVIAR
    }
    setRelatando(false)
    setAviso(PROBLEMA_ENVIADO)
    return null
  }

  /** "Ajustar e aprovar" (admin): abre o formulário com a sugestão (e o local, na mudança). */
  function ajustarSugestao(sugestao: Sugestao) {
    const dados = lerDados(sugestao)
    if (!dados) return
    setEscolha(null)
    setAviso(null)
    setConfirmandoExclusao(false)
    if (sugestao.tipo === 'mudanca' && sugestao.local_id) {
      abertoPor.current = 'pino'
      setSelecionadoId(sugestao.local_id) // os prints dele aparecem no formulário
      setAbertura(SEM_CENTRALIZAR) // o cartão fica atrás; fora da tela, o mapa voa até ele
    }
    setFormulario({ tipo: 'ajustar', sugestao, dados })
  }

  /** Os campos com que o formulário abre. */
  function camposIniciais(): CamposDoFormulario | undefined {
    if (formulario?.tipo === 'ajustar') {
      const campos = camposDaSugestao(formulario.dados, porClasse, emEdicao?.caracteristicas)
      // Na mudança, a pauta, o "já peguei" e as etapas do admin continuam os do local.
      return emEdicao
        ? {
            ...campos,
            pauta: emEdicao.pauta ?? '',
            coletado: emEdicao.coletado,
            etapas: camposDasEtapas(emEdicao.id, sequencias),
          }
        : campos
    }
    return emEdicao
      ? camposDoLocal(emEdicao, porClasse, camposDasEtapas(emEdicao.id, sequencias))
      : undefined
  }

  function tituloDoFormulario(): string {
    switch (formulario?.tipo) {
      case 'editar':
        return 'Editar local'
      case 'sugerirMudanca':
        return 'Sugerir mudança'
      case 'ajustar':
        return 'Ajustar e aprovar'
      default:
        return ehAdmin ? 'Novo local' : 'Sugerir local novo'
    }
  }

  function notaDoFormulario(): string | undefined {
    if (!ehAdmin) return 'A sugestão só aparece no mapa depois que o admin aprovar.'
    if (formulario?.tipo !== 'ajustar') return undefined
    const quantos = printsDaSugestao.data?.length ?? 0
    return quantos > 0
      ? `${plural(quantos, 'print da sugestão entra', 'prints da sugestão entram')} no local ao aprovar.`
      : undefined
  }

  // O cartão do local aberto (US-24). Escolhendo o ponto (Mudar posição) ou desenhando a área,
  // sai da frente.
  const cartao = selecionado && sessao.disponivel && !usandoOMapa && (
    <CartaoDoLocal
      local={selecionado}
      papel={papel}
      categoria={porCategoria.get(selecionado.categoria_id)}
      classe={classeDoSelecionado}
      mae={maeDaClasse(classeDoSelecionado, porClasse)}
      prints={{
        lista: printsDoSelecionado.data ?? [],
        carregando: printsDoSelecionado.isLoading,
        erro: printsDoSelecionado.isError,
        aoTentarDeNovo: () => void printsDoSelecionado.refetch(),
      }}
      marcandoColetado={marcandoColetado}
      aviso={aviso}
      pedidoDeFoco={abertura}
      coresDosIcones={coresDosIcones}
      etapas={etapasDoLocal(selecionado.id, sequencias, nomesDosLocais)}
      aoIrParaEtapa={irParaEtapa}
      noCanto={!temPosicao(selecionado)}
      aoMarcarColetado={marcarColetado}
      aoFechar={fecharCartao}
      aoEditar={() => {
        setEscolha(null)
        setAviso(null)
        setFormulario({ tipo: 'editar', id: selecionado.id })
      }}
      aoMudarPosicao={mudarPosicao}
      aoEditarArea={editarArea}
      aoExcluir={() => {
        setEscolha(null)
        setAviso(null)
        setConfirmandoExclusao(true)
      }}
      aoSugerirMudanca={() => {
        setEscolha(null)
        setAviso(null)
        setFormulario({ tipo: 'sugerirMudanca', id: selecionado.id })
      }}
      aoRelatarProblema={() => {
        setEscolha(null)
        setAviso(null)
        setRelatando(true)
      }}
      acaoDaLive={ehAdmin && <BotaoDaLive local={selecionado} aoAvisar={setAviso} />}
    />
  )

  return (
    <div className={estilos.app}>
      <BarraLateral
        visivel={barraVisivel}
        ehCelular={ehCelular}
        refDoEsconder={botaoEsconder}
        aoEsconder={esconderBarra}
        rodape={
          sessao.disponivel && (
            <RodapeDaBarra
              papel={papel}
              locais={listaDeLocais}
              categorias={porCategoria}
              classes={porClasse}
              aoAjustar={ajustarSugestao}
            />
          )
        }
      >
        {sessao.disponivel ? (
          <PainelLocais
            papel={papel}
            carregando={locais.isLoading}
            erro={locais.isError}
            locais={listaDeLocais}
            categorias={porCategoria}
            classes={porClasse}
            filtros={filtros}
            aoMudarFiltros={setFiltros}
            vista={vista}
            aoMudarVista={setVista}
            aoSelecionar={(id) => abrirCartao(id, 'lista')}
            aoTentarDeNovo={() => void locais.refetch()}
          />
        ) : (
          <p className={estilos.semBanco}>
            O app está sem a ligação com o banco (Supabase): o mapa abre, mas sem os locais.
          </p>
        )}
      </BarraLateral>

      {/* No celular, com a gaveta aberta, o mapa fica por trás: nem o toque nem o Tab chegam. */}
      <main className={estilos.principal} inert={ehCelular && barraVisivel}>
        {/* Antes do mapa no HTML: o Tab chega neles logo depois da barra lateral. */}
        {!barraVisivel && !usandoOMapa && (
          <button
            ref={botaoMostrar}
            type="button"
            className={estilos.mostrarBarra}
            aria-label="Mostrar a barra lateral"
            aria-expanded="false"
            aria-controls={ID_DA_BARRA}
            onClick={mostrarBarra}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        )}
        {podeCriar && (
          <button
            ref={botaoNovoLocal}
            type="button"
            className={estilos.novoLocal}
            data-cartao-desvia=""
            aria-pressed={escolhaAtiva === 'novo'}
            onClick={() => alternarEscolha('novo')}
          >
            {ehAdmin ? '+ Novo local' : 'Sugerir local novo'}
          </button>
        )}
        {/* O resultado de uma ação sem cartão aberto ("foi excluído", "Sugestão enviada"): no
            alto do mapa, à vista com a barra escondida e no celular. Fica até fechar ou até a
            próxima ação. */}
        {aviso && !cartao && !usandoOMapa && (
          <div className={estilos.avisoNoMapa}>
            <CaixaDeAviso aviso={aviso} />
            <button
              type="button"
              className={estilos.fecharAviso}
              aria-label="Fechar o aviso"
              title="Fechar o aviso"
              onClick={() => setAviso(null)}
            >
              <IconeDaAcao nome="fechar" />
            </button>
          </div>
        )}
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
          refDoCancelar={botaoCancelarEscolha}
          aoEscolherPonto={aoEscolherPonto}
          aoCancelarEscolha={() => setEscolha(null)}
          desenho={
            editandoArea && rascunho
              ? {
                  faixa: (centroDoMapa) => (
                    <EdicaoDaArea
                      nomeDoLocal={selecionado.nome}
                      rascunho={rascunho}
                      temArea={lerArea(selecionado.area) !== null}
                      aoMudar={setRascunho}
                      aoMarcarCentro={() => {
                        const centro = centroDoMapa()
                        if (centro) setRascunho(comMaisUmPonto(rascunho, centro))
                      }}
                      aoSalvar={() => salvarArea(areaDoRascunho(rascunho))}
                      aoTirar={() => salvarArea(null)}
                      aoCancelar={() => setRascunho(null)}
                    />
                  ),
                  aoTocar:
                    rascunho.tipo === 'regiao'
                      ? (ponto) => setRascunho((antes) => antes && comMaisUmPonto(antes, ponto))
                      : undefined,
                }
              : undefined
          }
        >
          {/* As áreas embaixo dos pinos (US-25), com a mesma busca e os mesmos filtros. */}
          <CamadaAreas
            locais={pinosVisiveis}
            categorias={porCategoria}
            selecionadoId={selecionado?.id ?? null}
            escondidoId={editandoArea ? selecionado.id : null}
          />
          {editandoArea && rascunho && (
            <DesenhoDaArea
              rascunho={rascunho}
              centro={{ x: selecionado.x, y: selecionado.y }}
              cor={porCategoria.get(selecionado.categoria_id)?.cor}
            />
          )}
          <CamadaPinos
            locais={pinosVisiveis}
            categorias={porCategoria}
            classes={porClasse}
            selecionadoId={selecionado?.id ?? null}
            aoSelecionar={(id) => abrirCartao(id, 'pino')}
          />
          {cartao && selecionado && temPosicao(selecionado) && (
            <CartaoNoMapa
              posicao={{ x: selecionado.x, y: selecionado.y }}
              abertura={abertura}
              aoTocarNoMapa={fecharCartao}
            >
              {cartao}
            </CartaoNoMapa>
          )}
        </MapaLeonida>
        {/* Sem posição (US-08): no canto do mapa, sem ponta. */}
        {cartao && selecionado && !temPosicao(selecionado) && cartao}
      </main>

      {ehCelular && barraVisivel && (
        <div className={estilos.fundoDaGaveta} aria-hidden="true" onClick={esconderBarra} />
      )}

      {formularioAberto && (
        <FormularioLocal
          // Cada formulário começa do zero (outro local, outra sugestão).
          key={sugestaoEmAjuste?.id ?? idDoFormulario ?? 'novo'}
          titulo={tituloDoFormulario()}
          modo={ehAdmin ? 'admin' : 'sugestao'}
          textoDoBotao={
            !ehAdmin ? 'Enviar sugestão' : formulario?.tipo === 'ajustar' ? 'Aprovar' : 'Salvar'
          }
          nota={notaDoFormulario()}
          inicial={camposIniciais()}
          printsExistentes={
            emEdicao && emEdicao.id === selecionado?.id ? printsDoSelecionado.data : undefined
          }
          categorias={categorias.data ?? []}
          classes={classes.data ?? []}
          regioes={regioesUsadas(listaDeLocais)}
          titulosDasCaracteristicas={titulosUsados(listaDeLocais)}
          // Sem as sequências do banco, o campo Etapas não aparece (e nada muda nelas).
          sequencias={dadosDasEtapas.isSuccess ? sequencias : undefined}
          nomesDosLocais={nomesDosLocais}
          localId={emEdicao?.id ?? null}
          aoSalvar={salvar}
          aoCancelar={cancelarFormulario}
        />
      )}

      {relatando && selecionado && ehUsuario && (
        <JanelaRelatarProblema
          nomeDoLocal={selecionado.nome}
          aoEnviar={relatarProblema}
          aoCancelar={() => setRelatando(false)}
        />
      )}

      {confirmandoExclusao && selecionado && ehAdmin && (
        <ConfirmarExclusao
          nome={selecionado.nome}
          aoConfirmar={() => excluir(selecionado)}
          aoCancelar={() => setConfirmandoExclusao(false)}
        />
      )}
    </div>
  )
}
