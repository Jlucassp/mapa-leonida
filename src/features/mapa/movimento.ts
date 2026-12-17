/** Ao escolher um local na lista (RF-34): perto o bastante para ver as ruas em volta. */
export const ZOOM_AO_CENTRALIZAR = -1

/** Com `prefers-reduced-motion`, o mapa vai direto, sem animar zoom, voo nem inércia. */
export function prefereMenosMovimento(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
