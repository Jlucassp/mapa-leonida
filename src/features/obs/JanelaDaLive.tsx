import { useId, useLayoutEffect, useRef, useState } from 'react'
import { linkDaLive } from '../../lib/live'
import type { Local } from '../locais/api'
import { CaixaDeAviso, type Aviso } from '../locais/CaixaDeAviso'
import { useMostrarNaLive, useNovaChaveDaLive, useSobreposicao } from './consultas'
import estilosJanela from '../../styles/janela.module.css'
import estilos from './live.module.css'

type Props = {
  /** Os locais: para dizer o nome do que está na live. */
  locais: readonly Local[]
  aoFechar: () => void
}

const ERRO_AO_CRIAR = 'Não deu para criar o link agora. Confira a internet e tente de novo.'
const ERRO_AO_TROCAR = 'Não deu para trocar o link agora. Confira a internet e tente de novo.'
const ERRO_AO_TIRAR = 'Não deu para tirar da live agora. Confira a internet e tente de novo.'

/**
 * "Na live (OBS)" (US-17), uma janela aberta pelo menu do rodapé da barra lateral (US-23): criar
 * o link da sobreposição, copiar, trocar (se vazar) e ver ou tirar o local que está na live.
 * Escolher o local é no cartão dele ("Mostrar na live").
 */
export function JanelaDaLive({ locais, aoFechar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const idDoTitulo = useId()
  const campo = useRef<HTMLInputElement>(null)
  const sobreposicao = useSobreposicao()
  const novaChave = useNovaChaveDaLive()
  const mostrar = useMostrarNaLive()
  const [aviso, setAviso] = useState<Aviso | null>(null)

  // Como as outras janelas: abre ao montar; ao sair, fecha.
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  const linha = sobreposicao.data
  const naLive = linha?.local_id ? locais.find((local) => local.id === linha.local_id) : undefined

  function gerarChave(sucesso: string, erro: string) {
    if (novaChave.isPending) return
    setAviso(null)
    novaChave.mutate(undefined, {
      onSuccess: () => setAviso({ texto: sucesso, erro: false }),
      onError: () => setAviso({ texto: erro, erro: true }),
    })
  }

  async function copiar(link: string) {
    setAviso(null)
    try {
      await navigator.clipboard.writeText(link)
      setAviso({
        texto: 'Link copiado. No OBS, cole em URL de uma fonte de navegador.',
        erro: false,
      })
    } catch {
      campo.current?.select()
      setAviso({
        texto: 'Não deu para copiar sozinho: o link ficou selecionado, use Ctrl+C.',
        erro: true,
      })
    }
  }

  function tirarDaLive(nome: string) {
    if (mostrar.isPending) return
    setAviso(null)
    mostrar.mutate(null, {
      onSuccess: () => setAviso({ texto: `“${nome}” saiu da live.`, erro: false }),
      onError: () => setAviso({ texto: ERRO_AO_TIRAR, erro: true }),
    })
  }

  return (
    <dialog
      ref={janela}
      className={estilosJanela.janela}
      aria-labelledby={idDoTitulo}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        if (evento.target === evento.currentTarget) aoFechar()
      }}
    >
      <div className={estilosJanela.conteudo}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={idDoTitulo}>Na live (OBS)</h2>
          <button
            type="button"
            className={estilosJanela.fechar}
            aria-label="Fechar"
            onClick={aoFechar}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {sobreposicao.isError ? (
          <>
            <p className={estilos.ajuda}>Não deu para carregar o link da live.</p>
            <div className={estilos.botoes}>
              <button
                type="button"
                className={estilos.botao}
                onClick={() => void sobreposicao.refetch()}
              >
                Tentar de novo
              </button>
            </div>
          </>
        ) : sobreposicao.isPending ? null : !linha ? (
          <>
            <p className={estilos.ajuda}>
              Mostre um local na sua live: o link vira uma fonte de navegador no OBS, com o nome, os
              itens e um mapinha do local que você escolher.
            </p>
            <div className={estilos.botoes}>
              <button
                type="button"
                className={estilos.botao}
                aria-disabled={novaChave.isPending}
                onClick={() =>
                  gerarChave(
                    'Link criado. Copie e cole no OBS; depois, abra um local e toque em “Mostrar na live”.',
                    ERRO_AO_CRIAR,
                  )
                }
              >
                {novaChave.isPending ? 'Criando…' : 'Criar link para o OBS'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={estilos.agora}>
              {naLive ? (
                <>
                  Na live agora: <strong>{naLive.nome}</strong>.
                </>
              ) : (
                'Nenhum local na live. Abra um local e toque em “Mostrar na live”.'
              )}
            </p>
            <label className={estilos.campo}>
              Link para o OBS
              <input
                ref={campo}
                className={estilos.link}
                readOnly
                value={linkDaLive(window.location.origin, linha.chave)}
                onFocus={(evento) => evento.target.select()}
              />
            </label>
            <div className={estilos.botoes}>
              <button
                type="button"
                className={estilos.botao}
                onClick={() => void copiar(linkDaLive(window.location.origin, linha.chave))}
              >
                Copiar link
              </button>
              {naLive && (
                <button
                  type="button"
                  className={estilos.botao}
                  aria-disabled={mostrar.isPending}
                  onClick={() => tirarDaLive(naLive.nome)}
                >
                  Tirar da live
                </button>
              )}
              <button
                type="button"
                className={estilos.botao}
                aria-disabled={novaChave.isPending}
                onClick={() =>
                  gerarChave(
                    'Link trocado: o antigo parou de funcionar. Cole o novo no OBS.',
                    ERRO_AO_TROCAR,
                  )
                }
              >
                {novaChave.isPending ? 'Trocando…' : 'Trocar link'}
              </button>
            </div>
            <p className={estilos.ajuda}>
              No OBS: Fontes → + → Navegador, cole o link em URL, com 640 × 240. Quem tiver o link
              vê o local da live (só nome, tipo, região, itens e o mapinha); se ele vazar, troque.
            </p>
          </>
        )}

        {aviso && <CaixaDeAviso aviso={aviso} />}
      </div>
    </dialog>
  )
}
