import type { LeafletKeyboardEvent, Marker as MarcadorLeaflet } from 'leaflet'
import { useEffect, useRef } from 'react'
import { Marker } from 'react-leaflet'
import { maeDaClasse, type Classe } from '../../lib/classes'
import { paraLeaflet } from '../../lib/coordenadas'
import type { Categoria, Local } from './api'
import { iconeDoLocal, iconeDoPino, pintarPino, rotuloDoPino } from './pino'

type Props = {
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  /** Para o ícone do pino: o da classe ou o da mãe, quando têm um (#72, #79). */
  classes: ReadonlyMap<string, Classe>
  selecionadoId: string | null
  /** Tocar (ou Enter/Espaço) num pino abre o cartão do local em cima dele (RF-13, US-24). */
  aoSelecionar: (id: string) => void
}

/** Pinos dos locais com posição (RF-12), dentro do MapContainer. Sem posição: US-08. */
export function CamadaPinos({ locais, categorias, classes, selecionadoId, aoSelecionar }: Props) {
  return (
    <>
      {locais.map((local) => {
        if (local.x === null || local.y === null) return null
        const categoria = categorias.get(local.categoria_id)
        const classe = local.classe_id === null ? undefined : classes.get(local.classe_id)
        return (
          <PinoDoLocal
            key={local.id}
            local={local}
            posicao={paraLeaflet(local.x, local.y)}
            cor={categoria?.cor}
            icone={iconeDoLocal(classe, categoria, maeDaClasse(classe, classes))}
            selecionado={local.id === selecionadoId}
            aoSelecionar={aoSelecionar}
          />
        )
      })}
    </>
  )
}

type PropsDoPino = {
  local: Local
  posicao: ReturnType<typeof paraLeaflet>
  cor: string | undefined
  icone: string | undefined
  selecionado: boolean
  aoSelecionar: (id: string) => void
}

function PinoDoLocal({ local, posicao, cor, icone, selecionado, aoSelecionar }: PropsDoPino) {
  const marcador = useRef<MarcadorLeaflet>(null)
  const rotulo = rotuloDoPino(local)

  // O Leaflet só põe o título ao criar o pino e não tem rótulo acessível: nome, estado e id
  // ficam em dia aqui, com a cor do tipo (fora do HTML do ícone por causa da CSP). O elemento
  // é o mesmo quando o ícone muda (selecionar, coletar).
  useEffect(() => {
    const elemento = marcador.current?.getElement()
    if (!elemento) return
    elemento.title = local.nome
    elemento.setAttribute('aria-label', rotulo)
    elemento.dataset['localId'] = local.id
    pintarPino(elemento, cor)
    if (selecionado) elemento.setAttribute('aria-current', 'true')
    else elemento.removeAttribute('aria-current')
  }, [local.id, local.nome, rotulo, selecionado, cor])

  return (
    <Marker
      ref={marcador}
      position={posicao}
      icon={iconeDoPino(icone, { coletado: local.coletado })}
      zIndexOffset={selecionado ? 1000 : 0}
      eventHandlers={{
        click: () => aoSelecionar(local.id),
        // O Leaflet deixa o pino focável (role="button"), mas Enter só funciona com popup.
        keydown: (evento: LeafletKeyboardEvent) => {
          const tecla = evento.originalEvent.key
          if (tecla !== 'Enter' && tecla !== ' ') return
          evento.originalEvent.preventDefault()
          aoSelecionar(local.id)
        },
      }}
    />
  )
}
