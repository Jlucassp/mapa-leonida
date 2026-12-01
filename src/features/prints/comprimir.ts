// Prints (US-09): reduzidos no navegador antes do envio (RF-23), dentro dos limites da RN-04.
// Sem biblioteca: `createImageBitmap` + `canvas` bastam (docs/03-arquitetura.md).

/** RN-04 e o bucket `prints` (supabase/migrations): até 10 por local, até 5 MB cada. */
export const LIMITES_DOS_PRINTS = {
  porLocal: 10,
  bytes: 5 * 1024 * 1024,
  ladoMaior: 1920,
} as const

/** Qualidade do WebP (ou do JPEG): um print de 1920 × 1080 fica em torno de 300 KB. */
const QUALIDADE = 0.85

export type TipoDoPrint = 'image/webp' | 'image/jpeg'

/** Um print escolhido no formulário, já reduzido, esperando o "Salvar". */
export type PrintPronto = {
  /** Só para a lista do formulário (não vai para o banco). */
  id: string
  nome: string
  blob: Blob
  tipo: TipoDoPrint
  largura: number
  altura: number
  /** URL local (`blob:`) para a miniatura do formulário. */
  previa: string
}

/** Lado maior até `maximo`, sem distorcer e sem aumentar imagem pequena. */
export function medidasReduzidas(
  largura: number,
  altura: number,
  maximo: number = LIMITES_DOS_PRINTS.ladoMaior,
): { largura: number; altura: number } {
  const escala = Math.min(1, maximo / Math.max(largura, altura))
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  }
}

export function extensaoDoTipo(tipo: TipoDoPrint): 'webp' | 'jpg' {
  return tipo === 'image/webp' ? 'webp' : 'jpg'
}

function paraBlob(canvas: HTMLCanvasElement, tipo: TipoDoPrint): Promise<Blob | null> {
  return new Promise((pronto) => canvas.toBlob(pronto, tipo, QUALIDADE))
}

/**
 * Lê a imagem (JPG, PNG ou WebP), reduz o lado maior para 1920 px e devolve em WebP. O
 * Safari não gera WebP no canvas (entrega PNG): aí vai JPEG. Falha se não for imagem.
 */
export async function comprimirPrint(arquivo: File): Promise<PrintPronto> {
  const imagem = await createImageBitmap(arquivo) // já aplica a orientação da foto
  try {
    const { largura, altura } = medidasReduzidas(imagem.width, imagem.height)
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const contexto = canvas.getContext('2d')
    if (!contexto) throw new Error('Canvas indisponível')
    contexto.drawImage(imagem, 0, 0, largura, altura)

    let blob = await paraBlob(canvas, 'image/webp')
    let tipo: TipoDoPrint = 'image/webp'
    if (!blob || blob.type !== 'image/webp') {
      blob = await paraBlob(canvas, 'image/jpeg')
      tipo = 'image/jpeg'
    }
    if (!blob) throw new Error('Não deu para gerar a imagem')
    return {
      id: crypto.randomUUID(),
      nome: arquivo.name,
      blob,
      tipo,
      largura,
      altura,
      previa: URL.createObjectURL(blob),
    }
  } finally {
    imagem.close()
  }
}

/** "Cabe só mais 1 print" / "Este local já tem 10 prints": mensagem quando passa de 10. */
export function mensagemDeLimite(vagas: number): string {
  const maximo = LIMITES_DOS_PRINTS.porLocal
  if (vagas <= 0) {
    return `Este local já tem ${maximo} prints, o máximo. Remova algum para pôr outro.`
  }
  const quantos = vagas === 1 ? 'Cabe só mais 1 print' : `Cabem só mais ${vagas} prints`
  return `${quantos} neste local (o máximo é ${maximo}). Os outros ficaram de fora.`
}

export function mensagemDeTamanho(nome: string): string {
  return `“${nome}” passou de 5 MB mesmo depois de reduzido. Escolha uma imagem menor.`
}

export function mensagemDeArquivoInvalido(nome: string): string {
  return `Não deu para abrir “${nome}”. Use JPG, PNG ou WebP.`
}
