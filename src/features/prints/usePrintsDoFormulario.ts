import { useEffect, useRef, useState } from 'react'
import type { PrintComUrl } from './api'
import {
  comprimirPrint,
  LIMITES_DOS_PRINTS,
  mensagemDeArquivoInvalido,
  mensagemDeLimite,
  mensagemDeTamanho,
  type PrintPronto,
} from './comprimir'

/**
 * Os prints de um formulário de local (US-09): os que já existem (no "Editar"), os
 * marcados para sair e os novos escolhidos, já reduzidos. Nada vai para o servidor antes
 * do "Salvar": "Cancelar" desfaz tudo.
 */
export function usePrintsDoFormulario(existentes: readonly PrintComUrl[]) {
  const [novos, setNovos] = useState<PrintPronto[]>([])
  const [removidos, setRemovidos] = useState<ReadonlySet<string>>(() => new Set())
  const [preparando, setPreparando] = useState<{ feitos: number; total: number } | null>(null)
  const [erros, setErros] = useState<string[]>([])
  // Quantas imagens já foram coladas (#93): dá o nome "Imagem colada 1", "Imagem colada 2"…
  const coladas = useRef(0)

  // As prévias são URLs `blob:` locais: liberadas ao tirar o print e ao fechar o formulário.
  const previas = useRef(new Set<string>())
  useEffect(() => {
    const abertas = previas.current
    return () => abertas.forEach((previa) => URL.revokeObjectURL(previa))
  }, [])

  const total = existentes.length - removidos.size + novos.length
  const vagas = LIMITES_DOS_PRINTS.porLocal - total

  /** Reduz os arquivos escolhidos, um de cada vez, até o limite de 10 por local. */
  async function escolher(arquivos: readonly File[]) {
    if (preparando || arquivos.length === 0) return
    const cabem = arquivos.slice(0, Math.max(vagas, 0))
    const mensagens = cabem.length < arquivos.length ? [mensagemDeLimite(vagas)] : []
    const prontos: PrintPronto[] = []
    setErros([])
    setPreparando({ feitos: 0, total: cabem.length })
    for (const [indice, arquivo] of cabem.entries()) {
      try {
        const pronto = await comprimirPrint(arquivo)
        if (pronto.blob.size > LIMITES_DOS_PRINTS.bytes) {
          URL.revokeObjectURL(pronto.previa)
          mensagens.push(mensagemDeTamanho(arquivo.name))
        } else {
          previas.current.add(pronto.previa)
          prontos.push(pronto)
        }
      } catch {
        mensagens.push(mensagemDeArquivoInvalido(arquivo.name))
      }
      setPreparando({ feitos: indice + 1, total: cabem.length })
    }
    setNovos((antes) => [...antes, ...prontos])
    setErros(mensagens)
    setPreparando(null)
  }

  /**
   * Ctrl+V (#93): as imagens coladas entram como se tivessem sido escolhidas. Um recorte da
   * tela chega como "image.png"; aqui ganha um nome que diz o que é.
   */
  async function colar(imagens: readonly File[]) {
    if (preparando || imagens.length === 0) return
    const nomeadas = imagens.map((imagem) => {
      coladas.current += 1
      return new File([imagem], `Imagem colada ${coladas.current}`, { type: imagem.type })
    })
    await escolher(nomeadas)
  }

  function tirarNovo(id: string) {
    const print = novos.find((novo) => novo.id === id)
    if (print) {
      URL.revokeObjectURL(print.previa)
      previas.current.delete(print.previa)
    }
    setNovos((antes) => antes.filter((novo) => novo.id !== id))
    setErros([])
  }

  /** Marca (ou desmarca) um print que já existe para sair ao salvar. */
  function alternarRemocao(id: string) {
    setRemovidos((antes) => {
      const depois = new Set(antes)
      if (depois.has(id)) depois.delete(id)
      else depois.add(id)
      return depois
    })
    setErros([])
  }

  return {
    novos,
    removidos,
    preparando,
    erros,
    total,
    vagas,
    escolher,
    colar,
    tirarNovo,
    alternarRemocao,
    /** O que o "Salvar" manda para o servidor. */
    mudancas: () => ({
      novos,
      removidos: existentes.filter((print) => removidos.has(print.id)),
    }),
  }
}

export type PrintsDoFormulario = ReturnType<typeof usePrintsDoFormulario>
