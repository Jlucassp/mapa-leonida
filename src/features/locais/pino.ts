import { divIcon, type DivIcon } from 'leaflet'
import type { Classe } from '../../lib/classes'
import type { Categoria, Local } from './api'
// As regras do pino passam por cima das do Leaflet (`.leaflet-marker-icon` tem `display:
// block`), com o mesmo peso: vence a que vem depois. Importar o CSS do Leaflet aqui, antes,
// garante a ordem no build, seja qual for o módulo que chega primeiro ao pino.
import 'leaflet/dist/leaflet.css'
import './pino.css'

// Pino: círculo de 34 px com borda branca e o ícone do tipo (docs/05-ux.md), igual ao
// protótipo. O desenho de cada ícone vem do nome guardado em `categorias.icone` ou, quando a
// classe do local tem um, em `classes.icone` (#72). Só traço branco; o que tem a classe
// `pino-local__tampa` é pintado com a cor do tipo, para tapar o que fica atrás.

const ICONES: Record<string, string> = {
  crosshair: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  car: '<path d="M4 14l2-5a2 2 0 0 1 2-1h8a2 2 0 0 1 2 1l2 5v3h-3v-1.5H7V17H4z"/>',
  paw:
    '<circle cx="5.5" cy="10" r="1"/><circle cx="9.5" cy="5.5" r="1"/>' +
    '<circle cx="14.5" cy="5.5" r="1"/><circle cx="18.5" cy="10" r="1"/>' +
    '<path d="M12 12c-2.4 0-4.5 2.6-4.5 5 0 1.6 1.3 2.5 2.6 2.5.8 0 1.2-.4 1.9-.4s1.1.4 1.9.4c1.3 0 2.6-.9 2.6-2.5 0-2.4-2.1-5-4.5-5z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  banknote: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  flag: '<path d="M6 21V4h11l-2 3.5L17 11H6"/>',
  target:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
  'shopping-bag': '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',
  circle: '<circle cx="12" cy="12" r="3"/>',
  // Classes (#72). Cartas Colecionáveis: a carta da frente tapa a de trás.
  cards:
    '<rect x="3" y="3.5" width="11" height="15" rx="1.5" transform="rotate(-16 8.5 11)"/>' +
    '<rect class="pino-local__tampa" x="10" y="5.5" width="11" height="15" rx="1.5" transform="rotate(12 15.5 13)"/>',
}

const COR_PADRAO = '#6b7280'

/** A cor vem do banco, que já confere o formato; aqui só passa o que for `#rrggbb`. */
export function corSegura(cor: string | undefined): string {
  return cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : COR_PADRAO
}

export function svgDoIcone(icone: string | undefined): string {
  const desenho = (icone && ICONES[icone]) ?? ICONES['circle'] ?? ''
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${desenho}</svg>`
}

/** Selecionado: anel coral e por cima dos outros. Coletado: esmaecido (RF-12). */
export type EstadoDoPino = { selecionado?: boolean; coletado?: boolean }

/** Classes do elemento do pino; o CSS fica em locais.module.css. */
export function classesDoPino({ selecionado = false, coletado = false }: EstadoDoPino = {}) {
  return [
    'pino-local',
    coletado ? 'pino-local--coletado' : '',
    selecionado ? 'pino-local--selecionado' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * O ícone do pino de um local: o da classe, se ela tiver um (as Cartas Colecionáveis, #72),
 * ou o do tipo. A cor é sempre a do tipo.
 */
export function iconeDoLocal(
  classe: Pick<Classe, 'icone'> | undefined,
  categoria: Pick<Categoria, 'icone'> | undefined,
): string | undefined {
  return classe?.icone ?? categoria?.icone
}

const cache = new Map<string, DivIcon>()

/**
 * Ícone do Leaflet para o pino, pelo nome do desenho (`iconeDoLocal`). Só usa textos nossos
 * (nada do usuário). O círculo tem 34 px; o elemento tem 44 px, o alvo de toque mínimo
 * (RNF-05). A cor do tipo não vai aqui: a CSP bloqueia `style` dentro do HTML (docs/03). Ela
 * entra pelo `pintarPino`.
 */
export function iconeDoPino(nome: string | undefined, estado: EstadoDoPino = {}): DivIcon {
  const classes = classesDoPino(estado)
  const chave = `${nome ?? ''}|${classes}`
  let icone = cache.get(chave)
  if (!icone) {
    icone = divIcon({
      className: classes,
      html: `<span class="pino-local__circulo">${svgDoIcone(nome)}</span>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    })
    cache.set(chave, icone)
  }
  return icone
}

/**
 * Põe a cor do tipo no elemento do pino, de onde o círculo herda a variável. Pelo CSSOM
 * (`style.setProperty`), que a CSP permite, ao contrário de `style="…"` no HTML do ícone.
 */
export function pintarPino(elemento: HTMLElement, cor: string | undefined): void {
  elemento.style.setProperty('--cor-do-tipo', corSegura(cor))
}

/** Nome do pino para leitores de tela: o nome do local e se já foi pego. */
export function rotuloDoPino(local: Pick<Local, 'nome' | 'coletado'>): string {
  return local.coletado ? `${local.nome} (já peguei)` : local.nome
}

/**
 * Devolve o foco ao local ao fechar o detalhe: de onde a pessoa veio (o pino ou o item da
 * lista) ou, se ele não estiver na tela, o outro (os dois levam `data-local-id`).
 */
export function focarLocal(id: string, preferir: 'pino' | 'lista' = 'pino'): void {
  const doLocal = [...document.querySelectorAll<HTMLElement>('[data-local-id]')].filter(
    (elemento) => elemento.dataset['localId'] === id,
  )
  const ehPino = (elemento: HTMLElement) => elemento.classList.contains('pino-local')
  const preferido = doLocal.find((elemento) => ehPino(elemento) === (preferir === 'pino'))
  ;(preferido ?? doLocal[0])?.focus()
}
