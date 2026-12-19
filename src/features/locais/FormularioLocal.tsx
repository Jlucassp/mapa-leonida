import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { opcoesDeIcone } from '../../lib/caracteristicas'
import { classesDaCategoria, subclassesDe, type Classe } from '../../lib/classes'
import type { Sequencia } from '../../lib/etapas'
import {
  CAMPOS_VAZIOS,
  esquemaFormularioLocal,
  LIMITES,
  type CamposDoFormulario,
  type DadosDoLocal,
} from '../../lib/validacao'
import estilosJanela from '../../styles/janela.module.css'
import { CampoDeEtapas } from '../etapas/CampoDeEtapas'
import type { MudancasDosPrints, PrintComUrl } from '../prints/api'
import { CampoDePrints } from '../prints/CampoDePrints'
import { ehCampoDeTexto, imagensColadas } from '../prints/colar'
import { usePrintsDoFormulario } from '../prints/usePrintsDoFormulario'
import type { Categoria } from './api'
import { CampoDeCaracteristicas } from './CampoDeCaracteristicas'

/** Quantos prints já foram enviados (ou removidos) ao salvar, para o botão mostrar. */
export type AoProgresso = (feitos: number, total: number) => void

type Props = {
  /** "Novo local", "Editar local", "Sugerir local novo"… */
  titulo: string
  /**
   * `admin`: o formulário inteiro. `sugestao` (usuário padrão, #80): sem a pauta e sem o
   * "Já peguei", e os prints que o local já tem não saem (só entram novos).
   */
  modo?: 'admin' | 'sugestao'
  /** O texto do botão que salva: "Salvar", "Enviar sugestão", "Aprovar". */
  textoDoBotao?: string
  /** Um aviso antes dos botões (ex.: os prints da sugestão entram ao aprovar). */
  nota?: string
  /** Editar: os campos do local salvo. Sem isto, os campos começam vazios. */
  inicial?: CamposDoFormulario
  /** Editar: os prints que o local já tem (US-09). */
  printsExistentes?: readonly PrintComUrl[]
  categorias: readonly Categoria[]
  /**
   * Classes de todas as categorias (US-18): o campo Classe só aparece se a categoria escolhida
   * tiver, e o Subclasse, se a classe escolhida tiver (#79).
   */
  classes: readonly Classe[]
  /** Regiões já usadas, para sugerir enquanto digita (RF-19). */
  regioes: readonly string[]
  /** Títulos de características já usados (#97), para sugerir enquanto digita. */
  titulosDasCaracteristicas?: readonly string[]
  /**
   * As sequências das etapas (#95), para o campo "Etapas" do admin. Sem elas (ainda não
   * chegaram do banco), o campo não aparece e as etapas do local ficam como estão.
   */
  sequencias?: readonly Sequencia[] | undefined
  /** O nome de cada local, para as posições do campo "Etapas". */
  nomesDosLocais?: ReadonlyMap<string, string>
  /** O local que o formulário mexe (editar, mudança); local novo, null. */
  localId?: string | null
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
const SEM_NOMES: ReadonlyMap<string, string> = new Map()
const SEM_TITULOS: readonly string[] = []

/**
 * Formulário do local: "Novo local" (US-04, RF-11) e "Editar local" (US-06, RF-14), com as
 * características (#97), os prints (US-09, RF-20 e RF-22) e, para o admin, as etapas (#95,
 * US-27). Só existe enquanto está aberto: cada abertura começa com os campos de `inicial` (ou
 * vazios).
 */
export function FormularioLocal({
  titulo,
  modo = 'admin',
  textoDoBotao = 'Salvar',
  nota,
  inicial = CAMPOS_VAZIOS,
  printsExistentes = SEM_PRINTS,
  categorias,
  classes,
  regioes,
  titulosDasCaracteristicas = SEM_TITULOS,
  sequencias,
  nomesDosLocais = SEM_NOMES,
  localId = null,
  aoSalvar,
  aoCancelar,
}: Props) {
  const janela = useRef<HTMLDialogElement>(null)
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null)
  const [progresso, setProgresso] = useState<{ feitos: number; total: number } | null>(null)
  const prints = usePrintsDoFormulario(printsExistentes)
  // O campo "Etapas" (#95) é do admin e precisa das sequências; decidido ao abrir (o que foi
  // digitado não some se a consulta voltar depois). Sem ele, `etapas` vai vazio (undefined).
  const [comEtapas] = useState(() => modo === 'admin' && sequencias !== undefined)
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
    defaultValues: { ...inicial, etapas: comEtapas ? (inicial.etapas ?? []) : undefined },
  })
  const categoria = useWatch({ control, name: 'categoria_id' })
  const classe = useWatch({ control, name: 'classe_id' })
  const classesDaEscolhida = classesDaCategoria(classes, categoria)
  const subclasses = classe ? subclassesDe(classes, classe) : []
  // Os ícones das etiquetas das características (#97): os que o app já tem.
  const icones = useMemo(() => opcoesDeIcone(categorias, classes), [categorias, classes])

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
    if (!isSubmitting) return textoDoBotao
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
      // Ctrl+V com uma imagem copiada, em qualquer lugar do formulário: vira print novo (#93).
      // Texto colado num campo continua indo para o campo.
      onPaste={(evento) => {
        const imagens = imagensColadas(evento.clipboardData, ehCampoDeTexto(evento.target))
        if (imagens.length === 0) return
        evento.preventDefault()
        if (!isSubmitting) void prints.colar(imagens)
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
            <label htmlFor={ids.campo('categoria_id')}>Categoria</label>
            <select
              {...register('categoria_id', {
                // A classe é de uma categoria só: trocar a categoria tira a classe e a
                // subclasse (o banco recusaria).
                onChange: () => {
                  setValue('classe_id', '')
                  setValue('subclasse_id', '')
                },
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

        {classesDaEscolhida.length > 0 && (
          <div className={estilosJanela.duasColunas}>
            <div className={estilosJanela.campo}>
              <label htmlFor={ids.campo('classe_id')}>Classe</label>
              <select
                {...register('classe_id', {
                  // A subclasse é de uma classe só: trocar a classe tira a subclasse.
                  onChange: () => setValue('subclasse_id', ''),
                })}
                id={ids.campo('classe_id')}
              >
                <option value="">Sem classe</option>
                {classesDaEscolhida.map((opcao) => (
                  <option key={opcao.id} value={opcao.id}>
                    {opcao.nome}
                  </option>
                ))}
              </select>
            </div>
            {subclasses.length > 0 && (
              <div className={estilosJanela.campo}>
                <label htmlFor={ids.campo('subclasse_id')}>Subclasse</label>
                <select {...register('subclasse_id')} id={ids.campo('subclasse_id')}>
                  <option value="">Sem subclasse</option>
                  {subclasses.map((opcao) => (
                    <option key={opcao.id} value={opcao.id}>
                      {opcao.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('itens')}>Itens (um por linha)</label>
          <textarea
            {...register('itens')}
            {...ligarErro('itens')}
            placeholder={'Rifle de assalto\nColete'}
          />
          {mensagem('itens')}
        </div>

        <div className={estilosJanela.campo}>
          <label htmlFor={ids.campo('detalhes')}>Descrição</label>
          <textarea
            {...register('detalhes')}
            {...ligarErro('detalhes')}
            maxLength={LIMITES.detalhes}
          />
          {mensagem('detalhes')}
        </div>

        <CampoDeCaracteristicas
          control={control}
          register={register}
          setValue={setValue}
          errors={errors}
          titulos={titulosDasCaracteristicas}
          icones={icones}
          bloqueado={isSubmitting}
        />

        {modo === 'admin' && (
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
        )}

        <div className={estilosJanela.duasColunas}>
          <div className={estilosJanela.campo}>
            <label htmlFor={ids.campo('status')}>Situação</label>
            <select {...register('status')} id={ids.campo('status')}>
              <option value="confirmado">Confirmado</option>
              <option value="a_confirmar">A confirmar</option>
            </select>
          </div>
          {modo === 'admin' && (
            <label className={estilosJanela.marcar}>
              <input type="checkbox" {...register('coletado')} /> Já peguei
            </label>
          )}
        </div>

        {comEtapas && (
          <CampoDeEtapas
            control={control}
            register={register}
            setValue={setValue}
            errors={errors}
            sequencias={sequencias ?? []}
            nomesDosLocais={nomesDosLocais}
            localId={localId}
            bloqueado={isSubmitting}
          />
        )}

        <CampoDePrints
          existentes={printsExistentes}
          prints={prints}
          bloqueado={isSubmitting}
          podeRemover={modo === 'admin'}
        />

        {nota && <p className={estilosJanela.texto}>{nota}</p>}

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
