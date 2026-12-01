import { useEffect, useRef } from 'react'
import type { Categoria, Local } from './api'
import { corSegura } from './pino'
import estilos from './locais.module.css'

type Props = {
  local: Local
  categoria: Categoria | undefined
  aoVoltar: () => void
}

/**
 * Tudo sobre um local (RF-13). Os prints entram com a US-09 (#18).
 * Texto do usuário é sempre texto.
 */
export function DetalheLocal({ local, categoria, aoVoltar }: Props) {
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
