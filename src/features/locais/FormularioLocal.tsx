import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { agruparClasses, type Classe } from '../../lib/classes'
import {
  CAMPOS_VAZIOS,
  esquemaFormularioLocal,
  LIMITES,
  type CamposDoFormulario,
  type DadosDoLocal,
} from '../../lib/validacao'
import estilosJanela from '../../styles/janela.module.css'
import type { MudancasDosPrints, PrintComUrl } from '../prints/api'
import { CampoDePrints } from '../prints/CampoDePrints'
import { usePrintsDoFormulario } from '../prints/usePrintsDoFormulario'
import type { Categoria } from './api'

/** Quantos prints já foram enviados (ou removidos) ao salvar, para o botão mostrar. */
export type AoProgresso = (feitos: number, total: number) => void

type Props = {
  /** "Novo local" ou "Editar local". */
  titulo: string
  /** Editar: os campos do local salvo. Sem isto, os campos começam vazios. */
  inicial?: CamposDoFormulario
  /** Editar: os prints que o local já tem (US-09). */
  printsExistentes?: readonly PrintComUrl[]
  categorias: readonly Categoria[]
  /** Classes de todos os tipos (US-18): o campo só aparece se o tipo escolhido tiver. */
  classes: readonly Classe[]
  /** Regiões já usadas, para sugerir enquanto digita (RF-19). */
  regioes: readonly string[]
  /**
   * Salva o local e depois os prints. Devolve `null` se salvou, ou a mensagem para mostrar
   * (o formulário continua aberto).
   */
  aoSalvar: (
    dados: DadosDoLocal,
    prints: MudancasDosPrints,
    aoProgresso: AoProgresso,
  ) => Promise<string | null>
  aoCancelar: () => void
}

/** Sem prints ainda (local novo). Fora do componente: a mesma lista a cada render. */
const SEM_PRINTS: readonly PrintComUrl[] = []

/**
 * Formulário do local: "Novo local" (US-04, RF-11) e "Editar local" (US-06, RF-14), com
 * os prints (US-09, RF-20 e RF-22). Só existe enquanto está aberto: cada abertura começa
 * com os campos de `inicial` (ou vazios).
 */
export function FormularioLocal({
  titulo,
  inicial = CAMPOS_VAZIOS,
  printsExistentes = SEM_PRINTS,
  categorias,
  classes,
  regioes,
  aoSalvar,
  aoCancelar,
}: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null)
  const [progresso, setProgresso] = useState<{ feitos: number; total: number } | null>(null)
  const prints = usePrintsDoFormulario(printsExistentes)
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
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CamposDoFormulario, unknown, DadosDoLocal>({
    resolver: zodResolver(esquemaFormularioLocal),
    defaultValues: inicial,
  })
  const tipo = useWatch({ control, name: 'categoria_id' })
  const gruposDeClasses = agruparClasses(classes, tipo)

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
    if (prints.preparando) return // espera os prints escolhidos ficarem prontos
    setErroAoSalvar(null)
    // Se não salvar (sem internet, por exemplo), o que foi digitado continua aqui (RNF-09).
    const erro = await aoSalvar(dados, prints.mudancas(), (feitos, total) =>
      setProgresso({ feitos, total }),
    )
    setProgresso(null)
    setErroAoSalvar(erro)
  })

  function textoDoSalvar(): string {
    if (prints.preparando) return 'Preparando prints…'
    if (!isSubmitting) return 'Salvar'
    if (!progresso) return 'Salvando…'
    return `Enviando prints (${Math.min(progresso.feitos + 1, progresso.total)} de ${progresso.total})…`
  }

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
        if (!isSubmitting) aoCancelar() // salvando (prints indo), espera terminar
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
            disabled={isSubmitting}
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
            <select
              {...register('categoria_id', {
                // A classe é de um tipo só: trocar o tipo tira a classe (o banco recusaria).
                onChange: () => setValue('classe_id', ''),
              })}
              {...ligarErro('categoria_id')}
            >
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

        {gruposDeClasses.length > 0 && (
          <div className={estilosJanela.campo}>
            <label htmlFor={ids.campo('classe_id')}>Classe</label>
            <select {...register('classe_id')} id={ids.campo('classe_id')}>
              <option value="">Sem classe</option>
              {gruposDeClasses.map(({ grupo, classes: doGrupo }) => {
                const opcoes = doGrupo.map((classe) => (
                  <option key={classe.id} value={classe.id}>
                    {classe.nome}
                  </option>
                ))
                return grupo ? (
                  <optgroup key={grupo} label={grupo}>
                    {opcoes}
                  </optgroup>
                ) : (
                  opcoes
                )
              })}
            </select>
          </div>
        )}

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

        <CampoDePrints existentes={printsExistentes} prints={prints} bloqueado={isSubmitting} />

        {erroAoSalvar && (
          <p className={estilosJanela.alerta} role="alert">
            {erroAoSalvar}
          </p>
        )}

        <div className={estilosJanela.botoes}>
          <button
            type="submit"
            className={estilosJanela.primario}
            disabled={isSubmitting || prints.preparando !== null}
          >
            {textoDoSalvar()}
          </button>
          <button
            type="button"
            className={estilosJanela.secundario}
            disabled={isSubmitting}
            onClick={aoCancelar}
          >
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  )
}
