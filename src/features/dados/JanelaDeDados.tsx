import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Classe } from '../../lib/classes'
import type { LocalParaImportar } from '../../lib/importacao'
import type { Categoria, Local } from '../locais/api'
import { CaixaDeAviso, type Aviso } from '../locais/CaixaDeAviso'
import { exportarLocais, useImportarLocais } from './consultas'
import { JanelaImportar } from './JanelaImportar'
import estilosJanela from '../../styles/janela.module.css'
import estilos from './dados.module.css'

type Props = {
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  /** Por id: ao importar, a classe que existe leva o local para a categoria dela (US-18, #79). */
  classes?: ReadonlyMap<string, Classe>
  aoFechar: () => void
}

const SEM_CLASSES: ReadonlyMap<string, Classe> = new Map()

const ERRO_AO_EXPORTAR = 'Não deu para exportar agora. Confira a internet e tente de novo.'
const ERRO_AO_IMPORTAR = 'Não deu para importar agora. Confira a internet e tente de novo.'

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/**
 * "Exportar e importar" (US-15), uma janela aberta pelo menu do rodapé da barra lateral (US-23):
 * exportar um backup em JSON (RF-43) e importar de um backup ou do protótipo (RF-44).
 */
export function JanelaDeDados({ locais, categorias, classes = SEM_CLASSES, aoFechar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const idDoTitulo = useId()
  const importarLocais = useImportarLocais()
  const [exportando, setExportando] = useState(false)
  const [janelaAberta, setJanelaAberta] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const idsDasCategorias = useMemo(() => new Set(categorias.keys()), [categorias])
  const tipoDaClasse = useMemo(
    () => new Map([...classes.values()].map((classe) => [classe.id, classe.categoria_id])),
    [classes],
  )

  // Como as outras janelas: abre ao montar; ao sair, fecha.
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  async function exportar() {
    if (exportando) return
    setExportando(true)
    setAviso(null)
    try {
      const nome = await exportarLocais(locais)
      setAviso({
        texto: `Backup baixado: ${plural(locais.length, 'local', 'locais')} em ${nome}.`,
        erro: false,
      })
    } catch {
      setAviso({ texto: ERRO_AO_EXPORTAR, erro: true })
    } finally {
      setExportando(false)
    }
  }

  async function importar(novos: readonly LocalParaImportar[]): Promise<string | null> {
    try {
      const { criados, faltou } = await importarLocais.mutateAsync(novos)
      setJanelaAberta(false)
      const importados = plural(criados.length, 'local importado', 'locais importados')
      setAviso(
        faltou.length === 0
          ? { texto: `${importados}.`, erro: false }
          : {
              texto: `${importados}, mas ${faltou.join(' e ')} não vieram. Confira a internet e ajuste em Editar.`,
              erro: true,
            },
      )
      return null
    } catch {
      return ERRO_AO_IMPORTAR
    }
  }

  return (
    <dialog
      ref={janela}
      className={estilosJanela.janela}
      aria-labelledby={idDoTitulo}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        // O Esc da janela "Importar locais", aberta por cima, fecha só ela.
        if (evento.target === evento.currentTarget) aoFechar()
      }}
    >
      <div className={estilosJanela.conteudo}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={idDoTitulo}>Exportar e importar</h2>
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
        <p className={estilos.ajuda}>
          Baixe um backup dos seus locais em JSON (os prints ficam no app; o arquivo leva só os
          caminhos) ou traga locais de um backup ou do protótipo.
        </p>
        <div className={estilos.botoes}>
          <button
            type="button"
            className={estilos.botao}
            aria-disabled={exportando || locais.length === 0}
            onClick={() => {
              if (locais.length > 0) void exportar()
            }}
          >
            {exportando ? 'Exportando…' : 'Exportar'}
          </button>
          <button
            type="button"
            className={estilos.botao}
            onClick={() => {
              setAviso(null)
              setJanelaAberta(true)
            }}
          >
            Importar
          </button>
        </div>
        {aviso && <CaixaDeAviso aviso={aviso} />}
        {janelaAberta && (
          <JanelaImportar
            categorias={idsDasCategorias}
            classes={tipoDaClasse}
            existentes={locais}
            aoImportar={importar}
            aoCancelar={() => setJanelaAberta(false)}
          />
        )}
      </div>
    </dialog>
  )
}
