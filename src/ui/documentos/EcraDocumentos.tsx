import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { db } from '@/adapters/storage/db'
import { adicionarDocumento, eliminarDocumento, moverDocumentoParaPasta, reordenarDocumentos } from '@/adapters/storage/documentos'
import { criarPasta, eliminarPasta } from '@/adapters/storage/pastas'
import { correspondePesquisa, formatarDataHora } from '@/domain/formatacao'
import { ordenarDocumentos, type Documento, type Pasta } from '@/domain/documento'
import { PreviewPdf } from '@/ui/comum/PreviewPdf'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { descarregarFicheiro } from '@/adapters/ficheiros/download'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ArrowLeft, Download, FileText, FolderPlus, GripVertical, Paperclip, Search, Trash2, X } from 'lucide-react'

interface EcraDocumentosProps {
  onVoltar: () => void
}

/** Id do contentor "Sem pasta" — sentinela porque `pastaId: undefined` não serve de id de `useDroppable`/`SortableContext`. Nunca gravado, só usado nesta UI. */
const SEM_PASTA = 'sem-pasta'

export function EcraDocumentos({ onVoltar }: EcraDocumentosProps) {
  const documentos = useLiveQuery(() => db.documentos.toArray().then(ordenarDocumentos))
  const pastas = useLiveQuery(() => db.pastas.toArray().then((lista) => [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))))
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pesquisa, setPesquisa] = useState('')
  const [pastasAbertas, setPastasAbertas] = useState<string[]>([SEM_PASTA])
  const [novaPastaAberta, setNovaPastaAberta] = useState(false)
  const [nomeNovaPasta, setNomeNovaPasta] = useState('')
  const [aCriarPasta, setACriarPasta] = useState(false)
  const [pastaAEliminar, setPastaAEliminar] = useState<Pasta | null>(null)
  const [aEliminarPasta, setAEliminarPasta] = useState(false)
  const [itemArrastadoId, setItemArrastadoId] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarDocumento(id), {
    titulo: 'Eliminar documento?',
  })
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  const documentosFiltrados = documentos?.filter((documento) =>
    correspondePesquisa(pesquisa, [documento.etiqueta, formatarDataHora(documento.criadoEm)]),
  )
  const itemArrastado = documentos?.find((d) => d.id === itemArrastadoId)
  const semDocumentosNemPastas = documentos?.length === 0 && (!pastas || pastas.length === 0)
  const mensagemPastaVazia = documentos?.length === 0 ? 'Ainda sem documentos — adiciona um acima.' : 'Arrasta documentos para aqui.'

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

  async function criar() {
    if (!nomeNovaPasta.trim()) return
    setACriarPasta(true)
    try {
      const id = await criarPasta(nomeNovaPasta)
      setPastasAbertas((atual) => [...atual, id])
      setNomeNovaPasta('')
      setNovaPastaAberta(false)
    } finally {
      setACriarPasta(false)
    }
  }

  async function confirmarEliminarPasta() {
    if (!pastaAEliminar) return
    setAEliminarPasta(true)
    try {
      await eliminarPasta(pastaAEliminar.id)
      setPastaAEliminar(null)
    } finally {
      setAEliminarPasta(false)
    }
  }

  /** A que contentor (pasta ou "Sem pasta") pertence um id — de um documento, ou já o do próprio contentor (largado no espaço vazio). */
  function contentorDe(id: string): string {
    if (id === SEM_PASTA || pastas?.some((p) => p.id === id)) return id
    return documentos?.find((d) => d.id === id)?.pastaId ?? SEM_PASTA
  }

  async function arrastarTerminou(evento: DragEndEvent) {
    const { active, over } = evento
    setItemArrastadoId(null)
    if (!over || !documentos) return
    const docId = String(active.id)
    const documento = documentos.find((d) => d.id === docId)
    if (!documento) return

    const contentorDestino = contentorDe(String(over.id))
    const pastaOrigem = documento.pastaId ?? SEM_PASTA
    if (contentorDestino === pastaOrigem && active.id === over.id) return

    let listaFinal: Documento[]
    if (contentorDestino === pastaOrigem) {
      // Reordenar dentro da mesma pasta: `arrayMove` sobre os índices reais (arrastado incluído),
      // tal como o `dnd-kit` espera — reinserir "antes" do alvo, sem olhar à direção do arrasto,
      // ficava sempre uma posição atrás do esperado ao arrastar para baixo (bug reportado: só
      // parecia atualizar a arrastar para cima).
      const documentosDestino = ordenarDocumentos(documentos.filter((d) => (d.pastaId ?? SEM_PASTA) === contentorDestino))
      const indiceAtivo = documentosDestino.findIndex((d) => d.id === docId)
      const indiceOver = documentosDestino.findIndex((d) => d.id === over.id)
      listaFinal = indiceAtivo === -1 || indiceOver === -1 ? documentosDestino : arrayMove(documentosDestino, indiceAtivo, indiceOver)
    } else {
      // Mudou de pasta — o arrastado ainda não está na lista de destino, insere-se na posição do
      // alvo (ou no fim, se largado no espaço vazio da pasta).
      const documentosDestino = ordenarDocumentos(documentos.filter((d) => (d.pastaId ?? SEM_PASTA) === contentorDestino))
      const indiceOver = documentosDestino.findIndex((d) => d.id === over.id)
      listaFinal =
        indiceOver === -1
          ? [...documentosDestino, documento]
          : [...documentosDestino.slice(0, indiceOver), documento, ...documentosDestino.slice(indiceOver)]
      await moverDocumentoParaPasta(docId, contentorDestino === SEM_PASTA ? undefined : contentorDestino)
    }
    await reordenarDocumentos(listaFinal.map((d) => d.id))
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
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Documentos</h1>
          <p className="text-muted-foreground text-sm">Comunicados e outros PDFs de referência, sempre à mão — sem ligação a nenhum jogo.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setNovaPastaAberta(true)} className="shrink-0 gap-1">
          <FolderPlus className="size-4" />
          Nova pasta
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adicionar documento</CardTitle>
          <CardDescription>Escreve um nome e escolhe o PDF — fica logo disponível em "Sem pasta", arrasta depois para onde fizer sentido.</CardDescription>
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
        {semDocumentosNemPastas && (
          <Card className="border-dashed">
            <CardContent className="text-muted-foreground py-10 text-center text-sm">Ainda sem documentos.</CardContent>
          </Card>
        )}
        {pesquisa && documentos && documentos.length > 0 && documentosFiltrados?.length === 0 && (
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
            (documentos.length > 0 || (pastas && pastas.length > 0)) &&
            (!pastas || pastas.length === 0 ? (
              <DndContext sensors={sensores} onDragEnd={arrastarTerminou}>
                <SortableContext items={documentos.map((d) => d.id)} strategy={verticalListSortingStrategy}>
                  {documentos.map((documento) => (
                    <LinhaDocumentoArrastavel key={documento.id} documento={documento} onEliminar={() => pedirConfirmacao(documento.id)} />
                  ))}
                </SortableContext>
              </DndContext>
            ) : (
              <DndContext
                sensors={sensores}
                onDragStart={(e: DragStartEvent) => setItemArrastadoId(String(e.active.id))}
                onDragEnd={arrastarTerminou}
                onDragCancel={() => setItemArrastadoId(null)}
              >
                <Accordion type="multiple" value={pastasAbertas} onValueChange={setPastasAbertas} className="rounded-lg border px-3">
                  <SecaoPasta
                    id={SEM_PASTA}
                    titulo="Sem pasta"
                    documentos={documentos.filter((d) => !d.pastaId)}
                    mensagemVazia={mensagemPastaVazia}
                    onEliminarDocumento={(id) => pedirConfirmacao(id)}
                  />
                  {pastas.map((pasta) => (
                    <SecaoPasta
                      key={pasta.id}
                      id={pasta.id}
                      titulo={pasta.nome}
                      documentos={documentos.filter((d) => d.pastaId === pasta.id)}
                      mensagemVazia={mensagemPastaVazia}
                      onEliminarDocumento={(id) => pedirConfirmacao(id)}
                      onEliminarPasta={() => setPastaAEliminar(pasta)}
                    />
                  ))}
                </Accordion>
                <DragOverlay>
                  {itemArrastado && (
                    <Card className="flex-row items-center gap-2 p-2 pr-3 shadow-lg">
                      <GripVertical className="text-muted-foreground size-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{itemArrastado.etiqueta}</p>
                      </div>
                    </Card>
                  )}
                </DragOverlay>
              </DndContext>
            ))}
      </div>
      {dialogo}

      <Dialog open={novaPastaAberta} onOpenChange={(v) => !aCriarPasta && setNovaPastaAberta(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova pasta</DialogTitle>
            <DialogDescription>Só na raiz — sem subpastas. Dá-lhe o nome que quiseres (ex.: por competição).</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="nome-pasta">Nome</Label>
            <Input
              id="nome-pasta"
              value={nomeNovaPasta}
              onChange={(e) => setNomeNovaPasta(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && criar()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovaPastaAberta(false)} disabled={aCriarPasta}>
              Cancelar
            </Button>
            <Button onClick={criar} disabled={!nomeNovaPasta.trim() || aCriarPasta}>
              {aCriarPasta ? 'A criar…' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!pastaAEliminar} onOpenChange={(v) => !aEliminarPasta && !v && setPastaAEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar a pasta "{pastaAEliminar?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga também {documentos?.filter((d) => d.pastaId === pastaAEliminar?.id).length ?? 0} documento
              {(documentos?.filter((d) => d.pastaId === pastaAEliminar?.id).length ?? 0) === 1 ? '' : 's'} lá dentro — não fica em "Sem pasta", é
              eliminado por completo. Não pode ser desfeito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={aEliminarPasta}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarEliminarPasta} disabled={aEliminarPasta}>
              {aEliminarPasta ? 'A apagar…' : 'Apagar tudo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function SecaoPasta({
  id,
  titulo,
  documentos,
  mensagemVazia,
  onEliminarDocumento,
  onEliminarPasta,
}: {
  id: string
  titulo: string
  documentos: Documento[]
  mensagemVazia: string
  onEliminarDocumento: (id: string) => void
  onEliminarPasta?: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <AccordionItem value={id}>
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <AccordionTrigger className="min-w-0">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">{titulo}</span>
              <Badge variant="secondary" className="shrink-0">
                {documentos.length}
              </Badge>
            </span>
          </AccordionTrigger>
        </div>
        {onEliminarPasta && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Apagar pasta ${titulo}`}
            className="shrink-0"
            onClick={(e) => {
              e.stopPropagation()
              onEliminarPasta()
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
      <AccordionContent>
        <div ref={setNodeRef} className={`flex flex-col gap-2 rounded-lg p-1 transition-shadow ${isOver ? 'ring-primary ring-2' : ''}`}>
          <SortableContext items={documentos.map((d) => d.id)} strategy={verticalListSortingStrategy}>
            {documentos.map((documento) => (
              <LinhaDocumentoArrastavel key={documento.id} documento={documento} onEliminar={() => onEliminarDocumento(documento.id)} />
            ))}
          </SortableContext>
          {documentos.length === 0 && <p className="text-muted-foreground p-3 text-center text-xs">{mensagemVazia}</p>}
        </div>
      </AccordionContent>
    </AccordionItem>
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
