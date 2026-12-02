import { useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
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
  useCriarLocal,
  useExcluirLocal,
  useLocais,
  temPosicao,
} from '../features/locais/consultas'
import { FormularioLocal, type AoProgresso } from '../features/locais/FormularioLocal'
import { PainelLocais } from '../features/locais/PainelLocais'
import { focarLocal } from '../features/locais/pino'
import { SecaoDeDados } from '../features/dados/SecaoDeDados'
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
 */
export function TelaPrincipal() {
  const sessao = useSessao()
  const locais = useLocais()
  const categorias = useCategorias()
  const criarLocal = useCriarLocal()
  const atualizarLocal = useAtualizarLocal()
  const excluirLocal = useExcluirLocal()
  const sincronizarPrints = useSincronizarPrints()

  const [escolha, setEscolha] = useState<Escolha | null>(null)
  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)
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
  // Ao sair, tudo isto se desfaz sozinho: sem usuário não há tipos nem locais.
  const podeCriar = sessao.usuario !== null && categorias.isSuccess
  const selecionado = listaDeLocais.find((local) => local.id === selecionadoId)
  const printsDoSelecionado = usePrints(selecionado?.id)
  const escolhaAtiva = !podeCriar || (escolha === 'mover' && !selecionado) ? null : escolha
  const escolhendoPonto = escolhaAtiva !== null
  const emEdicao =
    formulario?.tipo === 'editar'
      ? listaDeLocais.find((local) => local.id === formulario.id)
      : undefined
  const formularioAberto = podeCriar && (formulario?.tipo === 'novo' || emEdicao !== undefined)

  // Atalhos (docs/05-ux.md): N = novo local; Esc = cancelar a escolha do ponto.
  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && escolhendoPonto) {
        setEscolha(null)
        return
      }
      const atalhoN =
        evento.key.toLowerCase() === 'n' && !evento.ctrlKey && !evento.metaKey && !evento.altKey
      if (
        atalhoN &&
        podeCriar &&
        !escolhendoPonto &&
        !formularioAberto &&
        !estaDigitando(evento.target) &&
        !document.querySelector('dialog[open]')
      ) {
        evento.preventDefault()
        setEscolha('novo')
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [escolhendoPonto, formularioAberto, podeCriar])

  function selecionar(id: string) {
    if (escolhendoPonto) return // escolhendo o ponto, o toque é para o mapa
    setSelecionadoId(id)
    setAviso(null)
    setConfirmandoExclusao(false)
  }

  function voltar() {
    const id = selecionadoId
    // Fecha agora para o item da lista "Sem posição" já existir na hora de receber o foco.
    flushSync(() => {
      setSelecionadoId(null)
      setAviso(null)
      setConfirmandoExclusao(false)
      setEscolha((antes) => (antes === 'mover' ? null : antes))
    })
    if (id) focarLocal(id) // quem navega pelo teclado volta para o pino (ou item) de onde saiu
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
          aoEscolherPonto={aoEscolherPonto}
          aoCancelarEscolha={() => setEscolha(null)}
        >
          <CamadaPinos
            locais={listaDeLocais}
            categorias={porCategoria}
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
            aoSelecionar={selecionar}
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
            rodape={<SecaoDeDados locais={listaDeLocais} categorias={porCategoria} />}
          />
        )}
      </main>

      {formularioAberto && (
        <FormularioLocal
          titulo={emEdicao ? 'Editar local' : 'Novo local'}
          inicial={emEdicao ? camposDoLocal(emEdicao) : undefined}
          printsExistentes={
            emEdicao && emEdicao.id === selecionado?.id ? printsDoSelecionado.data : undefined
          }
          categorias={categorias.data ?? []}
          regioes={regioesUsadas(listaDeLocais)}
          aoSalvar={salvar}
          aoCancelar={() => setFormulario(null)}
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
