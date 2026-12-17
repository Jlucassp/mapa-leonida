// Os desenhos dos botões pequenos do cartão do local (US-24): só traço, na cor do texto, como os
// controles do mapa. O nome do botão vai no rótulo (o ícone é enfeite).
const DESENHOS = {
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  editar: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  mudarPosicao: (
    <>
      <path d="M12 3v18M3 12h18" />
      <path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
    </>
  ),
  // A área (US-25): o círculo tracejado em volta do ponto, como as áreas no mapa.
  area: (
    <>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="3.3 2.4" />
      <circle cx="12" cy="12" r="1.6" />
    </>
  ),
  live: (
    <>
      <circle cx="12" cy="12" r="2" />
      <path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8" />
    </>
  ),
  excluir: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
    </>
  ),
  sugerirMudanca: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  relatarProblema: (
    <>
      <path d="M12 3.5L2.5 20h19z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </>
  ),
}

export type NomeDaAcao = keyof typeof DESENHOS

type Props = { nome: NomeDaAcao; className?: string | undefined }

export function IconeDaAcao({ nome, className }: Props) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {DESENHOS[nome]}
    </svg>
  )
}
