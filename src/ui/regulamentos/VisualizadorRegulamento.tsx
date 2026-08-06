import { useEffect, useRef, useState } from 'react'
import type { RenderTask } from 'pdfjs-dist'
import {
  abrirDocumento,
  pesquisarTexto,
  renderizarPagina,
  type DocumentoPdf,
  type OcorrenciaTexto,
} from '@/adapters/pdf/documentoPdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface VisualizadorRegulamentoProps {
  origem: string
  /** Texto do campo de pesquisa — varia consoante o PDF seja um regulamento ou outro documento (ex.: anexo do jogo). */
  placeholderPesquisa?: string
}

export function VisualizadorRegulamento({ origem, placeholderPesquisa = 'Pesquisar no regulamento…' }: VisualizadorRegulamentoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const filaRenderRef = useRef<Promise<void>>(Promise.resolve())
  const [documento, setDocumento] = useState<DocumentoPdf | null>(null)
  const [pagina, setPagina] = useState(1)
  const [termo, setTermo] = useState('')
  const [ocorrencias, setOcorrencias] = useState<OcorrenciaTexto[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    abrirDocumento(origem)
      .then((doc) => {
        if (!cancelado) setDocumento(doc)
      })
      .catch((e: unknown) => {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Falha ao abrir o PDF')
      })
    return () => {
      cancelado = true
    }
  }, [origem])

  useEffect(() => {
    if (!documento || !canvasRef.current) return
    const canvas = canvasRef.current
    let cancelado = false

    // Encadeado a pedido anterior: o pdf.js não aceita dois render() concorrentes
    // no mesmo canvas, e getPage() é assíncrono, por isso um `.cancel()` isolado
    // chega tarde de mais para evitar a sobreposição.
    filaRenderRef.current = filaRenderRef.current.catch(() => {}).then(async () => {
      if (cancelado) return
      let tarefa: RenderTask
      try {
        tarefa = await renderizarPagina(documento, pagina, canvas)
      } catch (e) {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Falha ao desenhar a página')
        return
      }
      if (cancelado) {
        tarefa.cancel()
        return
      }
      try {
        await tarefa.promise
      } catch (e) {
        if (!cancelado && !(e instanceof Error && e.name === 'RenderingCancelledException')) {
          setErro(e instanceof Error ? e.message : 'Falha ao desenhar a página')
        }
      }
    })

    return () => {
      cancelado = true
    }
  }, [documento, pagina])

  async function pesquisar() {
    if (!documento) return
    const resultado = await pesquisarTexto(documento, termo)
    setOcorrencias(resultado)
  }

  if (erro) return <p className="text-destructive">{erro}</p>
  if (!documento) return <p>A abrir regulamento…</p>

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex gap-2">
        <Input
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          placeholder={placeholderPesquisa}
        />
        <Button onClick={pesquisar}>Pesquisar</Button>
      </div>

      {ocorrencias && (
        <ul className="flex flex-col gap-1 text-sm">
          {ocorrencias.length === 0 && <li>Sem resultados para "{termo}".</li>}
          {ocorrencias.map((o) => (
            <li key={o.pagina}>
              <button
                type="button"
                className="text-left underline"
                onClick={() => setPagina(o.pagina)}
              >
                Página {o.pagina}: {o.trecho}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          disabled={pagina <= 1}
          onClick={() => setPagina((p) => p - 1)}
        >
          Anterior
        </Button>
        <span>
          Página {pagina} de {documento.numPages}
        </span>
        <Button
          variant="outline"
          disabled={pagina >= documento.numPages}
          onClick={() => setPagina((p) => p + 1)}
        >
          Seguinte
        </Button>
      </div>

      <canvas ref={canvasRef} className="border" />
    </div>
  )
}
