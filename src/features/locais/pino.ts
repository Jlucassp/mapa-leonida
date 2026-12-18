import { divIcon, type DivIcon } from 'leaflet'
import type { Classe } from '../../lib/classes'
import type { Categoria, Local } from './api'
import { DESENHOS_SOLTOS } from './desenhos'
// As regras do pino passam por cima das do Leaflet (`.leaflet-marker-icon` tem `display:
// block`), com o mesmo peso: vence a que vem depois. Importar o CSS do Leaflet aqui, antes,
// garante a ordem no build, seja qual for o módulo que chega primeiro ao pino.
import 'leaflet/dist/leaflet.css'
import './pino.css'

// Pino: círculo de 34 px com borda branca e o ícone do tipo (docs/05-ux.md), igual ao
// protótipo. O desenho de cada ícone vem do nome guardado em `categorias.icone` ou, quando a
// classe do local tem um, em `classes.icone` (#72). Os do círculo são só traço branco; os
// soltos (desenhos.ts) são o desenho inteiro, com as cores dele.

const ICONES: Record<string, string> = {
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  flag: '<path d="M6 21V4h11l-2 3.5L17 11H6"/>',
  target:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
  'shopping-bag': '<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  // Roubos, Exploração e Comida (#79). Os desenhos do jogo ficam na coluna da barra lateral
  // (iconesDaBarra.ts, #81); no pino, o círculo continua com estes traços.
  'saco-de-dinheiro':
    '<path d="M9 3.5h6L13.5 7h-3z"/>' +
    '<path d="M10.5 7C6.5 9.5 4.5 13 4.5 16c0 3.2 2.6 4.5 7.5 4.5s7.5-1.3 7.5-4.5c0-3-2-6.5-6-9"/>' +
    '<path d="M14 12c-.4-.6-1.1-1-2-1-1.1 0-2 .6-2 1.4 0 2 4 1.1 4 3 0 .9-.9 1.5-2 1.5-.9 0-1.6-.4-2-1M12 9.8v1.2M12 17v1.2"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
  talheres: '<path d="M6.5 3v6.5a2 2 0 0 0 4 0V3M8.5 9.5V21M17.5 21V3c-2 1.5-3 4-3 7v3h3"/>',
  // Pessoal (#93): a seta de navegação, como na coluna.
  seta: '<path d="M12 3.5 18.5 20 12 16l-6.5 4z"/>',
  circle: '<circle cx="12" cy="12" r="3"/>',
}

/** O pino deste ícone é o desenho solto, sem o círculo do tipo. */
export function ehIconeSolto(icone: string | undefined): boolean {
  return icone !== undefined && Object.hasOwn(DESENHOS_SOLTOS, icone)
}

const COR_PADRAO = '#6b7280'

/** A cor vem do banco, que já confere o formato; aqui só passa o que for `#rrggbb`. */
export function corSegura(cor: string | undefined): string {
  return cor && /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : COR_PADRAO
}

// Com o `xmlns`, o mesmo SVG serve dentro do HTML do pino e sozinho, como imagem (urlDoIcone).
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"'

export function svgDoIcone(icone: string | undefined): string {
  const solto = icone && ehIconeSolto(icone) ? DESENHOS_SOLTOS[icone] : undefined
  if (solto) return `${SVG} viewBox="0 0 96 96" aria-hidden="true">${solto}</svg>`
  return `${SVG} viewBox="0 0 24 24" aria-hidden="true">${desenhoDoCirculo(icone)}</svg>`
}

function desenhoDoCirculo(icone: string | undefined): string {
  return (icone && ICONES[icone]) ?? ICONES['circle'] ?? ''
}

/**
 * O pino em miniatura, num SVG que vale sozinho (#75): o que o filtro, a lista, o cartão e o
 * cartão da live mostram no lugar da bolinha de cor. Solto, é o próprio desenho; senão, o
 * círculo na cor do tipo com o ícone em traço branco, nas proporções do pino do mapa (34 px de
 * círculo, ícone de 18). Cores e traço vão em atributos: como imagem, o CSS da página não chega.
 */
export function svgDoMiniPino(icone: string | undefined, cor: string | undefined): string {
  if (ehIconeSolto(icone)) return svgDoIcone(icone)
  return (
    `${SVG} viewBox="0 0 34 34" aria-hidden="true">` +
    `<circle cx="17" cy="17" r="15.5" fill="${corSegura(cor)}" stroke="#fff" stroke-width="3"/>` +
    '<svg x="8" y="8" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    `${desenhoDoCirculo(icone)}</svg></svg>`
  )
}

const urls = new Map<string, string>()

/**
 * O mini pino como endereço `data:` para um `<img>`: a CSP aceita imagens `data:` (docs/03), e
 * assim o SVG entra sem `dangerouslySetInnerHTML`. Guardado por ícone e cor: a lista repete os
 * mesmos poucos.
 */
export function urlDoIcone(icone: string | undefined, cor: string | undefined): string {
  const chave = `${icone ?? ''}|${corSegura(cor)}`
  let url = urls.get(chave)
  if (!url) {
    url = `data:image/svg+xml,${encodeURIComponent(svgDoMiniPino(icone, cor))}`
    urls.set(chave, url)
  }
  return url
}

/**
 * Coletado: esmaecido (RF-12). Com o cartão aberto, o pino não muda de desenho (#74): só fica por
 * cima dos outros (`zIndexOffset`) e com `aria-current`, no CamadaPinos.
 */
export type EstadoDoPino = { coletado?: boolean }

/** Classes do elemento do pino; o CSS fica em pino.css. */
export function classesDoPino({ coletado = false }: EstadoDoPino = {}) {
  return coletado ? 'pino-local pino-local--coletado' : 'pino-local'
}

/**
 * O ícone do pino de um local: o da classe, se ela tiver um (as Meditações, #75, por exemplo);
 * senão, o da classe-mãe (as Cartas Colecionáveis dão o desenho às 16 subclasses, #79); senão,
 * o da categoria. A cor é sempre a da categoria.
 */
export function iconeDoLocal(
  classe: Pick<Classe, 'icone'> | undefined,
  categoria: Pick<Categoria, 'icone'> | undefined,
  mae?: Pick<Classe, 'icone'>,
): string | undefined {
  return classe?.icone ?? mae?.icone ?? categoria?.icone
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
      html: ehIconeSolto(nome)
        ? `<span class="pino-local__solto">${svgDoIcone(nome)}</span>`
        : `<span class="pino-local__circulo">${svgDoIcone(nome)}</span>`,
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
 * Devolve o foco ao local ao fechar o cartão: de onde a pessoa veio (o pino ou o item da
 * lista) ou, se ele não estiver na tela (a barra escondida, o pino que os filtros tiraram), o
 * outro (os dois levam `data-local-id`). O pino recebe o foco sem rolar o contêiner do mapa (o
 * Leaflet anda até ele, se precisar).
 */
export function focarLocal(id: string, preferir: 'pino' | 'lista' = 'pino'): void {
  const doLocal = [...document.querySelectorAll<HTMLElement>('[data-local-id]')].filter(
    (elemento) => elemento.dataset['localId'] === id,
  )
  const ehPino = (elemento: HTMLElement) => elemento.classList.contains('pino-local')
  const emOrdem = [
    ...doLocal.filter((elemento) => ehPino(elemento) === (preferir === 'pino')),
    ...doLocal.filter((elemento) => ehPino(elemento) !== (preferir === 'pino')),
  ]
  for (const elemento of emOrdem) {
    elemento.focus({ preventScroll: ehPino(elemento) })
    if (document.activeElement === elemento) return
  }
}
