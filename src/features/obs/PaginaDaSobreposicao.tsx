import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import {
  chaveDoEndereco,
  INTERVALO_DA_LIVE_MS,
  itensDaLive,
  type LocalNaLive,
  type RespostaDaLive,
} from '../../lib/live'
import { corSegura } from '../locais/pino'
import { CreditosDoMapa } from '../mapa/CreditosDoMapa'
import { MiniMapa } from './MiniMapa'
import estilos from './sobreposicao.module.css'

/** Pergunta ao banco qual é o local da live desta chave (sem login). */
export type BuscarLocalDaLive = (chave: string) => Promise<RespostaDaLive>

type Props = {
  /** `null` quando o build está sem as chaves do Supabase. */
  buscar: BuscarLocalDaLive | null
  intervalo?: number
}

type Estado = RespostaDaLive | { tipo: 'carregando' }

function ouvirFragmento(avisar: () => void) {
  window.addEventListener('hashchange', avisar)
  return () => window.removeEventListener('hashchange', avisar)
}

/** O fragmento do endereço (`#chave=<uuid>`), que nunca sai do navegador. */
function useFragmento(): string {
  return useSyncExternalStore(ouvirFragmento, () => window.location.hash)
}

/**
 * Pergunta de tempos em tempos (a página no OBS fica aberta a live inteira). Se uma pergunta
 * falhar (internet, banco fora do ar), fica o que estava na tela e tenta de novo depois: na
 * live, melhor o local de antes que um aviso de erro.
 */
function useLocalDaLive(chave: string | null, buscar: BuscarLocalDaLive | null, intervalo: number) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })

  useEffect(() => {
    if (!chave || !buscar) return
    let ativo = true
    let espera: ReturnType<typeof setTimeout> | undefined
    async function perguntar(chaveDoLink: string, buscarLocal: BuscarLocalDaLive) {
      try {
        const resposta = await buscarLocal(chaveDoLink)
        // A mesma resposta de antes não redesenha nada.
        if (ativo) {
          setEstado((antes) =>
            JSON.stringify(antes) === JSON.stringify(resposta) ? antes : resposta,
          )
        }
      } catch {
        // Fica o que estava; a próxima pergunta tenta de novo.
      }
      if (ativo) espera = setTimeout(() => void perguntar(chaveDoLink, buscarLocal), intervalo)
    }
    void perguntar(chave, buscar)
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [chave, buscar, intervalo])

  return estado
}

/**
 * A página que entra no OBS como fonte de navegador (US-17, ADR-0008): o local que o João pôs
 * na live, com o nome, o tipo, a região, os itens e o mapinha. Sem local na live, fica vazia
 * (transparente). Sem chave, ou com o link trocado, um aviso diz o que fazer.
 */
export function PaginaDaSobreposicao({ buscar, intervalo = INTERVALO_DA_LIVE_MS }: Props) {
  const chave = chaveDoEndereco(useFragmento())
  const estado = useLocalDaLive(chave, buscar, intervalo)

  let conteudo = null
  if (!chave) {
    conteudo = (
      <p className={estilos.aviso} role="alert">
        Falta a chave no link. No Mapa de Leonida, em “Na live (OBS)”, copie o link e cole na fonte
        de navegador do OBS.
      </p>
    )
  } else if (!buscar) {
    conteudo = (
      <p className={estilos.aviso} role="alert">
        Este site está sem a ligação com o banco (as chaves do Supabase).
      </p>
    )
  } else if (estado.tipo === 'link-invalido') {
    conteudo = (
      <p className={estilos.aviso} role="alert">
        Este link não vale mais: ele foi trocado. No Mapa de Leonida, em “Na live (OBS)”, copie o
        link novo.
      </p>
    )
  } else if (estado.tipo === 'local') {
    conteudo = <CartaoDaLive local={estado.local} />
  }

  return <main className={estilos.pagina}>{conteudo}</main>
}

function CartaoDaLive({ local }: { local: LocalNaLive }) {
  const idDoNome = useId()
  const { mostrar, deFora } = itensDaLive(local.itens)
  const comPosicao = local.x !== null && local.y !== null

  return (
    <article
      className={comPosicao ? estilos.cartao : estilos.cartaoSemMapa}
      aria-labelledby={idDoNome}
    >
      {local.x !== null && local.y !== null && (
        <MiniMapa x={local.x} y={local.y} tipo={local.tipo} />
      )}
      <div className={estilos.texto}>
        <p className={estilos.etiqueta}>
          <span
            className={estilos.bolinha}
            style={{ background: corSegura(local.tipo.cor) }}
            aria-hidden="true"
          />
          {local.regiao ? `${local.tipo.nome} · ${local.regiao}` : local.tipo.nome}
        </p>
        <h1 id={idDoNome} className={estilos.nome}>
          {local.nome}
        </h1>
        {mostrar.length > 0 && (
          <ul className={estilos.itens} aria-label="O que tem aqui">
            {mostrar.map((item, indice) => (
              <li key={indice}>{item}</li>
            ))}
            {deFora > 0 && <li className={estilos.mais}>e mais {deFora}</li>}
          </ul>
        )}
      </div>
      {comPosicao && <CreditosDoMapa className={estilos.creditos} />}
    </article>
  )
}
