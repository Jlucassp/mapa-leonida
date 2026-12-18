import type { EtapaDoLocal } from '../../lib/etapas'
import estilos from './etapas.module.css'

type Sentido = 'anterior' | 'proxima'

/**
 * O botão que fica com o foco no cartão da etapa aberta por ele: apertar de novo segue em frente
 * (ou volta), sem caçar o botão.
 */
function focoDaEtapa(sequenciaId: string, sentido: Sentido): string {
  return `etapa-${sentido}-${sequenciaId}`
}

type Props = {
  etapas: readonly EtapaDoLocal[]
  /** Abre o cartão de outra etapa (o mapa voa até lá), com o foco no botão `foco`. */
  aoIrPara: (localId: string, foco: string) => void
}

/**
 * As faixas das etapas no cartão do local (#95, US-27), uma por sequência:
 * "‹ Letal por Natureza · 1 de 3 ›". ‹ e › abrem o cartão da etapa de antes ou de depois. Sem
 * sequências, nada.
 */
export function FaixasDasEtapas({ etapas, aoIrPara }: Props) {
  if (etapas.length === 0) return null
  return (
    <ul className={estilos.faixas} aria-label="Etapas">
      {etapas.map((etapa) => (
        <li key={etapa.sequenciaId} className={estilos.faixa}>
          <BotaoDaEtapa etapa={etapa} sentido="anterior" aoIrPara={aoIrPara} />
          {/* Muda ao passar de etapa (o foco fica no botão): o leitor de tela lê a posição nova. */}
          <p className={estilos.textoDaFaixa} aria-live="polite" aria-atomic="true">
            <span className={estilos.nomeDaSequencia}>{etapa.nome}</span>
            <span className={estilos.posicaoNaSequencia}>
              {' · '}
              {etapa.posicao} de {etapa.total}
            </span>
          </p>
          <BotaoDaEtapa etapa={etapa} sentido="proxima" aoIrPara={aoIrPara} />
        </li>
      ))}
    </ul>
  )
}

type PropsDoBotao = {
  etapa: EtapaDoLocal
  sentido: Sentido
  aoIrPara: (localId: string, foco: string) => void
}

/** ‹ ou ›: no começo (ou no fim) da sequência, fica apagado, mas com o foco (aria-disabled). */
function BotaoDaEtapa({ etapa, sentido, aoIrPara }: PropsDoBotao) {
  const destino = sentido === 'anterior' ? etapa.anterior : etapa.proxima
  const qual = sentido === 'anterior' ? 'Etapa anterior' : 'Próxima etapa'
  const texto = destino
    ? `${qual} de “${etapa.nome}”: ${destino.nome}`
    : `${qual} de “${etapa.nome}”`
  const foco = focoDaEtapa(etapa.sequenciaId, sentido)
  return (
    <button
      type="button"
      className={estilos.botaoDaEtapa}
      aria-label={texto}
      title={texto}
      aria-disabled={destino === null}
      data-foco={foco}
      onClick={() => {
        if (destino) aoIrPara(destino.id, foco)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={sentido === 'anterior' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}
