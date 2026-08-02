import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

export type DocumentoPdf = PDFDocumentProxy

export interface OcorrenciaTexto {
  pagina: number
  trecho: string
}

export async function abrirDocumento(origem: string): Promise<DocumentoPdf> {
  // Sem isto, páginas com fontes não incorporadas (Helvetica, Times, ...)
  // ficam à espera para sempre dos dados da fonte — o render() nunca resolve
  // nem rejeita, e o pdf.js não avisa.
  const tarefa = pdfjsLib.getDocument({ url: origem, standardFontDataUrl: '/pdfjs/standard_fonts/' })
  return tarefa.promise
}

export async function renderizarPagina(
  documento: DocumentoPdf,
  numeroPagina: number,
  canvas: HTMLCanvasElement,
): Promise<RenderTask> {
  const pagina = await documento.getPage(numeroPagina)
  const viewport = pagina.getViewport({ scale: 1.4 })

  canvas.width = viewport.width
  canvas.height = viewport.height

  return pagina.render({ canvas, viewport })
}

export async function pesquisarTexto(
  documento: DocumentoPdf,
  termo: string,
): Promise<OcorrenciaTexto[]> {
  const termoNormalizado = termo.trim().toLowerCase()
  if (!termoNormalizado) return []

  const ocorrencias: OcorrenciaTexto[] = []

  for (let numeroPagina = 1; numeroPagina <= documento.numPages; numeroPagina++) {
    const pagina = await documento.getPage(numeroPagina)
    const conteudo = await pagina.getTextContent()
    const textoPagina = conteudo.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')

    const indice = textoPagina.toLowerCase().indexOf(termoNormalizado)
    if (indice !== -1) {
      const inicio = Math.max(0, indice - 30)
      const fim = Math.min(textoPagina.length, indice + termoNormalizado.length + 30)
      ocorrencias.push({
        pagina: numeroPagina,
        trecho: `…${textoPagina.slice(inicio, fim)}…`,
      })
    }
  }

  return ocorrencias
}
