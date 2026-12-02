/** Baixa um texto como arquivo (o navegador pergunta onde salvar, ou salva em Downloads). */
export function baixarArquivo(nome: string, conteudo: string, tipo = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  document.body.append(link)
  link.click()
  link.remove()
  // Dá tempo de o download começar antes de liberar a URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
