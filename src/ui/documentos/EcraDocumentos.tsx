import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent, type DraggableAttributes, type DraggableSyntheticListeners } from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { db } from '@/adapters/storage/db'
import { adicionarDocumento, eliminarDocumento, reordenarDocumentos } from '@/adapters/storage/documentos'
import { correspondePesquisa, formatarDataHora } from '@/domain/formatacao'
import { ordenarDocumentos, type Documento } from '@/domain/documento'
import { PreviewPdf } from '@/ui/comum/PreviewPdf'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { descarregarFicheiro } from '@/adapters/ficheiros/download'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ArrowLeft, Download, FileText, GripVertical, Paperclip, Search, Trash2, X } from 'lucide-react'

interface EcraDocumentosProps {
  onVoltar: () => void
}

export function EcraDocumentos({ onVoltar }: EcraDocumentosProps) {
  const documentos = useLiveQuery(() => db.documentos.toArray().then(ordenarDocumentos))
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pesquisa, setPesquisa] = useState('')
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarDocumento(id), {
    titulo: 'Eliminar documento?',
  })
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const documentosFiltrados = documentos?.filter((documento) =>
    correspondePesquisa(pesquisa, [documento.etiqueta, formatarDataHora(documento.criadoEm)]),
  )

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

  async function arrastarTerminou(evento: DragEndEvent) {
    const { active, over } = evento
    if (!documentos || !over || active.id === over.id) return
    const indiceAntigo = documentos.findIndex((d) => d.id === active.id)
    const indiceNovo = documentos.findIndex((d) => d.id === over.id)
    if (indiceAntigo === -1 || indiceNovo === -1) return
    await reordenarDocumentos(arrayMove(documentos, indiceAntigo, indiceNovo).map((d) => d.id))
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
              <Paperclip className="size-4" />
              {aImportar ? 'A importar…' : 'Escolher PDF'}
            </Button>
          </div>
          {erro && <p className="text-destructive text-sm">{erro}</p>}
        </CardContent>
      </Card>

      {documentos !== undefined && documentos.length > 0 && (
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <Input
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder="Pesquisar documentos…"
            aria-label="Pesquisar documentos"
            className="bg-muted h-11 rounded-full border-none pl-10 pr-10"
          />
          {pesquisa && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Limpar pesquisa"
              onClick={() => setPesquisa('')}
              className="absolute top-1/2 right-2 -translate-y-1/2"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {documentos?.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="text-muted-foreground py-10 text-center text-sm">Ainda sem documentos.</CardContent>
          </Card>
        )}
        {documentos && documentos.length > 0 && documentosFiltrados?.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="text-muted-foreground py-10 text-center text-sm">
              Nenhum documento encontrado para “{pesquisa}”.
            </CardContent>
          </Card>
        )}
        {pesquisa
          ? documentosFiltrados?.map((documento) => (
              <LinhaDocumento key={documento.id} documento={documento} onEliminar={() => pedirConfirmacao(documento.id)} />
            ))
          : documentos &&
            documentos.length > 0 && (
              <DndContext sensors={sensores} onDragEnd={arrastarTerminou}>
                <SortableContext items={documentos.map((d) => d.id)} strategy={verticalListSortingStrategy}>
                  {documentos.map((documento) => (
                    <LinhaDocumentoArrastavel key={documento.id} documento={documento} onEliminar={() => pedirConfirmacao(documento.id)} />
                  ))}
                </SortableContext>
              </DndContext>
            )}
      </div>
      {dialogo}
    </div>
  )
}

interface Arrastar {
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
}

function LinhaDocumentoArrastavel({ documento, onEliminar }: { documento: Documento; onEliminar: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: documento.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : undefined, zIndex: isDragging ? 1 : undefined }}
    >
      <LinhaDocumento documento={documento} onEliminar={onEliminar} arrastar={{ attributes, listeners }} />
    </div>
  )
}

function LinhaDocumento({
  documento,
  onEliminar,
  arrastar,
}: {
  documento: Documento
  onEliminar: () => void
  arrastar?: Arrastar
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVer, setAVer] = useState(false)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(documento.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [documento.ficheiro])

  return (
    <Card className="flex-row items-center gap-2 p-2 pr-3">
      {arrastar && (
        <button
          type="button"
          aria-label={`Arrastar para reordenar ${documento.etiqueta}`}
          className="text-muted-foreground shrink-0 touch-none p-1"
          {...arrastar.attributes}
          {...arrastar.listeners}
        >
          <GripVertical className="size-4" />
        </button>
      )}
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
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Descarregar ${documento.etiqueta}`}
        onClick={() => descarregarFicheiro(documento.ficheiro, `${documento.etiqueta}.pdf`)}
        className="shrink-0"
      >
        <Download className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Eliminar ${documento.etiqueta}`} onClick={onEliminar} className="shrink-0">
        <Trash2 className="size-4" />
      </Button>
      {aVer && url && <PreviewPdf url={url} etiqueta={documento.etiqueta} onFechar={() => setAVer(false)} />}
    </Card>
  )
}
