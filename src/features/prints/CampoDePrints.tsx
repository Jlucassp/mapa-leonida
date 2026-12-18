import { useId } from 'react'
import type { PrintComUrl } from './api'
import { LIMITES_DOS_PRINTS } from './comprimir'
import type { PrintsDoFormulario } from './usePrintsDoFormulario'
import estilos from './prints.module.css'

type Props = {
  existentes: readonly PrintComUrl[]
  prints: PrintsDoFormulario
  /** Enquanto salva, nada muda (os prints estão sendo enviados). */
  bloqueado: boolean
  /**
   * Os que já existem podem ser marcados para sair. Numa sugestão de mudança (#80), não:
   * aparecem só para contar e para mostrar o que o local já tem.
   */
  podeRemover?: boolean
}

/**
 * Campo "Prints" do formulário do local (US-09, RF-20 e RF-22): escolher vários de uma vez (ou
 * colar com Ctrl+V, #93, que o formulário passa para cá), tirar um novo antes de salvar e marcar
 * um que já existe para sair.
 */
export function CampoDePrints({ existentes, prints, bloqueado, podeRemover = true }: Props) {
  const id = useId()
  const cheio = prints.vagas <= 0
  const temMiniaturas = existentes.length > 0 || prints.novos.length > 0

  return (
    <fieldset className={estilos.campo} aria-describedby={`${id}-ajuda`}>
      <legend>
        Prints{' '}
        <span className={estilos.contagem}>
          {prints.total} de {LIMITES_DOS_PRINTS.porLocal}
        </span>
      </legend>

      {temMiniaturas && (
        <ul className={estilos.miniaturasDoFormulario} aria-label="Prints do local">
          {existentes.map((print, indice) => {
            const sai = prints.removidos.has(print.id)
            return (
              <li key={print.id} className={sai ? estilos.vaiSair : undefined}>
                {print.url ? (
                  <img src={print.url} alt={`Print ${indice + 1}`} loading="lazy" />
                ) : (
                  <span className={estilos.semImagem}>Print {indice + 1}</span>
                )}
                {podeRemover && (
                  <button
                    type="button"
                    disabled={bloqueado}
                    aria-pressed={sai}
                    onClick={() => prints.alternarRemocao(print.id)}
                  >
                    {sai ? 'Manter' : 'Remover'}
                  </button>
                )}
              </li>
            )
          })}
          {prints.novos.map((print) => (
            <li key={print.id} className={estilos.novo}>
              <img src={print.previa} alt={`Novo: ${print.nome}`} />
              <button
                type="button"
                disabled={bloqueado}
                aria-label={`Tirar ${print.nome}`}
                onClick={() => prints.tirarNovo(print.id)}
              >
                Tirar
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className={estilos.escolher} htmlFor={`${id}-arquivos`}>
        Escolher prints (pode escolher vários)
      </label>
      <input
        id={`${id}-arquivos`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={bloqueado || cheio || prints.preparando !== null}
        onChange={(evento) => {
          const arquivos = [...(evento.target.files ?? [])]
          evento.target.value = '' // escolher o mesmo arquivo de novo também dispara
          void prints.escolher(arquivos)
        }}
      />

      <p id={`${id}-ajuda`} className={estilos.ajuda}>
        Até {LIMITES_DOS_PRINTS.porLocal} por local. JPG, PNG ou WebP; imagens grandes são reduzidas
        antes de enviar. Também dá para colar uma imagem copiada (Ctrl+V). Os prints só são enviados
        ao salvar.
      </p>

      {prints.preparando && (
        <p className={estilos.ajuda} role="status">
          Preparando {Math.min(prints.preparando.feitos + 1, prints.preparando.total)} de{' '}
          {prints.preparando.total}…
        </p>
      )}
      {prints.erros.length > 0 && (
        <div className={estilos.erros} role="alert">
          {prints.erros.map((erro) => (
            <p key={erro}>{erro}</p>
          ))}
        </div>
      )}
    </fieldset>
  )
}
