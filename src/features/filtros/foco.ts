/** O campo de busca é um só na tela: o atalho "/" o acha por este id. */
export const ID_DA_BUSCA = 'busca-de-locais'

/** Atalho "/" (docs/05-ux.md): leva o foco à busca e seleciona o que já estava escrito. */
export function focarBusca(): boolean {
  const campo = document.getElementById(ID_DA_BUSCA)
  if (!(campo instanceof HTMLInputElement)) return false
  campo.focus()
  campo.select()
  return true
}
