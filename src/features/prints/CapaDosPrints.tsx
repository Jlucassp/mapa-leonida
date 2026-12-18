import { useEffect, useRef, useState } from 'react'
import type { PrintComUrl } from './api'
import { DESLIZE, TelaCheia } from './TelaCheia'
import estilos from './prints.module.css'

/** O que o cartão sabe dos prints do local aberto (a consulta fica em quem abriu). */
export type EstadoDosPrints = {
  lista: readonly PrintComUrl[]
  carregando: boolean
  erro: boolean
  aoTentarDeNovo: () => void
}

type Props = { prints: EstadoDosPrints; nomeDoLocal: string }

/**
 * Os prints no alto do cartão do local (US-24, RF-21), como no mapa do jogo, um de cada vez.
 * Com mais de um, passam pelos botões ‹ › em cima da imagem ou deslizando para o lado no
 * celular (#95), e o canto diz "1 de 3". A altura acompanha cada imagem (a largura é a do
 * cartão). Tocar na imagem abre a tela cheia no print que está à vista; ao fechar, a capa fica
 * no último visto lá. Sem prints, não mostra nada.
 */
export function CapaDosPrints({ prints, nomeDoLocal }: Props) {
  const [aberto, setAberto] = useState(false)
  const [indice, setIndice] = useState(0)
  // Onde o dedo (ou o mouse) desceu: um deslize troca de print e não abre a tela cheia.
  const inicioDoDeslize = useRef<number | null>(null)
  const total = prints.lista.length
  // A lista pode encolher (um print excluído em Editar): fica no último que sobrou.
  const posicao = Math.min(indice, Math.max(total - 1, 0))
  const atual = prints.lista[posicao]
  const temAnterior = posicao > 0
  const temProximo = posicao < total - 1

  // O próximo já vem carregando: ao passar, ele aparece na hora.
  const urlDoProximo = prints.lista[posicao + 1]?.url
  useEffect(() => {
    if (!urlDoProximo) return
    const imagem = new Image()
    imagem.src = urlDoProximo
  }, [urlDoProximo])

  if (prints.carregando) {
    return (
      <p className={estilos.ajudaDaCapa} role="status">
        Carregando os prints…
      </p>
    )
  }
  if (prints.erro) {
    return (
      <div className={estilos.errosDaCapa} role="alert">
        <p>Não deu para carregar os prints.</p>
        <button type="button" className={estilos.tentarDeNovo} onClick={prints.aoTentarDeNovo}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!atual) return null

  const irPara = (novo: number) => setIndice(Math.max(0, Math.min(total - 1, novo)))

  return (
    <>
      <div
        className={total > 1 ? `${estilos.capa} ${estilos.comSetas}` : estilos.capa}
        onPointerDown={(evento) => {
          inicioDoDeslize.current = evento.isPrimary ? evento.clientX : null
        }}
        onPointerUp={(evento) => {
          const inicio = inicioDoDeslize.current
          if (inicio === null || !evento.isPrimary) return
          const deslize = evento.clientX - inicio
          if (deslize > DESLIZE) irPara(posicao - 1)
          if (deslize < -DESLIZE) irPara(posicao + 1)
        }}
      >
        <button
          type="button"
          className={estilos.abrirPrint}
          aria-label={`Abrir print ${posicao + 1} de ${total}`}
          onClick={(evento) => {
            // O clique que fecha um deslize não abre (o do teclado, `detail` 0, sempre abre).
            const inicio = inicioDoDeslize.current
            const deslizou =
              evento.detail !== 0 && inicio !== null && Math.abs(evento.clientX - inicio) > DESLIZE
            if (!deslizou) setAberto(true)
          }}
        >
          {atual.url ? (
            <img
              // Um <img> por print: o espaço já é o da imagem nova enquanto ela carrega.
              key={atual.id}
              src={atual.url}
              alt=""
              width={atual.largura ?? undefined}
              height={atual.altura ?? undefined}
              decoding="async"
              draggable={false}
            />
          ) : (
            <span className={estilos.semImagem}>Print {posicao + 1}</span>
          )}
        </button>
        {total > 1 && (
          <>
            {/* aria-disabled (e não disabled): no fim da lista, o botão não perde o foco. */}
            <button
              type="button"
              className={`${estilos.setaDaCapa} ${estilos.paraTras}`}
              aria-label="Print anterior"
              title="Print anterior"
              aria-disabled={!temAnterior}
              onClick={() => temAnterior && irPara(posicao - 1)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              className={`${estilos.setaDaCapa} ${estilos.paraFrente}`}
              aria-label="Próximo print"
              title="Próximo print"
              aria-disabled={!temProximo}
              onClick={() => temProximo && irPara(posicao + 1)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <span className={estilos.quantosPrints} aria-live="polite">
              {posicao + 1} de {total}
            </span>
          </>
        )}
      </div>
      {aberto && (
        <TelaCheia
          prints={prints.lista}
          inicial={posicao}
          nomeDoLocal={nomeDoLocal}
          aoFechar={(ultimo) => {
            setAberto(false)
            setIndice(ultimo)
          }}
        />
      )}
    </>
  )
}
