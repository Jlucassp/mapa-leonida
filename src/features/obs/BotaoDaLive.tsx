import type { Local } from '../locais/api'
import type { Aviso } from '../locais/CaixaDeAviso'
import { BotaoDaAcao } from '../locais/CartaoDoLocal'
import { useMostrarNaLive, useSobreposicao } from './consultas'

type Props = {
  local: Local
  /** O resultado aparece no cartão do local, como o das outras ações. */
  aoAvisar: (aviso: Aviso | null) => void
}

const ERRO = 'Não deu para mudar a live agora. Confira a internet e tente de novo.'

/**
 * "Mostrar na live" (US-17), nos botões pequenos do cartão do local (US-24): liga e desliga
 * (pressionado = este local está na live). Só aparece depois de criar o link em "Na live (OBS)".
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
    <BotaoDaAcao
      nome="live"
      texto="Mostrar na live"
      pressionado={naLive}
      esperando={mostrar.isPending}
      aoTocar={alternar}
    />
  )
}
