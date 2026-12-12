import type { Local } from '../locais/api'
import type { Aviso } from '../locais/CaixaDeAviso'
import estilosDoLocal from '../locais/locais.module.css'
import { useMostrarNaLive, useSobreposicao } from './consultas'

type Props = {
  local: Local
  /** O resultado aparece no detalhe, como o das outras ações. */
  aoAvisar: (aviso: Aviso | null) => void
}

const ERRO = 'Não deu para mudar a live agora. Confira a internet e tente de novo.'

/**
 * "Mostrar na live" (US-17), nas ações do detalhe: liga e desliga (pressionado = este local
 * está na live). Só aparece depois de criar o link em "Na live (OBS)".
 */
export function BotaoDaLive({ local, aoAvisar }: Props) {
  const sobreposicao = useSobreposicao()
  const mostrar = useMostrarNaLive()
  if (!sobreposicao.data) return null

  const naLive = sobreposicao.data.local_id === local.id

  function alternar() {
    if (mostrar.isPending) return
    aoAvisar(null)
    mostrar.mutate(naLive ? null : local.id, {
      onSuccess: () =>
        aoAvisar({
          texto: naLive
            ? `“${local.nome}” saiu da live.`
            : `Na live: o OBS mostra “${local.nome}” em até 5 segundos.`,
          erro: false,
        }),
      onError: () => aoAvisar({ texto: ERRO, erro: true }),
    })
  }

  return (
    <button
      type="button"
      className={estilosDoLocal.acao}
      aria-pressed={naLive}
      aria-disabled={mostrar.isPending}
      onClick={alternar}
    >
      Mostrar na live
    </button>
  )
}
