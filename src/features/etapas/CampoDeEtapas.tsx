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
  acharSequencia,
  LIMITES_DAS_ETAPAS,
  opcoesDePosicao,
  type Sequencia,
} from '../../lib/etapas'
import type { CamposDoFormulario, DadosDoLocal } from '../../lib/validacao'
import estilosJanela from '../../styles/janela.module.css'
import estilos from './etapas.module.css'

type Props = {
  control: Control<CamposDoFormulario, unknown, DadosDoLocal>
  register: UseFormRegister<CamposDoFormulario>
  setValue: UseFormSetValue<CamposDoFormulario>
  errors: FieldErrors<CamposDoFormulario>
  /** As sequências que já existem: sugeridas enquanto digita, e de onde saem as posições. */
  sequencias: readonly Sequencia[]
  /** O nome de cada local, para as posições ("Etapa 2, antes de “Biblioteca”"). */
  nomesDosLocais: ReadonlyMap<string, string>
  /** O local que está sendo editado (fora das posições: ele é quem muda de lugar); novo, null. */
  localId: string | null
  bloqueado: boolean
}

/**
 * "Etapas" (#95, US-27), só do admin: em que sequências o local está e em que posição. Cada
 * linha é uma sequência: escolher uma que existe (a lista aparece enquanto digita) ou digitar o
 * nome de uma nova, e a posição (por padrão, no fim). "Tirar" tira o local da sequência.
 */
export function CampoDeEtapas({
  control,
  register,
  setValue,
  errors,
  sequencias,
  nomesDosLocais,
  localId,
  bloqueado,
}: Props) {
  const id = useId()
  const { fields, append, remove } = useFieldArray({ control, name: 'etapas' })
  const etapas = useWatch({ control, name: 'etapas' }) ?? []
  const erroDaLista = errors.etapas?.root?.message ?? errors.etapas?.message

  return (
    <fieldset className={estilos.campo} disabled={bloqueado}>
      <legend>Etapas</legend>
      <p className={estilos.ajuda}>
        Liga este local a outros numa ordem: os lugares de um livro, as partes de uma missão. O
        cartão mostra “1 de 3” e leva à etapa seguinte.
      </p>

      {fields.length > 0 && (
        <ul className={estilos.linhas}>
          {fields.map((campo, indice) => {
            const nome = etapas[indice]?.nome ?? ''
            const nova = nome.trim() !== '' && !acharSequencia(nome, sequencias)
            const erro = errors.etapas?.[indice]?.nome?.message
            const idDoNome = `${id}-${campo.id}-nome`
            const idDaPosicao = `${id}-${campo.id}-posicao`
            const idDoErro = `${id}-${campo.id}-erro`
            const idDaNota = `${id}-${campo.id}-nota`
            const descricao = [erro ? idDoErro : null, nova ? idDaNota : null]
              .filter(Boolean)
              .join(' ')
            return (
              <li key={campo.id} className={estilos.linha}>
                <div className={estilosJanela.campo}>
                  <label htmlFor={idDoNome}>Sequência</label>
                  <input
                    {...register(`etapas.${indice}.nome`, {
                      // Outra sequência, outras posições: volta para "no fim".
                      onChange: () => setValue(`etapas.${indice}.posicao`, ''),
                    })}
                    id={idDoNome}
                    list={`${id}-sequencias`}
                    maxLength={LIMITES_DAS_ETAPAS.nome}
                    placeholder="Ex.: Letal por Natureza"
                    autoComplete="off"
                    aria-invalid={erro !== undefined}
                    aria-describedby={descricao || undefined}
                  />
                  {erro && (
                    <p id={idDoErro} className={estilosJanela.erroDoCampo}>
                      {erro}
                    </p>
                  )}
                  {nova && !erro && (
                    <p id={idDaNota} className={estilos.nota}>
                      Sequência nova: criada ao salvar.
                    </p>
                  )}
                </div>
                <div className={estilosJanela.campo}>
                  <label htmlFor={idDaPosicao}>Posição</label>
                  <select {...register(`etapas.${indice}.posicao`)} id={idDaPosicao}>
                    {opcoesDePosicao(nome, localId, sequencias, nomesDosLocais).map((opcao) => (
                      <option key={opcao.valor} value={opcao.valor}>
                        {opcao.texto}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className={estilos.tirar}
                  aria-label={nome.trim() ? `Tirar de “${nome.trim()}”` : 'Tirar esta etapa'}
                  title="Tirar desta sequência"
                  onClick={() => remove(indice)}
                >
                  Tirar
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <datalist id={`${id}-sequencias`}>
        {sequencias.map((sequencia) => (
          <option key={sequencia.id} value={sequencia.nome} />
        ))}
      </datalist>

      {erroDaLista && <p className={estilosJanela.erroDoCampo}>{erroDaLista}</p>}

      {fields.length < LIMITES_DAS_ETAPAS.porLocal && (
        <button
          type="button"
          className={estilos.adicionar}
          onClick={() => append({ nome: '', posicao: '' })}
        >
          + Pôr numa sequência
        </button>
      )}
    </fieldset>
  )
}
