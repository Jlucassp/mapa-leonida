import { useEffect, useMemo, useState } from 'react'
import type { PontoNormalizado } from '../lib/coordenadas'
import { paraNovoLocal, type DadosDoLocal } from '../lib/validacao'
import { BotaoConta } from '../features/conta/BotaoConta'
import { useSessao } from '../features/conta/sessao'
import { CamadaPinos } from '../features/locais/CamadaPinos'
import {
  regioesUsadas,
  useCategorias,
  useCriarLocal,
  useLocais,
} from '../features/locais/consultas'
import { FormularioLocal } from '../features/locais/FormularioLocal'
import { PainelLocais } from '../features/locais/PainelLocais'
import { focarPino } from '../features/locais/pino'
import { MapaLeonida } from '../features/mapa/MapaLeonida'
import estilos from './App.module.css'

const ERRO_AO_SALVAR = 'Não deu para salvar agora. Confira a internet e tente de novo.'

/** Quem está digitando num campo não quer que "N" vire atalho. */
function estaDigitando(alvo: EventTarget | null): boolean {
  return (
    alvo instanceof HTMLElement &&
    (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))
  )
}

/**
 * A tela do app: barra superior, mapa com os pinos, painel e o formulário "Novo local".
 * Estados de docs/05-ux.md: Lista → EscolhendoPonto (Esc volta) → Formulário → Detalhe;
 * Lista → Detalhe tocando num pino.
 */
export function TelaPrincipal() {
  const sessao = useSessao()
  const locais = useLocais()
  const categorias = useCategorias()
  const criarLocal = useCriarLocal()

  const [escolhendo, setEscolhendo] = useState(false)
  const [pontoNovo, setPontoNovo] = useState<PontoNormalizado | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)

  const listaDeLocais = useMemo(() => locais.data ?? [], [locais.data])
  const porCategoria = useMemo(
    () => new Map((categorias.data ?? []).map((categoria) => [categoria.id, categoria])),
    [categorias.data],
  )
  // Ao sair, tudo isto se desfaz sozinho: sem usuário não há tipos nem locais.
  const podeCriar = sessao.usuario !== null && categorias.isSuccess
  const escolhendoPonto = escolhendo && podeCriar
  const formularioAberto = pontoNovo !== null && podeCriar
  const selecionado = listaDeLocais.find((local) => local.id === selecionadoId)

  // Atalhos (docs/05-ux.md): N = novo local; Esc = cancelar a escolha do ponto.
  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && escolhendoPonto) {
        setEscolhendo(false)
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
        setEscolhendo(true)
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [escolhendoPonto, formularioAberto, podeCriar])

  function selecionar(id: string) {
    if (escolhendoPonto) return // escolhendo o ponto, o toque é para o local novo
    setSelecionadoId(id)
  }

  function voltar() {
    const id = selecionadoId
    setSelecionadoId(null)
    if (id) focarPino(id) // quem navega pelo teclado volta para o pino de onde saiu
  }

  async function salvar(dados: DadosDoLocal): Promise<string | null> {
    if (!pontoNovo) return 'Escolha o ponto no mapa de novo.'
    try {
      const local = await criarLocal.mutateAsync(paraNovoLocal(dados, pontoNovo))
      setPontoNovo(null)
      setSelecionadoId(local.id) // o pino já está no mapa; o detalhe abre no painel
      return null
    } catch {
      return ERRO_AO_SALVAR
    }
  }

  return (
    <div className={estilos.app}>
      <header className={estilos.barraSuperior}>
        <h1 className={estilos.titulo}>Mapa de Leonida</h1>
        {podeCriar && (
          <button
            type="button"
            className={estilos.novoLocal}
            aria-pressed={escolhendoPonto}
            onClick={() => setEscolhendo((antes) => !antes)}
          >
            + Novo local
          </button>
        )}
        <BotaoConta />
      </header>

      <main className={sessao.disponivel ? estilos.principalComPainel : estilos.principal}>
        <MapaLeonida
          escolhendoPonto={escolhendoPonto}
          aoEscolherPonto={(ponto) => {
            setEscolhendo(false)
            setPontoNovo(ponto)
          }}
          aoCancelarEscolha={() => setEscolhendo(false)}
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
            aoVoltar={voltar}
            aoTentarDeNovo={() => void locais.refetch()}
          />
        )}
      </main>

      {formularioAberto && (
        <FormularioLocal
          categorias={categorias.data ?? []}
          regioes={regioesUsadas(listaDeLocais)}
          aoSalvar={salvar}
          aoCancelar={() => setPontoNovo(null)}
        />
      )}
    </div>
  )
}
