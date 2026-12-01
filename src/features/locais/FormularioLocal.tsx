import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  CAMPOS_VAZIOS,
  esquemaFormularioLocal,
  LIMITES,
  type CamposDoFormulario,
  type DadosDoLocal,
} from '../../lib/validacao'
import estilosJanela from '../../styles/janela.module.css'
import type { Categoria } from './api'

type Props = {
  /** "Novo local" ou "Editar local". */
  titulo: string
  /** Editar: os campos do local salvo. Sem isto, os campos começam vazios. */
  inicial?: CamposDoFormulario
  categorias: readonly Categoria[]
  /** Regiões já usadas, para sugerir enquanto digita (RF-19). */
  regioes: readonly string[]
  /** Devolve `null` se salvou, ou a mensagem para mostrar (o formulário continua aberto). */
  aoSalvar: (dados: DadosDoLocal) => Promise<string | null>
  aoCancelar: () => void
}

/**
 * Formulário do local: "Novo local" (US-04, RF-11) e "Editar local" (US-06, RF-14).
 * Os prints entram com a US-09 (#18). Só existe enquanto está aberto: cada abertura começa
 * com os campos de `inicial` (ou vazios).
 */
export function FormularioLocal({
  titulo,
  inicial = CAMPOS_VAZIOS,
  categorias,
  regioes,
  aoSalvar,
  aoCancelar,
}: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null)
  const id = useId()
  const ids = {
    titulo: `${id}-titulo`,
    regioes: `${id}-regioes`,
    campo: (nome: string) => `${id}-${nome}`,
    erro: (nome: string) => `${id}-${nome}-erro`,
  }

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CamposDoFormulario, unknown, DadosDoLocal>({
    resolver: zodResolver(esquemaFormularioLocal),
    defaultValues: inicial,
  })

  // <dialog> nativo: prende o foco dentro dele. Abre ao montar, com o foco no nome. Ao sair
  // da tela, fecha antes: assim o navegador devolve o foco a quem abriu (o botão Editar).
  useLayoutEffect(() => {
    const elemento = janela.current
    if (elemento && !elemento.open) elemento.showModal()
    setFocus('nome')
    return () => {
      if (elemento?.open) elemento.close()
    }
  }, [setFocus])

  const salvar = handleSubmit(async (dados) => {
    setErroAoSalvar(null)
    // Se não salvar (sem internet, por exemplo), o que foi digitado continua aqui (RNF-09).
    setErroAoSalvar(await aoSalvar(dados))
  })

  /** Liga o campo à mensagem de erro dele, para leitores de tela. */
  function ligarErro(nome: keyof CamposDoFormulario) {
    const temErro = errors[nome] !== undefined
    return {
      id: ids.campo(nome),
      'aria-invalid': temErro,
      'aria-describedby': temErro ? ids.erro(nome) : undefined,
    }
  }

  function mensagem(nome: keyof CamposDoFormulario) {
    const texto = errors[nome]?.message
    return texto ? (
      <p id={ids.erro(nome)} className={estilosJanela.erroDoCampo}>
        {texto}
      </p>
    ) : null
  }

  return (
    <dialog
      ref={janela}
      className={`${estilosJanela.janela} ${estilosJanela.janelaLarga}`}
      aria-labelledby={ids.titulo}
      onCancel={(evento) => {
        evento.preventDefault() // Esc: quem fecha é quem abriu (desmontando o formulário)
        aoCancelar()
      }}
    >
      <form
        className={`${estilosJanela.conteudo} ${estilosJanela.formulario}`}
        noValidate
        onSubmit={(evento) => void salvar(evento)}
      >
        <div className={estilosJanela.cabecalho}>
          <h2 id={ids.titulo}>{titulo}</h2>
          <button
            type="button"
            className={estilosJanela.fechar}
            aria-label="Fechar"
            onClick={aoCancelar}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('nome')}>Nome do local</label>
          <input
            {...register('nome')}
            {...ligarErro('nome')}
            maxLength={LIMITES.nome}
            placeholder="Ex.: Galpão do porto"
            autoComplete="off"
          />
          {mensagem('nome')}
        </div>

        <div className={estilosJanela.duasColunas}>
          <div className={estilosJanela.campo}>
            <label htmlFor={ids.campo('categoria_id')}>Tipo</label>
            <select {...register('categoria_id')} {...ligarErro('categoria_id')}>
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nome}
                </option>
              ))}
            </select>
            {mensagem('categoria_id')}
          </div>
          <div className={estilosJanela.campo}>
            <label htmlFor={ids.campo('regiao')}>Região</label>
            <input
              {...register('regiao')}
              {...ligarErro('regiao')}
              list={ids.regioes}
              maxLength={LIMITES.regiao}
              placeholder="Ex.: Vice City"
              autoComplete="off"
            />
            <datalist id={ids.regioes}>
              {regioes.map((regiao) => (
                <option key={regiao} value={regiao} />
              ))}
            </datalist>
            {mensagem('regiao')}
          </div>
        </div>

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('itens')}>O que tem aqui (um item por linha)</label>
          <textarea
            {...register('itens')}
            {...ligarErro('itens')}
            placeholder={'Rifle de assalto\nColete'}
          />
          {mensagem('itens')}
        </div>

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('detalhes')}>Como chegar / como pegar</label>
          <textarea
            {...register('detalhes')}
            {...ligarErro('detalhes')}
            maxLength={LIMITES.detalhes}
          />
          {mensagem('detalhes')}
        </div>

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('pauta')}>Ideia de vídeo (pauta)</label>
          <textarea
            {...register('pauta')}
            {...ligarErro('pauta')}
            maxLength={LIMITES.pauta}
            placeholder="Ex.: guia 'onde achar o rifle no começo do jogo'"
          />
          {mensagem('pauta')}
        </div>

        <div className={estilosJanela.duasColunas}>
          <div className={estilosJanela.campo}>
            <label htmlFor={ids.campo('status')}>Situação</label>
            <select {...register('status')} id={ids.campo('status')}>
              <option value="confirmado">Confirmado</option>
              <option value="a_confirmar">A confirmar</option>
            </select>
          </div>
          <label className={estilosJanela.marcar}>
            <input type="checkbox" {...register('coletado')} /> Já peguei
          </label>
        </div>

        {erroAoSalvar && (
          <p className={estilosJanela.alerta} role="alert">
            {erroAoSalvar}
          </p>
        )}

        <div className={estilosJanela.botoes}>
          <button type="submit" className={estilosJanela.primario} disabled={isSubmitting}>
            {isSubmitting ? 'Salvando…' : 'Salvar'}
          </button>
          <button type="button" className={estilosJanela.secundario} onClick={aoCancelar}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  )
}
