import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarAnexo, eliminarAnexo } from '@/adapters/storage/anexos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { descarregarFicheiro, extensaoDoTipo } from '@/adapters/ficheiros/download'
import { PreviewImagem } from '@/ui/comum/PreviewImagem'
import { PreviewPdf } from '@/ui/comum/PreviewPdf'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Camera, ImagePlus, FileText, Download } from 'lucide-react'
import type { Anexo } from '@/domain/jogo'

interface AnexosJogoProps {
  jogoId: string
}

export function AnexosJogo({ jogoId }: AnexosJogoProps) {
  const anexos = useLiveQuery(() => db.anexos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarAnexo(id), {
    titulo: 'Eliminar documento?',
  })

  async function adicionar(ficheiro: Blob) {
    setAImportar(true)
    setErro(null)
    try {
      await adicionarAnexo(jogoId, etiqueta.trim(), ficheiro)
      setEtiqueta('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o documento')
    } finally {
      setAImportar(false)
    }
  }

  async function adicionarFoto(origem: 'camara' | 'galeria') {
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      await adicionar(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documentos do jogo</CardTitle>
        <CardDescription>Maquetes, plantas, cartazes, PDFs — consultáveis em qualquer modo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Input
            placeholder="Etiqueta (ex.: Equipa visitada)…"
            value={etiqueta}
            onChange={(e) => setEtiqueta(e.target.value)}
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
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => adicionarFoto('camara')}
              className="gap-1"
            >
              <Camera className="size-4" />
              Câmara
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => adicionarFoto('galeria')}
              className="gap-1"
            >
              <ImagePlus className="size-4" />
              Galeria
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => inputPdfRef.current?.click()}
              className="gap-1"
            >
              <FileText className="size-4" />
              PDF
            </Button>
          </div>
        </div>
        {erro && <p className="text-destructive text-sm">{erro}</p>}

        <div className="flex flex-wrap gap-3">
          {anexos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem documentos.</p>}
          {anexos?.map((anexo) => <MiniaturaAnexo key={anexo.id} anexo={anexo} onEliminar={() => pedirConfirmacao(anexo.id)} />)}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

export function MiniaturaAnexo({ anexo, onEliminar }: { anexo: Anexo; onEliminar: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)
  const ePdf = anexo.ficheiro.type === 'application/pdf'

  useEffect(() => {
    const objectUrl = URL.createObjectURL(anexo.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [anexo.ficheiro])

  return (
    <div className="group relative w-36 overflow-hidden rounded-md border">
      {url && (
        <button type="button" onClick={() => setAVerGrande(true)} aria-label={`Ver ${anexo.etiqueta} em grande`} className="block">
          {ePdf ? (
            <div className="bg-muted flex h-36 w-36 items-center justify-center">
              <FileText className="text-muted-foreground size-10" />
            </div>
          ) : (
            <img src={url} alt={anexo.etiqueta} className="h-36 w-36 object-cover" />
          )}
        </button>
      )}
      <p className="line-clamp-2 p-1 text-xs break-words">{anexo.etiqueta}</p>
      <button
        type="button"
        onClick={() => descarregarFicheiro(anexo.ficheiro, `${anexo.etiqueta}.${extensaoDoTipo(anexo.ficheiro.type)}`)}
        aria-label={`Descarregar ${anexo.etiqueta}`}
        className="bg-background/80 text-foreground absolute top-0 left-0 flex size-5 items-center justify-center rounded-br-md"
      >
        <Download className="size-3" />
      </button>
      <button
        type="button"
        onClick={onEliminar}
        aria-label={`Eliminar ${anexo.etiqueta}`}
        className="bg-destructive text-destructive-foreground absolute top-0 right-0 flex size-5 items-center justify-center rounded-bl-md"
      >
        <Trash2 className="size-3" />
      </button>
      {aVerGrande && url && ePdf && <PreviewPdf url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
      {aVerGrande && url && !ePdf && <PreviewImagem url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
    </div>
  )
}
