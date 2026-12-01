import estilos from './locais.module.css'

/** Resultado da última ação (mudar posição, excluir): sucesso ou erro. */
export type Aviso = { texto: string; erro: boolean }

/** Sucesso é anunciado como status; erro, como alerta (leitores de tela). */
export function CaixaDeAviso({ aviso }: { aviso: Aviso }) {
  return (
    <p
      className={aviso.erro ? estilos.avisoDeErro : estilos.avisoDeSucesso}
      role={aviso.erro ? 'alert' : 'status'}
    >
      {aviso.texto}
    </p>
  )
}
