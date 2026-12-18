import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import {
  chaveDoEndereco,
  etiquetasDaLive,
  INTERVALO_DA_LIVE_MS,
  tamanhoDoPrintNaLive,
  type LocalNaLive,
  type RespostaDaLive,
} from '../../lib/live'
import { Etiquetas } from '../locais/Etiquetas'
import { IconeDoTipo } from '../locais/IconeDoTipo'
import { CreditosDoMapa } from '../mapa/CreditosDoMapa'
import { MiniMapa } from './MiniMapa'
import estilos from './sobreposicao.module.css'

/** Pergunta ao banco qual é o local da live desta chave (sem login). */
export type BuscarLocalDaLive = (chave: string) => Promise<RespostaDaLive>

/** Pede ao Storage a URL (assinada) do print da live (#93). */
export type AssinarPrint = (caminho: string) => Promise<string>

type Props = {
  /** `null` quando o build está sem as chaves do Supabase. */
  buscar: BuscarLocalDaLive | null
  /** Sem ela (ou sem as chaves), a live fica sem o print. */
  assinar?: AssinarPrint | null
  intervalo?: number
}

/** A URL assinada vale 1 hora: renova antes. Se falhar, tenta de novo daqui a pouco. */
const RENOVAR_A_URL_MS = 50 * 60 * 1000
const TENTAR_A_URL_DE_NOVO_MS = 30 * 1000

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
 * A URL do print da live (#93): pede uma vez por print (a pergunta de 5 em 5 segundos não muda
 * a imagem) e renova antes de vencer. Enquanto não chega, nulo.
 */
function useUrlDoPrint(caminho: string | null, assinar: AssinarPrint | null) {
  const [assinada, setAssinada] = useState<{ caminho: string; url: string } | null>(null)

  useEffect(() => {
    if (!caminho || !assinar) return
    let ativo = true
    let espera: ReturnType<typeof setTimeout> | undefined
    async function pedir(caminhoDoPrint: string, assinarPrint: AssinarPrint) {
      let proxima = RENOVAR_A_URL_MS
      try {
        const url = await assinarPrint(caminhoDoPrint)
        if (ativo) setAssinada({ caminho: caminhoDoPrint, url })
      } catch {
        proxima = TENTAR_A_URL_DE_NOVO_MS // fica sem o print e tenta de novo
      }
      if (ativo) espera = setTimeout(() => void pedir(caminhoDoPrint, assinarPrint), proxima)
    }
    void pedir(caminho, assinar)
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [caminho, assinar])

  return assinada && assinada.caminho === caminho ? assinada.url : null
}

/**
 * A página que entra no OBS como fonte de navegador (US-17, ADR-0008): o local que o João pôs
 * na live, com o nome, o tipo, a região, os itens em etiquetas, o mapinha e o primeiro print
 * (#93). Sem local na live, fica vazia (transparente). Sem chave, ou com o link trocado, um aviso
 * diz o que fazer.
 */
export function PaginaDaSobreposicao({
  buscar,
  assinar = null,
  intervalo = INTERVALO_DA_LIVE_MS,
}: Props) {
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
    conteudo = <CartaoDaLive local={estado.local} assinar={assinar} />
  }

  return <main className={estilos.pagina}>{conteudo}</main>
}

function classeDoCartao(comPosicao: boolean, comPrint: boolean): string | undefined {
  if (comPosicao) return comPrint ? estilos.cartaoComPrint : estilos.cartao
  return comPrint ? estilos.cartaoSemMapaComPrint : estilos.cartaoSemMapa
}

function CartaoDaLive({ local, assinar }: { local: LocalNaLive; assinar: AssinarPrint | null }) {
  const idDoNome = useId()
  // Sem como pedir a URL, a live fica sem o print (e com o espaço dos itens de sempre).
  const print = assinar ? (local.print ?? null) : null
  const url = useUrlDoPrint(print?.caminho ?? null, assinar)
  const { mostrar, deFora } = etiquetasDaLive(local.itens, print !== null)
  const comPosicao = local.x !== null && local.y !== null

  return (
    <article className={classeDoCartao(comPosicao, print !== null)} aria-labelledby={idDoNome}>
      {local.x !== null && local.y !== null && (
        <MiniMapa x={local.x} y={local.y} tipo={local.tipo} />
      )}
      <div className={estilos.texto}>
        <p className={estilos.etiqueta}>
          <IconeDoTipo className={estilos.icone} icone={local.tipo.icone} cor={local.tipo.cor} />
          <span className={estilos.textoDaEtiqueta}>
            {local.regiao ? `${local.tipo.nome} · ${local.regiao}` : local.tipo.nome}
          </span>
        </p>
        <h1 id={idDoNome} className={estilos.nome}>
          {local.nome}
        </h1>
        <Etiquetas
          etiquetas={mostrar}
          deFora={deFora}
          className={estilos.itens}
          classeDoMais={estilos.mais}
        />
      </div>
      {print && (
        // O espaço do print fica reservado (escuro) até a imagem chegar: o cartão não pula. O
        // tamanho vai em `style`, pelo CSSOM, que a CSP permite (ADR-0007).
        <div className={estilos.print} style={tamanhoDoPrintNaLive(print.largura, print.altura)}>
          {url && <img src={url} alt="" decoding="async" />}
        </div>
      )}
      {comPosicao && <CreditosDoMapa className={estilos.creditos} />}
    </article>
  )
}
