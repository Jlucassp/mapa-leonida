import { useEffect, useRef, type ReactNode } from 'react'
import { rotuloDaClasse, type Classe } from '../../lib/classes'
import type { Papel } from '../conta/papel'
import { GaleriaDePrints, type EstadoDosPrints } from '../prints/GaleriaDePrints'
import type { Categoria, Local } from './api'
import { CaixaDeAviso, type Aviso } from './CaixaDeAviso'
import { temPosicao } from './consultas'
import { IconeDoTipo } from './IconeDoTipo'
import { iconeDoLocal } from './pino'
import estilos from './locais.module.css'

type Props = {
  local: Local
  /**
   * O que dá para fazer (US-22): o admin edita, muda a posição, põe na live e exclui; o
   * usuário padrão sugere uma mudança ou relata um problema; o visitante só vê.
   */
  papel: Papel
  categoria: Categoria | undefined
  /** A classe dentro da categoria (US-18), se tiver: vira uma etiqueta logo depois dela. */
  classe?: Classe | undefined
  /** A mãe da classe, se ela for uma subclasse (#79): "Carros › Coupés" e o ícone da mãe. */
  mae?: Classe | undefined
  /** Os prints do local (US-09), carregados por quem abriu o detalhe. */
  prints: EstadoDosPrints
  /** Ligado enquanto o modo de tocar no mapa espera a nova posição deste local. */
  mudandoPosicao: boolean
  /** Ligado enquanto o "Já peguei" está salvando: outro clique espera. */
  marcandoColetado: boolean
  aviso: Aviso | null
  /** A caixa "Já peguei" salva na hora (US-10, RF-17). */
  aoMarcarColetado: (coletado: boolean) => void
  aoVoltar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
  aoExcluir: () => void
  aoSugerirMudanca: () => void
  aoRelatarProblema: () => void
  /** "Mostrar na live" (US-17), entre as ações, antes de "Excluir". */
  acaoDaLive?: ReactNode
}

/** Tudo sobre um local (RF-13), com os prints (RF-21). Texto do usuário é sempre texto. */
export function DetalheLocal({
  local,
  papel,
  categoria,
  classe,
  mae,
  prints,
  mudandoPosicao,
  marcandoColetado,
  aviso,
  aoMarcarColetado,
  aoVoltar,
  aoEditar,
  aoMudarPosicao,
  aoExcluir,
  aoSugerirMudanca,
  aoRelatarProblema,
  acaoDaLive,
}: Props) {
  const artigo = useRef<HTMLElement>(null)

  // Abriu (ou trocou de local): o foco vem para cá, e o leitor de tela anuncia o nome.
  useEffect(() => {
    artigo.current?.focus()
  }, [local.id])

  return (
    <article
      ref={artigo}
      tabIndex={-1}
      className={estilos.detalhe}
      aria-labelledby={`local-${local.id}`}
    >
      <button type="button" className={estilos.voltar} onClick={aoVoltar}>
        ← Voltar
      </button>

      <h2 id={`local-${local.id}`}>{local.nome}</h2>

      <ul className={estilos.etiquetas} aria-label="Sobre o local">
        <li className={estilos.etiqueta}>
          <IconeDoTipo
            className={estilos.icone}
            icone={iconeDoLocal(classe, categoria, mae)}
            cor={categoria?.cor}
          />
          {categoria?.nome ?? 'Outros'}
        </li>
        {classe && <li className={estilos.etiqueta}>{rotuloDaClasse(classe, mae)}</li>}
        {local.regiao && <li className={estilos.etiqueta}>{local.regiao}</li>}
        <li className={estilos.etiqueta}>
          {local.status === 'a_confirmar' ? 'A confirmar' : 'Confirmado'}
        </li>
      </ul>

      {/* Como no protótipo: logo abaixo das etiquetas. aria-disabled (e não disabled) para
          não perder o foco enquanto salva. É de cada conta (#80): sem login, não aparece. */}
      {papel !== 'visitante' && (
        <label className={estilos.jaPeguei}>
          <input
            type="checkbox"
            checked={local.coletado}
            aria-disabled={marcandoColetado}
            onChange={(evento) => {
              if (!marcandoColetado) aoMarcarColetado(evento.target.checked)
            }}
          />
          Já peguei
        </label>
      )}

      {!temPosicao(local) && (
        <p className={estilos.suave}>Este local ainda não tem posição no mapa.</p>
      )}

      {/* Logo abaixo das etiquetas: no celular, fica perto do mapa. */}
      {papel === 'admin' && (
        <div className={estilos.acoes}>
          <button type="button" className={estilos.acaoPrincipal} onClick={aoEditar}>
            Editar
          </button>
          <button
            type="button"
            className={estilos.acao}
            aria-pressed={mudandoPosicao}
            onClick={aoMudarPosicao}
          >
            {temPosicao(local) ? 'Mudar posição' : 'Posicionar no mapa'}
          </button>
          {acaoDaLive}
          <button type="button" className={estilos.acao} onClick={aoExcluir}>
            Excluir
          </button>
        </div>
      )}
      {papel === 'usuario' && (
        <div className={estilos.acoes}>
          <button type="button" className={estilos.acaoPrincipal} onClick={aoSugerirMudanca}>
            Sugerir mudança
          </button>
          <button type="button" className={estilos.acao} onClick={aoRelatarProblema}>
            Relatar problema
          </button>
        </div>
      )}
      {papel === 'visitante' && (
        <p className={estilos.suave}>Entre para marcar o que já pegou e sugerir mudanças.</p>
      )}

      {aviso && <CaixaDeAviso aviso={aviso} />}

      <GaleriaDePrints prints={prints} nomeDoLocal={local.nome} />

      <section className={estilos.bloco}>
        <h3>O que tem aqui</h3>
        {local.itens.length > 0 ? (
          <ul>
            {local.itens.map((item, indice) => (
              <li key={indice}>{item}</li>
            ))}
          </ul>
        ) : (
          <p className={estilos.suave}>Nada anotado ainda.</p>
        )}
      </section>

      {local.detalhes && (
        <section className={estilos.bloco}>
          <h3>Como chegar / como pegar</h3>
          <p className={estilos.textoLivre}>{local.detalhes}</p>
        </section>
      )}

      {local.pauta && (
        <section className={estilos.bloco}>
          <h3>Ideia de vídeo</h3>
          <p className={estilos.textoLivre}>{local.pauta}</p>
        </section>
      )}
    </article>
  )
}
