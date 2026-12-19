import { useEffect, useId, useRef, type ReactNode } from 'react'
import { descreverArea, lerArea } from '../../lib/areas'
import { lerCaracteristicas } from '../../lib/caracteristicas'
import { rotuloDaClasse, type Classe } from '../../lib/classes'
import type { EtapaDoLocal } from '../../lib/etapas'
import { etiquetasDosItens } from '../../lib/itens'
import type { Papel } from '../conta/papel'
import { FaixasDasEtapas } from '../etapas/FaixasDasEtapas'
import { CapaDosPrints, type EstadoDosPrints } from '../prints/CapaDosPrints'
import type { Categoria, Local } from './api'
import { CaixaDeAviso, type Aviso } from './CaixaDeAviso'
import { Caracteristicas } from './Caracteristicas'
import { temPosicao } from './consultas'
import { Etiquetas } from './Etiquetas'
import { IconeDaAcao, type NomeDaAcao } from './IconeDaAcao'
import { IconeDoTipo } from './IconeDoTipo'
import { iconeDoLocal } from './pino'
import estilos from './cartao.module.css'

type Props = {
  local: Local
  /**
   * O que dá para fazer (US-22): o admin edita, muda a posição, desenha a área (US-25), põe
   * na live e exclui; o
   * usuário padrão sugere uma mudança ou relata um problema; o visitante só vê.
   */
  papel: Papel
  categoria: Categoria | undefined
  /** A classe dentro da categoria (US-18), se tiver: vem com o ícone, logo abaixo do nome. */
  classe?: Classe | undefined
  /** A mãe da classe, se ela for uma subclasse (#79): "Carros › Coupés" e o ícone da mãe. */
  mae?: Classe | undefined
  /** Os prints do local (US-09), carregados por quem abriu o cartão. */
  prints: EstadoDosPrints
  /** Ligado enquanto o "Encontrado" está salvando: outro clique espera. */
  marcandoColetado: boolean
  aviso: Aviso | null
  /**
   * Cada pedido (um objeto novo) traz o foco para o cartão: ao abrir e ao tocar de novo no
   * pino do cartão aberto. O leitor de tela anuncia o nome. Com `foco`, vai para o botão com
   * esse `data-foco` (o ‹ ou › da etapa que abriu este cartão, #95).
   */
  pedidoDeFoco: { foco?: string | undefined }
  /**
   * A cor de cada ícone que as etiquetas das características podem usar (#97): a da categoria
   * que usa o ícone. Sem ela, o círculo fica cinza.
   */
  coresDosIcones?: ReadonlyMap<string, string>
  /** As sequências em que o local está (#95, US-27): uma faixa "Nome · 1 de 3" para cada. */
  etapas?: readonly EtapaDoLocal[]
  /** ‹ ou › de uma faixa: abre o cartão da outra etapa, com o foco no botão `foco`. */
  aoIrParaEtapa?: (localId: string, foco: string) => void
  /** A caixa "Encontrado" salva na hora (US-10, RF-17). */
  aoMarcarColetado: (coletado: boolean) => void
  aoFechar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
  /** "Desenhar a área" ou "Mudar a área" (US-25): só com posição (a área fica em volta do pino). */
  aoEditarArea: () => void
  aoExcluir: () => void
  aoSugerirMudanca: () => void
  aoRelatarProblema: () => void
  /** "Mostrar na live" (US-17), entre as ações, antes de "Excluir". */
  acaoDaLive?: ReactNode
  /** Sem posição (US-08): no canto do mapa, em vez de em cima do pino. */
  noCanto?: boolean
}

/**
 * O cartão do local (US-24, RF-13), como no mapa do jogo: os prints no alto, um de cada vez
 * (RF-21, #95), o nome, a classe com o ícone, os itens em etiquetas e a descrição (#93), as
 * etapas (#95) e a caixa "Encontrado", com as ações em botões pequenos.
 * Em cima do pino, quem o põe na tela é o CartaoNoMapa; sem posição, ele fica no canto do mapa.
 * Texto do usuário é sempre texto.
 */
export function CartaoDoLocal({
  local,
  papel,
  categoria,
  classe,
  mae,
  prints,
  marcandoColetado,
  aviso,
  pedidoDeFoco,
  coresDosIcones = SEM_CORES,
  etapas = SEM_ETAPAS,
  aoIrParaEtapa = NADA,
  aoMarcarColetado,
  aoFechar,
  aoEditar,
  aoMudarPosicao,
  aoEditarArea,
  aoExcluir,
  aoSugerirMudanca,
  aoRelatarProblema,
  acaoDaLive,
  noCanto = false,
}: Props) {
  const artigo = useRef<HTMLElement>(null)
  const idDoNome = useId()

  // Abriu, trocou de local ou tocaram de novo no pino: o foco vem para cá. Sem rolar: dentro do
  // mapa, rolar o contêiner do Leaflet tiraria os blocos do lugar. Vindo de uma etapa, o foco
  // fica no ‹ ou › dela (apertar de novo segue em frente).
  useEffect(() => {
    const pedido = pedidoDeFoco.foco
    const botao = pedido
      ? [...(artigo.current?.querySelectorAll<HTMLElement>('[data-foco]') ?? [])].find(
          (elemento) => elemento.dataset['foco'] === pedido,
        )
      : undefined
    ;(botao ?? artigo.current)?.focus({ preventScroll: true })
  }, [local.id, pedidoDeFoco])

  const posicionado = temPosicao(local)
  const area = posicionado ? lerArea(local.area) : null
  const sobre = [
    classe ? (categoria?.nome ?? 'Outros') : null,
    local.regiao || null,
    local.status === 'a_confirmar' ? 'A confirmar' : 'Confirmado',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <article
      ref={artigo}
      tabIndex={-1}
      className={noCanto ? `${estilos.cartao} ${estilos.noCanto}` : estilos.cartao}
      aria-labelledby={idDoNome}
    >
      {/* Primeiro no Tab; no canto de cima, por cima do print. */}
      <BotaoDaAcao nome="fechar" texto="Fechar" className={estilos.fechar} aoTocar={aoFechar} />

      {/* Outro local, outros prints: a capa começa do primeiro. */}
      <CapaDosPrints key={local.id} prints={prints} nomeDoLocal={local.nome} />

      <div className={estilos.corpo}>
        <header className={estilos.cabecalho}>
          <h2 id={idDoNome}>{local.nome}</h2>
          <p className={estilos.classe}>
            <IconeDoTipo
              className={estilos.icone}
              icone={iconeDoLocal(classe, categoria, mae)}
              cor={categoria?.cor}
            />
            {classe ? rotuloDaClasse(classe, mae) : (categoria?.nome ?? 'Outros')}
          </p>
          <p className={estilos.sobre}>{sobre}</p>
        </header>

        {!posicionado && <p className={estilos.suave}>Este local ainda não tem posição no mapa.</p>}
        {area && <p className={estilos.suave}>{descreverArea(area)}</p>}

        {/* Sem títulos (#93): as etiquetas dos itens e, logo abaixo, a descrição. */}
        <Etiquetas etiquetas={etiquetasDosItens(local.itens)} className={estilos.etiquetas} />
        {local.detalhes && <p className={estilos.textoLivre}>{local.detalhes}</p>}
        {/* As características (#97): "ESTILO ….. Lembrancinhas", antes da pauta e das etapas. */}
        <Caracteristicas
          caracteristicas={lerCaracteristicas(local.caracteristicas)}
          coresDosIcones={coresDosIcones}
        />

        {local.pauta && (
          <section className={estilos.bloco}>
            <h3>Ideia de vídeo</h3>
            <p className={estilos.textoLivre}>{local.pauta}</p>
          </section>
        )}
      </div>

      {/* Fora da parte que rola, como o aviso: as etapas ficam sempre à vista (#95). */}
      <FaixasDasEtapas etapas={etapas} aoIrPara={aoIrParaEtapa} />

      {/* Fora da parte que rola: o resultado da ação fica à vista, perto dos botões. */}
      {aviso && (
        <div className={estilos.aviso}>
          <CaixaDeAviso aviso={aviso} />
        </div>
      )}

      <footer className={estilos.rodape}>
        {/* aria-disabled (e não disabled) para não perder o foco enquanto salva. É de cada conta
            (#80): sem login, não aparece. */}
        {papel === 'visitante' ? (
          <p className={estilos.convite}>
            Entre para marcar o que já encontrou e sugerir mudanças.
          </p>
        ) : (
          <label className={estilos.encontrado}>
            <input
              type="checkbox"
              checked={local.coletado}
              aria-disabled={marcandoColetado}
              onChange={(evento) => {
                if (!marcandoColetado) aoMarcarColetado(evento.target.checked)
              }}
            />
            Encontrado
          </label>
        )}

        {papel === 'admin' && (
          <div className={estilos.acoes} role="group" aria-label="Ações do local">
            <BotaoDaAcao nome="editar" texto="Editar" aoTocar={aoEditar} />
            <BotaoDaAcao
              nome="mudarPosicao"
              texto={posicionado ? 'Mudar posição' : 'Posicionar no mapa'}
              aoTocar={aoMudarPosicao}
            />
            {posicionado && (
              <BotaoDaAcao
                nome="area"
                texto={area ? 'Mudar a área' : 'Desenhar a área'}
                aoTocar={aoEditarArea}
              />
            )}
            {acaoDaLive}
            <BotaoDaAcao nome="excluir" texto="Excluir" aoTocar={aoExcluir} />
          </div>
        )}
        {papel === 'usuario' && (
          <div className={estilos.acoes} role="group" aria-label="Ações do local">
            <BotaoDaAcao nome="sugerirMudanca" texto="Sugerir mudança" aoTocar={aoSugerirMudanca} />
            <BotaoDaAcao
              nome="relatarProblema"
              texto="Relatar problema"
              aoTocar={aoRelatarProblema}
            />
          </div>
        )}
      </footer>
    </article>
  )
}

const SEM_ETAPAS: readonly EtapaDoLocal[] = []
const SEM_CORES: ReadonlyMap<string, string> = new Map()
const NADA = () => {}

type PropsDoBotao = {
  nome: NomeDaAcao
  /** O nome do botão, para o leitor de tela e para quem passa o mouse (`title`). */
  texto: string
  aoTocar: () => void
  /** Ligado (`aria-pressed`): "Mostrar na live" com o local na live. */
  pressionado?: boolean | undefined
  /** Esperando o banco: o clique não faz nada, mas o foco fica (aria-disabled). */
  esperando?: boolean | undefined
  className?: string | undefined
}

/** Um botão pequeno do cartão: só o ícone, com 44 px de alvo e o nome no rótulo. */
export function BotaoDaAcao({
  nome,
  texto,
  aoTocar,
  pressionado,
  esperando,
  className,
}: PropsDoBotao) {
  return (
    <button
      type="button"
      className={className ?? estilos.acao}
      aria-label={texto}
      title={texto}
      aria-pressed={pressionado}
      aria-disabled={esperando}
      onClick={aoTocar}
    >
      <IconeDaAcao nome={nome} />
    </button>
  )
}
