/**
 * Leva o foco ao mapa (o contêiner do Leaflet, que o teclado já usa: setas e +/-). Serve
 * quando o que tinha o foco sumiu, como o detalhe de um local excluído. Sem rolar a página:
 * no celular, quem está no painel continua vendo o aviso.
 */
export function focarMapa(): void {
  document.querySelector<HTMLElement>('.leaflet-container')?.focus({ preventScroll: true })
}
