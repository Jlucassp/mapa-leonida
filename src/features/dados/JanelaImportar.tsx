import { useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  lerImportacao,
  separarRepetidos,
  sequenciasDoPlano,
  type LocalParaImportar,
  type SequenciaDoPlano,
  type TipoDaClasse,
} from '../../lib/importacao'
import estilosJanela from '../../styles/janela.module.css'
import type { Local } from '../locais/api'
import type { PlanoDaImportacao } from './api'
import estilos from './dados.module.css'

type Props = {
  /** Os ids das categorias que existem: categoria desconhecida vira "Outros". */
  categorias: ReadonlySet<string>
  /** A categoria de cada classe: a que existe leva o local para ela; a que não existe fica de fora (US-18, #79). */
  classes?: TipoDaClasse
  /** Os locais que já existem: os repetidos ficam de fora. */
  existentes: readonly Local[]
  /** Cria os locais (e as etapas); devolve `null` se deu certo, ou a mensagem de erro. */
  aoImportar: (plano: PlanoDaImportacao) => Promise<string | null>
  aoCancelar: () => void
}

type Conferencia = {
  novos: LocalParaImportar[]
  /** As sequências das etapas (#95), com os locais novos ou os que já existem. */
  sequencias: SequenciaDoPlano[]
  repetidos: number
  invalidos: number
  comPrints: number
}

/** Quantos nomes mostrar na conferência; o resto vira "e mais N". */
const NOMES_NA_LISTA = 8

const plural = (quantos: number, um: string, varios: string) =>
  `${quantos} ${quantos === 1 ? um : varios}`

/**
 * "Importar locais" (US-15, RF-44): escolher o arquivo do "Exportar" ou colar o texto do
 * "Copiar dados" do protótipo → conferir quantos serão criados → confirmar.
 */
export function JanelaImportar({ categorias, classes, existentes, aoImportar, aoCancelar }: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const confirmar = useRef<HTMLButtonElement>(null)
  const caixaDeTexto = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const [colado, setColado] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [conferencia, setConferencia] = useState<Conferencia | null>(null)
  const [importando, setImportando] = useState(false)

  // Como as outras janelas: abre ao montar; ao sair, fecha antes e o foco volta a "Importar".
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [])

  // Na conferência, o foco vai para o botão que confirma (o resumo é anunciado).
  useLayoutEffect(() => {
    if (conferencia) confirmar.current?.focus()
  }, [conferencia])

  function conferir(texto: string) {
    const leitura = lerImportacao(texto, categorias, classes)
    if (!leitura.ok) {
      setErro(leitura.erro)
      return
    }
    const { novos, repetidos, destinos } = separarRepetidos(leitura.locais, existentes)
    setErro(null)
    setConferencia({
      novos,
      sequencias: sequenciasDoPlano(leitura.sequencias, destinos),
      repetidos,
      invalidos: leitura.invalidos,
      comPrints: leitura.comPrints,
    })
  }

  async function importar() {
    if (!conferencia || conferencia.novos.length === 0 || importando) return
    setImportando(true)
    setErro(null)
    const mensagem = await aoImportar({
      novos: conferencia.novos,
      sequencias: conferencia.sequencias,
    })
    // Se importou, a janela já saiu da tela; se não, mostra o erro e deixa tentar de novo.
    setErro(mensagem)
    setImportando(false)
  }

  const quantos = conferencia?.novos.length ?? 0

  return (
    <dialog
      ref={janela}
      className={`${estilosJanela.janela} ${estilosJanela.janelaLarga}`}
      aria-labelledby={`${id}-titulo`}
      onCancel={(evento) => {
        evento.preventDefault() // quem fecha é quem abriu (desmontando)
        if (!importando) aoCancelar()
      }}
    >
      <div className={`${estilosJanela.conteudo} ${estilosJanela.formulario}`}>
        <div className={estilosJanela.cabecalho}>
          <h2 id={`${id}-titulo`}>Importar locais</h2>
        </div>

        {!conferencia ? (
          <>
            <p className={estilosJanela.texto}>
              Escolha o arquivo do “Exportar” (.json) ou cole o texto do “Copiar dados” do
              protótipo. Nada é criado antes de você confirmar.
            </p>
            <div className={estilosJanela.campo}>
              <label htmlFor={`${id}-arquivo`}>Arquivo do backup (.json)</label>
              <input
                id={`${id}-arquivo`}
                className={estilos.arquivo}
                type="file"
                accept=".json,application/json"
                onChange={(evento) => {
                  const arquivo = evento.target.files?.[0]
                  evento.target.value = ''
                  if (arquivo) void arquivo.text().then(conferir)
                }}
              />
            </div>
            <div className={estilosJanela.campo}>
              <label htmlFor={`${id}-texto`}>Ou cole o texto aqui</label>
              <textarea
                ref={caixaDeTexto}
                id={`${id}-texto`}
                value={colado}
                onChange={(evento) => setColado(evento.target.value)}
                spellCheck={false}
              />
            </div>
          </>
        ) : (
          <div className={estilos.conferencia} role="status">
            <p className={estilos.resumo}>
              {quantos === 0
                ? 'Nada para importar.'
                : `${plural(quantos, 'local será criado', 'locais serão criados')}.`}
            </p>
            {quantos > 0 && (
              <ul className={estilos.nomes} aria-label="Locais que serão criados">
                {conferencia.novos.slice(0, NOMES_NA_LISTA).map((local, indice) => (
                  <li key={indice}>{local.nome}</li>
                ))}
                {quantos > NOMES_NA_LISTA && <li>e mais {quantos - NOMES_NA_LISTA}</li>}
              </ul>
            )}
            {conferencia.repetidos > 0 && (
              <p className={estilosJanela.texto}>
                {plural(conferencia.repetidos, 'já existe', 'já existem')} (mesmo nome e posição) e{' '}
                {conferencia.repetidos === 1 ? 'fica' : 'ficam'} de fora.
              </p>
            )}
            {conferencia.invalidos > 0 && (
              <p className={estilosJanela.texto}>
                {plural(conferencia.invalidos, 'item está', 'itens estão')} sem nome ou fora do
                formato e {conferencia.invalidos === 1 ? 'fica' : 'ficam'} de fora.
              </p>
            )}
            {quantos > 0 && conferencia.sequencias.length > 0 && (
              <p className={estilosJanela.texto}>
                {plural(
                  conferencia.sequencias.length,
                  'sequência de etapas vem junto',
                  'sequências de etapas vêm junto',
                )}
                .
              </p>
            )}
            {conferencia.comPrints > 0 && (
              <p className={estilosJanela.texto}>
                Os prints não vêm junto: o arquivo só tem os caminhos. Anexe de novo em “Editar”, se
                precisar.
              </p>
            )}
          </div>
        )}

        {erro && (
          <p className={estilosJanela.alerta} role="alert">
            {erro}
          </p>
        )}

        <div className={estilosJanela.botoes}>
          {!conferencia ? (
            <>
              <button
                type="button"
                className={estilosJanela.primario}
                disabled={colado.trim() === ''}
                onClick={() => conferir(colado)}
              >
                Conferir
              </button>
              <button type="button" className={estilosJanela.secundario} onClick={aoCancelar}>
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                ref={confirmar}
                type="button"
                className={estilosJanela.primario}
                aria-disabled={importando || quantos === 0}
                onClick={() => void importar()}
              >
                {importando ? 'Importando…' : `Importar ${plural(quantos, 'local', 'locais')}`}
              </button>
              <button
                type="button"
                className={estilosJanela.secundario}
                aria-disabled={importando}
                onClick={() => {
                  if (importando) return
                  flushSync(() => setConferencia(null))
                  caixaDeTexto.current?.focus() // o "Voltar" sumiu: o foco vai para a caixa
                }}
              >
                Voltar
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
