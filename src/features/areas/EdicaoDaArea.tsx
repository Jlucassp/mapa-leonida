import { useEffect, useId, useRef } from 'react'
import {
  areaDoRascunho,
  LIMITES_DA_AREA,
  semOUltimoPonto,
  situacaoDaRegiao,
  textoDaDistancia,
  type Rascunho,
} from '../../lib/areas'
import estilos from './areas.module.css'

type Props = {
  nomeDoLocal: string
  rascunho: Rascunho
  /** O local já tem uma área salva: aparece "Tirar a área". */
  temArea: boolean
  aoMudar: (rascunho: Rascunho) => void
  /** "Marcar o centro": um ponto no meio do mapa (onde fica a mira), para quem usa o teclado. */
  aoMarcarCentro: () => void
  aoSalvar: () => void
  aoTirar: () => void
  aoCancelar: () => void
}

/**
 * A faixa do modo "Área" (US-25), no alto do mapa: a forma (Círculo ou Região), o raio numa
 * barra deslizante ou os pontos da região, e Salvar, Tirar e Cancelar (Esc também cancela).
 * Os botões que não valem agora ficam com `aria-disabled` (e não `disabled`): o foco não se
 * perde quando o último ponto sai.
 */
export function EdicaoDaArea({
  nomeDoLocal,
  rascunho,
  temArea,
  aoMudar,
  aoMarcarCentro,
  aoSalvar,
  aoTirar,
  aoCancelar,
}: Props) {
  const id = useId()
  const forma = useRef<HTMLInputElement>(null)
  const pontos = rascunho.pontos.length
  const podeSalvar = areaDoRascunho(rascunho) !== null
  const cheio = pontos >= LIMITES_DA_AREA.pontosMaximos

  // Ao abrir, o foco vem para a forma escolhida (o cartão saiu da frente).
  useEffect(() => {
    forma.current?.focus({ preventScroll: true })
  }, [])

  function mudarForma(tipo: Rascunho['tipo']) {
    aoMudar({ ...rascunho, tipo })
  }

  return (
    <div
      className={estilos.faixa}
      role="group"
      aria-labelledby={`${id}-titulo`}
      data-faixa-da-area=""
    >
      <p className={estilos.titulo}>
        <span id={`${id}-titulo`}>Área de “{nomeDoLocal}”</span>{' '}
        <span className={estilos.esc}>
          <kbd>Esc</kbd> cancela.
        </span>
      </p>

      <fieldset className={estilos.formas}>
        <legend>Forma</legend>
        <label>
          <input
            ref={rascunho.tipo === 'circulo' ? forma : undefined}
            type="radio"
            name={`${id}-forma`}
            checked={rascunho.tipo === 'circulo'}
            onChange={() => mudarForma('circulo')}
          />
          Círculo
        </label>
        <label>
          <input
            ref={rascunho.tipo === 'regiao' ? forma : undefined}
            type="radio"
            name={`${id}-forma`}
            checked={rascunho.tipo === 'regiao'}
            onChange={() => mudarForma('regiao')}
          />
          Região
        </label>
      </fieldset>

      {rascunho.tipo === 'circulo' ? (
        <div className={estilos.raio}>
          <label htmlFor={`${id}-raio`}>Raio</label>
          <input
            id={`${id}-raio`}
            type="range"
            min={LIMITES_DA_AREA.raioMinimoEmMetros}
            max={LIMITES_DA_AREA.raioMaximoEmMetros}
            step={LIMITES_DA_AREA.passoDoRaioEmMetros}
            value={rascunho.raioEmMetros}
            aria-valuetext={textoDaDistancia(rascunho.raioEmMetros)}
            onChange={(evento) =>
              aoMudar({ ...rascunho, raioEmMetros: Number(evento.target.value) })
            }
          />
          <output htmlFor={`${id}-raio`}>{textoDaDistancia(rascunho.raioEmMetros)}</output>
        </div>
      ) : (
        <div className={estilos.regiao}>
          <p role="status" className={estilos.situacao}>
            {situacaoDaRegiao(pontos)}
          </p>
          <div className={estilos.botoes}>
            <button
              type="button"
              aria-disabled={cheio}
              onClick={() => {
                if (!cheio) aoMarcarCentro()
              }}
            >
              Marcar o centro
            </button>
            <button
              type="button"
              aria-disabled={pontos === 0}
              onClick={() => {
                if (pontos > 0) aoMudar(semOUltimoPonto(rascunho))
              }}
            >
              Desfazer ponto
            </button>
            <button
              type="button"
              aria-disabled={pontos === 0}
              onClick={() => {
                if (pontos > 0) aoMudar({ ...rascunho, pontos: [] })
              }}
            >
              Apagar
            </button>
          </div>
        </div>
      )}

      <div className={`${estilos.botoes} ${estilos.fim}`}>
        <button
          type="button"
          className={estilos.primario}
          aria-disabled={!podeSalvar}
          onClick={() => {
            if (podeSalvar) aoSalvar()
          }}
        >
          Salvar área
        </button>
        {temArea && (
          <button type="button" onClick={aoTirar}>
            Tirar a área
          </button>
        )}
        <button type="button" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
