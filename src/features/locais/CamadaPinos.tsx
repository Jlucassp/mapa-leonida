import type { LeafletKeyboardEvent, Marker as MarcadorLeaflet } from 'leaflet'
import { useEffect, useRef } from 'react'
import { Marker } from 'react-leaflet'
import { paraLeaflet } from '../../lib/coordenadas'
import type { Categoria, Local } from './api'
import { iconeDoPino, pintarPino, rotuloDoPino } from './pino'

type Props = {
  locais: readonly Local[]
  categorias: ReadonlyMap<string, Categoria>
  selecionadoId: string | null
  /** Tocar (ou Enter/Espaço) num pino abre o detalhe do local (RF-13). */
  aoSelecionar: (id: string) => void
}

/** Pinos dos locais com posição (RF-12), dentro do MapContainer. Sem posição: US-08. */
export function CamadaPinos({ locais, categorias, selecionadoId, aoSelecionar }: Props) {
  return (
    <>
      {locais.map((local) =>
        local.x === null || local.y === null ? null : (
          <PinoDoLocal
            key={local.id}
            local={local}
            posicao={paraLeaflet(local.x, local.y)}
            categoria={categorias.get(local.categoria_id)}
            selecionado={local.id === selecionadoId}
            aoSelecionar={aoSelecionar}
          />
        ),
      )}
    </>
  )
}

type PropsDoPino = {
  local: Local
  posicao: ReturnType<typeof paraLeaflet>
  categoria: Categoria | undefined
  selecionado: boolean
  aoSelecionar: (id: string) => void
}

function PinoDoLocal({ local, posicao, categoria, selecionado, aoSelecionar }: PropsDoPino) {
  const marcador = useRef<MarcadorLeaflet>(null)
  const rotulo = rotuloDoPino(local)
  const cor = categoria?.cor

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
      icon={iconeDoPino(categoria, { selecionado, coletado: local.coletado })}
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
