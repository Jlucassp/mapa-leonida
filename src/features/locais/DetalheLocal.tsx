import { useEffect, useRef } from 'react'
import type { Categoria, Local } from './api'
import { corSegura } from './pino'
import estilos from './locais.module.css'

/** Resultado da última ação no detalhe (mudar posição): sucesso ou erro. */
export type Aviso = { texto: string; erro: boolean }

type Props = {
  local: Local
  categoria: Categoria | undefined
  /** Ligado enquanto o modo de tocar no mapa espera a nova posição deste local. */
  mudandoPosicao: boolean
  aviso: Aviso | null
  aoVoltar: () => void
  aoEditar: () => void
  aoMudarPosicao: () => void
}

/**
 * Tudo sobre um local (RF-13). Os prints entram com a US-09 (#18).
 * Texto do usuário é sempre texto.
 */
export function DetalheLocal({
  local,
  categoria,
  mudandoPosicao,
  aviso,
  aoVoltar,
  aoEditar,
  aoMudarPosicao,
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
          <span
            className={estilos.bolinha}
            style={{ background: corSegura(categoria?.cor) }}
            aria-hidden="true"
          />
          {categoria?.nome ?? 'Outros'}
        </li>
        {local.regiao && <li className={estilos.etiqueta}>{local.regiao}</li>}
        <li className={estilos.etiqueta}>
          {local.status === 'a_confirmar' ? 'A confirmar' : 'Confirmado'}
        </li>
        {local.coletado && <li className={estilos.etiqueta}>Já peguei</li>}
      </ul>

      {/* Logo abaixo das etiquetas: no celular, fica perto do mapa. */}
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
          Mudar posição
        </button>
      </div>

      {aviso && (
        <p
          className={aviso.erro ? estilos.avisoDeErro : estilos.avisoDeSucesso}
          role={aviso.erro ? 'alert' : 'status'}
        >
          {aviso.texto}
        </p>
      )}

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
