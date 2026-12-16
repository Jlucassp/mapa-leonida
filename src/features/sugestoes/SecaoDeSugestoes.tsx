import { useId, useMemo, useState } from 'react'
import type { Classe } from '../../lib/classes'
import type { Categoria, Local } from '../locais/api'
import { useSugestoes } from './consultas'
import type { Sugestao } from './dados'
import { JanelaDeSugestoes } from './JanelaDeSugestoes'
import estilos from './sugestoes.module.css'

type Props = {
  papel: 'admin' | 'usuario'
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  classes: ReadonlyMap<string, Classe>
  /** Só o admin: "Ajustar e aprovar" abre o formulário do local com a sugestão. */
  aoAjustar: (sugestao: Sugestao) => void
}

/**
 * "Sugestões" (US-22), no fim do painel: o admin vê quantas aguardam e abre a lista para
 * decidir; o usuário padrão abre as dele, com a situação de cada uma.
 */
export function SecaoDeSugestoes({ papel, locais, categorias, classes, aoAjustar }: Props) {
  const idDoTitulo = useId()
  const sugestoes = useSugestoes()
  const [aberta, setAberta] = useState(false)
  const porId = useMemo(() => new Map(locais.map((local) => [local.id, local])), [locais])
  const aguardando = (sugestoes.data ?? []).filter((item) => item.situacao === 'aguardando').length
  const admin = papel === 'admin'

  return (
    <section className={estilos.secao} aria-labelledby={idDoTitulo}>
      <h2 id={idDoTitulo} className={estilos.titulo}>
        {admin ? 'Sugestões' : 'Suas sugestões'}
      </h2>
      <p className={estilos.ajuda}>
        {admin
          ? 'Locais novos, mudanças e problemas que quem usa o mapa mandou. Nada entra no mapa antes de você aprovar.'
          : 'Sugira um local novo (no alto da tela) ou uma mudança num local (no detalhe dele). Elas entram no mapa quando o admin aprovar.'}
      </p>
      <button type="button" className={estilos.botao} onClick={() => setAberta(true)}>
        {admin
          ? `Ver sugestões (${aguardando} aguardando)`
          : `Ver suas sugestões${aguardando > 0 ? ` (${aguardando} aguardando)` : ''}`}
      </button>
      {aberta && (
        <JanelaDeSugestoes
          papel={papel}
          sugestoes={sugestoes.data ?? []}
          carregando={sugestoes.isLoading}
          erro={sugestoes.isError}
          locais={porId}
          categorias={categorias}
          classes={classes}
          aoAjustar={(sugestao) => {
            setAberta(false)
            aoAjustar(sugestao)
          }}
          aoFechar={() => setAberta(false)}
        />
      )}
    </section>
  )
}
