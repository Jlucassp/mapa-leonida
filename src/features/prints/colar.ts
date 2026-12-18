// Colar um print com Ctrl+V no formulário do local (#93): a imagem copiada (um recorte da tela,
// uma imagem copiada do navegador) entra como se tivesse sido escolhida no campo "Prints".

/** Os mesmos tipos do campo de arquivo (`accept` do CampoDePrints). */
const TIPOS_ACEITOS = new Set(['image/jpeg', 'image/png', 'image/webp'])

/** Campos em que o Ctrl+V cola texto: aí, texto copiado vai para o campo, não vira print. */
export function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (alvo instanceof HTMLTextAreaElement) return true
  if (alvo instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'range', 'color'].includes(
      alvo.type,
    )
  }
  return alvo instanceof HTMLElement && alvo.isContentEditable === true
}

/**
 * As imagens de um Ctrl+V. Num campo de texto, se a área de transferência também tem texto
 * (uma imagem copiada de uma página costuma vir com o endereço), quem ganha é o texto e nada
 * vira print. Fora de um campo de texto, só as imagens contam.
 */
export function imagensColadas(dados: DataTransfer | null, emCampoDeTexto: boolean): File[] {
  if (!dados) return []
  if (emCampoDeTexto && dados.types.includes('text/plain')) return []
  return [...dados.files].filter((arquivo) => TIPOS_ACEITOS.has(arquivo.type))
}
