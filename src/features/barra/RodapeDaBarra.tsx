import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Classe } from '../../lib/classes'
import { BotaoConta } from '../conta/BotaoConta'
import type { Papel } from '../conta/papel'
import { useSessao } from '../conta/sessao'
import { JanelaDeDados } from '../dados/JanelaDeDados'
import type { Categoria, Local } from '../locais/api'
import { JanelaDaLive } from '../obs/JanelaDaLive'
import { BotaoDeSugestoes } from '../sugestoes/BotaoDeSugestoes'
import type { Sugestao } from '../sugestoes/dados'
import estilos from './barra.module.css'

type Props = {
  papel: Papel
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  classes: ReadonlyMap<string, Classe>
  /** Só o admin: "Ajustar e aprovar" abre o formulário do local com a sugestão. */
  aoAjustar: (sugestao: Sugestao) => void
}

/**
 * O rodapé da barra lateral (US-23). Sem login: o convite e "Entrar". Logado: "Sugestões"
 * (US-22) e o "Menu", com "Na live (OBS)" (US-17) e "Exportar e importar" (US-15) para o
 * admin, e "Sair" para todos.
 */
export function RodapeDaBarra({ papel, locais, categorias, classes, aoAjustar }: Props) {
  const { carregando } = useSessao()
  // Enquanto confere a sessão salva, só guarda o lugar do botão (o BotaoConta).
  if (carregando) return <BotaoConta />
  if (papel === 'visitante') {
    return (
      <>
        <p className={estilos.convite}>Entre para marcar o que já encontrou e sugerir locais.</p>
        <BotaoConta />
      </>
    )
  }
  return (
    <>
      <BotaoDeSugestoes
        papel={papel}
        locais={locais}
        categorias={categorias}
        classes={classes}
        aoAjustar={aoAjustar}
      />
      <MenuDaConta papel={papel} locais={locais} categorias={categorias} classes={classes} />
    </>
  )
}

type Janela = 'live' | 'dados'

/**
 * O "Menu" do rodapé: um botão que abre e fecha a lista (Esc ou um toque fora também fecham).
 * A lista vem depois do botão (o Tab segue para ela) e aparece acima dele, pelo CSS. As janelas
 * que ele abre ficam fora da lista: ao fechar, o foco volta para o "Menu".
 */
function MenuDaConta({
  papel,
  locais,
  categorias,
  classes,
}: Omit<Props, 'aoAjustar' | 'papel'> & { papel: 'usuario' | 'admin' }) {
  const id = useId()
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const [aberto, setAberto] = useState(false)
  const [janela, setJanela] = useState<Janela | null>(null)
  const admin = papel === 'admin'

  // Um toque fora do menu fecha a lista.
  useEffect(() => {
    if (!aberto) return
    function fora(evento: PointerEvent) {
      if (evento.target instanceof Node && !caixa.current?.contains(evento.target)) {
        setAberto(false)
      }
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  // Esc fecha a lista e devolve o foco ao "Menu". Fica no próprio menu (antes dos do React) e
  // para ali: na gaveta do celular, o Esc fecha só o menu, não a gaveta.
  useEffect(() => {
    const elemento = caixa.current
    if (!aberto || !elemento) return
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopPropagation()
      setAberto(false)
      botao.current?.focus()
    }
    elemento.addEventListener('keydown', aoTeclar)
    return () => elemento.removeEventListener('keydown', aoTeclar)
  }, [aberto])

  function abrirJanela(qual: Janela) {
    setAberto(false)
    setJanela(qual)
  }

  function fecharJanela() {
    flushSync(() => setJanela(null))
    botao.current?.focus()
  }

  return (
    <div ref={caixa} className={estilos.menu}>
      <button
        ref={botao}
        type="button"
        className={estilos.botaoDoMenu}
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        onClick={() => setAberto((antes) => !antes)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        Menu
      </button>
      {aberto && (
        <div id={id} className={estilos.itensDoMenu}>
          {admin && (
            <>
              <button
                type="button"
                className={estilos.itemDoMenu}
                onClick={() => abrirJanela('live')}
              >
                Na live (OBS)
              </button>
              <button
                type="button"
                className={estilos.itemDoMenu}
                onClick={() => abrirJanela('dados')}
              >
                Exportar e importar
              </button>
            </>
          )}
          <BotaoConta classeDoBotao={estilos.itemDoMenu} />
        </div>
      )}
      {janela === 'live' && <JanelaDaLive locais={locais} aoFechar={fecharJanela} />}
      {janela === 'dados' && (
        <JanelaDeDados
          locais={locais}
          categorias={categorias}
          classes={classes}
          aoFechar={fecharJanela}
        />
      )}
    </div>
  )
}
