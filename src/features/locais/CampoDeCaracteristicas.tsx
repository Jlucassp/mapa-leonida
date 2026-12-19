import { useId } from 'react'
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form'
import {
  CARACTERISTICA_VAZIA,
  ETIQUETA_VAZIA,
  LIMITES_DAS_CARACTERISTICAS,
  type OpcaoDeIcone,
} from '../../lib/caracteristicas'
import type { CamposDoFormulario, DadosDoLocal } from '../../lib/validacao'
import estilosJanela from '../../styles/janela.module.css'
import estilos from './caracteristicas.module.css'
import { IconeDoTipo } from './IconeDoTipo'

type Controle = Control<CamposDoFormulario, unknown, DadosDoLocal>

type Props = {
  control: Controle
  register: UseFormRegister<CamposDoFormulario>
  setValue: UseFormSetValue<CamposDoFormulario>
  errors: FieldErrors<CamposDoFormulario>
  /** Os títulos já usados nos locais: sugeridos enquanto digita. */
  titulos: readonly string[]
  /** Os ícones que as etiquetas podem usar (os das categorias e das classes). */
  icones: readonly OpcaoDeIcone[]
  bloqueado: boolean
}

const LC = LIMITES_DAS_CARACTERISTICAS

/**
 * "Características" (#97): linhas "título ….. valor", como no cartão do jogo. Cada linha tem um
 * título livre (os já usados aparecem enquanto digita) e um tipo: Texto (um texto só) ou
 * Etiquetas (como as dos itens, cada uma com o nome e, se quiser, um ícone do app). "Tirar"
 * tira a linha.
 */
export function CampoDeCaracteristicas({
  control,
  register,
  setValue,
  errors,
  titulos,
  icones,
  bloqueado,
}: Props) {
  const id = useId()
  const { fields, append, remove } = useFieldArray({ control, name: 'caracteristicas' })
  const linhas = useWatch({ control, name: 'caracteristicas' })
  const erroDaLista = errors.caracteristicas?.root?.message ?? errors.caracteristicas?.message

  return (
    <fieldset className={estilos.campo} disabled={bloqueado}>
      <legend>Características</legend>
      <p className={estilos.ajuda}>
        Linhas como as do cartão do jogo: “Estilo: Lembrancinhas”, “Destaques” com etiquetas.
      </p>

      {fields.length > 0 && (
        <ul className={estilos.linhas}>
          {fields.map((campo, indice) => {
            const linha = linhas[indice]
            const tipo = linha?.tipo ?? 'texto'
            const titulo = linha?.titulo.trim() ?? ''
            const erros = errors.caracteristicas?.[indice]
            const ids = {
              titulo: `${id}-${campo.id}-titulo`,
              tipo: `${id}-${campo.id}-tipo`,
              texto: `${id}-${campo.id}-texto`,
              erroDoTitulo: `${id}-${campo.id}-erro-titulo`,
              erroDoTexto: `${id}-${campo.id}-erro-texto`,
            }
            return (
              <li key={campo.id} className={estilos.linha}>
                <div className={estilos.topo}>
                  <div className={estilosJanela.campo}>
                    <label htmlFor={ids.titulo}>Título</label>
                    <input
                      {...register(`caracteristicas.${indice}.titulo`)}
                      id={ids.titulo}
                      list={`${id}-titulos`}
                      maxLength={LC.titulo}
                      placeholder="Ex.: Estilo"
                      autoComplete="off"
                      aria-invalid={erros?.titulo !== undefined}
                      aria-describedby={erros?.titulo ? ids.erroDoTitulo : undefined}
                    />
                    {erros?.titulo?.message && (
                      <p id={ids.erroDoTitulo} className={estilosJanela.erroDoCampo}>
                        {erros.titulo.message}
                      </p>
                    )}
                  </div>
                  <div className={estilosJanela.campo}>
                    <label htmlFor={ids.tipo}>Tipo</label>
                    <select
                      {...register(`caracteristicas.${indice}.tipo`, {
                        // Etiquetas começa com uma etiqueta para preencher (sem precisar de
                        // mais um toque). O que já foi digitado no outro tipo fica guardado.
                        onChange: (evento: { target: { value: string } }) => {
                          if (evento.target.value === 'etiquetas' && !linha?.etiquetas.length) {
                            setValue(`caracteristicas.${indice}.etiquetas`, [{ ...ETIQUETA_VAZIA }])
                          }
                        },
                      })}
                      id={ids.tipo}
                    >
                      <option value="texto">Texto</option>
                      <option value="etiquetas">Etiquetas</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    className={estilos.tirar}
                    aria-label={titulo ? `Tirar “${titulo}”` : 'Tirar esta característica'}
                    title="Tirar esta característica"
                    onClick={() => remove(indice)}
                  >
                    Tirar
                  </button>
                </div>

                {tipo === 'texto' ? (
                  <div className={estilosJanela.campo}>
                    <label htmlFor={ids.texto}>Texto</label>
                    <input
                      {...register(`caracteristicas.${indice}.texto`)}
                      id={ids.texto}
                      maxLength={LC.texto}
                      placeholder="Ex.: Lembrancinhas"
                      autoComplete="off"
                      aria-invalid={erros?.texto !== undefined}
                      aria-describedby={erros?.texto ? ids.erroDoTexto : undefined}
                    />
                    {erros?.texto?.message && (
                      <p id={ids.erroDoTexto} className={estilosJanela.erroDoCampo}>
                        {erros.texto.message}
                      </p>
                    )}
                  </div>
                ) : (
                  <EtiquetasDaLinha
                    control={control}
                    register={register}
                    errors={errors}
                    indice={indice}
                    icones={icones}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}

      <datalist id={`${id}-titulos`}>
        {titulos.map((titulo) => (
          <option key={titulo} value={titulo} />
        ))}
      </datalist>

      {erroDaLista && <p className={estilosJanela.erroDoCampo}>{erroDaLista}</p>}

      {fields.length < LC.porLocal && (
        <button
          type="button"
          className={estilos.adicionar}
          onClick={() => append({ ...CARACTERISTICA_VAZIA, etiquetas: [] })}
        >
          + Adicionar característica
        </button>
      )}
    </fieldset>
  )
}

type PropsDasEtiquetas = {
  control: Controle
  register: UseFormRegister<CamposDoFormulario>
  errors: FieldErrors<CamposDoFormulario>
  indice: number
  icones: readonly OpcaoDeIcone[]
}

/** As etiquetas de uma linha: o nome e o ícone de cada uma, "+ Etiqueta" e "Tirar". */
function EtiquetasDaLinha({ control, register, errors, indice, icones }: PropsDasEtiquetas) {
  const id = useId()
  const nome = `caracteristicas.${indice}.etiquetas` as const
  const { fields, append, remove } = useFieldArray({ control, name: nome })
  const etiquetas = useWatch({ control, name: nome })
  const erros = errors.caracteristicas?.[indice]?.etiquetas
  const erroDaLista = erros?.root?.message ?? erros?.message
  const porIcone = new Map(icones.map((opcao) => [opcao.icone, opcao]))

  return (
    <div className={estilos.etiquetas}>
      {fields.length > 0 && (
        <ul className={estilos.listaDeEtiquetas}>
          {fields.map((campo, posicao) => {
            const icone = etiquetas[posicao]?.icone ?? ''
            const opcao = porIcone.get(icone)
            const texto = etiquetas[posicao]?.nome.trim() ?? ''
            const erro = erros?.[posicao]?.nome?.message
            const ids = {
              nome: `${id}-${campo.id}-nome`,
              icone: `${id}-${campo.id}-icone`,
              erro: `${id}-${campo.id}-erro`,
            }
            return (
              <li key={campo.id} className={estilos.etiqueta}>
                <div className={estilosJanela.campo}>
                  <label htmlFor={ids.nome}>Etiqueta</label>
                  <input
                    {...register(`${nome}.${posicao}.nome`)}
                    id={ids.nome}
                    maxLength={LC.etiqueta}
                    placeholder="Ex.: Camisas"
                    autoComplete="off"
                    aria-invalid={erro !== undefined}
                    aria-describedby={erro ? ids.erro : undefined}
                  />
                  {erro && (
                    <p id={ids.erro} className={estilosJanela.erroDoCampo}>
                      {erro}
                    </p>
                  )}
                </div>
                <div className={estilosJanela.campo}>
                  <label htmlFor={ids.icone}>Ícone</label>
                  <div className={estilos.escolhaDoIcone}>
                    {/* A prévia do ícone escolhido (enfeite: o nome está na lista). */}
                    <span className={estilos.previa}>
                      {opcao && (
                        <IconeDoTipo
                          className={estilos.icone}
                          icone={opcao.icone}
                          cor={opcao.cor}
                        />
                      )}
                    </span>
                    <select {...register(`${nome}.${posicao}.icone`)} id={ids.icone}>
                      <option value="">Sem ícone</option>
                      {/* Um ícone que saiu do app continua escolhido até trocar. */}
                      {icone && !opcao && <option value={icone}>{icone}</option>}
                      {icones.map((opcaoDaLista) => (
                        <option key={opcaoDaLista.icone} value={opcaoDaLista.icone}>
                          {opcaoDaLista.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  className={estilos.tirar}
                  aria-label={texto ? `Tirar a etiqueta “${texto}”` : 'Tirar esta etiqueta'}
                  title="Tirar esta etiqueta"
                  onClick={() => remove(posicao)}
                >
                  Tirar
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {erroDaLista && <p className={estilosJanela.erroDoCampo}>{erroDaLista}</p>}

      {fields.length < LC.etiquetas && (
        <button
          type="button"
          className={estilos.adicionar}
          onClick={() => append({ ...ETIQUETA_VAZIA })}
        >
          + Etiqueta
        </button>
      )}
    </div>
  )
}
