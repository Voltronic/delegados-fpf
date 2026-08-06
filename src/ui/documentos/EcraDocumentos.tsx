import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarDocumento, eliminarDocumento } from '@/adapters/storage/documentos'
import { formatarDataHora } from '@/domain/formatacao'
import type { Documento } from '@/domain/documento'
import { PreviewPdf } from '@/ui/comum/PreviewPdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ArrowLeft, FileText, Trash2, Upload } from 'lucide-react'

interface EcraDocumentosProps {
  onVoltar: () => void
}

export function EcraDocumentos({ onVoltar }: EcraDocumentosProps) {
  const documentos = useLiveQuery(() =>
    db.documentos.toArray().then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
  )
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function adicionar(ficheiro: Blob) {
    setAImportar(true)
    setErro(null)
    try {
      await adicionarDocumento(etiqueta.trim(), ficheiro)
      setEtiqueta('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o documento')
    } finally {
      setAImportar(false)
    }
  }

  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 pb-24"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onVoltar} aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documentos</h1>
          <p className="text-muted-foreground text-sm">Comunicados e outros PDFs de referência, sempre à mão — sem ligação a nenhum jogo.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adicionar documento</CardTitle>
          <CardDescription>Escreve um nome e escolhe o PDF — fica logo disponível na lista abaixo.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Nome do documento (ex.: Comunicado 12/2026)…"
              value={etiqueta}
              onChange={(e) => setEtiqueta(e.target.value)}
              className="sm:flex-1"
            />
            <input
              ref={inputPdfRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const ficheiro = e.target.files?.[0]
                e.target.value = ''
                if (ficheiro) adicionar(ficheiro)
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => inputPdfRef.current?.click()}
              className="gap-1"
            >
              <Upload className="size-4" />
              {aImportar ? 'A importar…' : 'Escolher PDF'}
            </Button>
          </div>
          {erro && <p className="text-destructive text-sm">{erro}</p>}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        {documentos?.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="text-muted-foreground py-10 text-center text-sm">Ainda sem documentos.</CardContent>
          </Card>
        )}
        {documentos?.map((documento) => (
          <LinhaDocumento key={documento.id} documento={documento} onEliminar={() => eliminarDocumento(documento.id)} />
        ))}
      </div>
    </div>
  )
}

function LinhaDocumento({ documento, onEliminar }: { documento: Documento; onEliminar: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVer, setAVer] = useState(false)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(documento.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [documento.ficheiro])

  return (
    <Card className="flex-row items-center gap-2 p-2 pr-3">
      <button
        type="button"
        onClick={() => setAVer(true)}
        disabled={!url}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-2 text-left hover:bg-accent/50"
      >
        <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-md">
          <FileText className="text-muted-foreground size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{documento.etiqueta}</p>
          <p className="text-muted-foreground text-xs">{formatarDataHora(documento.criadoEm)}</p>
        </div>
      </button>
      <Button variant="ghost" size="icon" aria-label={`Eliminar ${documento.etiqueta}`} onClick={onEliminar} className="shrink-0">
        <Trash2 className="size-4" />
      </Button>
      {aVer && url && <PreviewPdf url={url} etiqueta={documento.etiqueta} onFechar={() => setAVer(false)} />}
    </Card>
  )
}
