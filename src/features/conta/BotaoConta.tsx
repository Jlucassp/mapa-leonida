import { useState } from 'react'
import { JanelaEntrar } from './JanelaEntrar'
import { useSessao } from './sessao'
import estilos from './conta.module.css'

/**
 * Canto direito da barra superior: "Entrar" ou "Sair" (US-02, RF-40, RF-42). Logado, só o
 * botão: nem o e-mail nem o usuário do GitHub, nem num título, porque a tela do mapa vai para
 * a live (#67, RNF-08).
 */
export function BotaoConta() {
  const { disponivel, carregando, usuario, erroDoLink, esquecerErroDoLink, sair } = useSessao()
  const [janelaAberta, setJanelaAberta] = useState(false)
  const [erroAoSair, setErroAoSair] = useState<string | null>(null)

  if (!disponivel) return null
  // Enquanto confere a sessão salva, guarda o lugar do botão para a barra não pular.
  if (carregando) return <span className={estilos.reserva} aria-hidden="true" />

  if (usuario) {
    return (
      <div className={estilos.conta}>
        <button
          type="button"
          className={estilos.botaoBarra}
          onClick={() => void sair().then(setErroAoSair)}
        >
          Sair
        </button>
        {erroAoSair && (
          <span className={estilos.erroNaBarra} role="alert">
            {erroAoSair}
          </span>
        )}
      </div>
    )
  }

  return (
    <>
      <button type="button" className={estilos.botaoBarra} onClick={() => setJanelaAberta(true)}>
        Entrar
      </button>
      <JanelaEntrar
        // Um link que falhou já abre a janela, com o aviso e o jeito de pedir outro.
        aberta={janelaAberta || erroDoLink !== null}
        aoFechar={() => {
          setJanelaAberta(false)
          esquecerErroDoLink()
        }}
      />
    </>
  )
}
