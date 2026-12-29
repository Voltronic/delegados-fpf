import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { guardarFoto, eliminarFoto } from '@/adapters/storage/fotos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { nomeFoto } from '@/domain/formatacao'
import { PreviewImagem } from './PreviewImagem'
import { useConfirmarEliminar } from './useConfirmarEliminar'
import { descarregarFicheiro } from '@/adapters/ficheiros/download'
import { Button } from '@/components/ui/button'
import { Camera, Download, ImagePlus, X } from 'lucide-react'

interface GaleriaFotosProps {
  jogoId: string
  fotoIds: string[]
  onAlterar: (fotoIds: string[]) => void
}

export function GaleriaFotos({ jogoId, fotoIds, onAlterar }: GaleriaFotosProps) {
  const fotos = useLiveQuery(
    () => db.fotos.where('id').anyOf(fotoIds.length > 0 ? fotoIds : ['__nenhuma__']).toArray(),
    [fotoIds],
  )
  const [erro, setErro] = useState<string | null>(null)
  const [aImportar, setAImportar] = useState(false)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((fotoId) => remover(fotoId), {
    titulo: 'Eliminar foto?',
  })

  async function adicionar(origem: 'camara' | 'galeria') {
    setErro(null)
    setAImportar(true)
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      const foto = await guardarFoto(jogoId, blob)
      onAlterar([...fotoIds, foto.id])
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
    } finally {
      setAImportar(false)
    }
  }

  async function remover(fotoId: string) {
    await eliminarFoto(fotoId)
    onAlterar(fotoIds.filter((id) => id !== fotoId))
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {fotos?.map((foto) => (
          <MiniaturaFoto key={foto.id} blob={foto.blob} numero={foto.numero} onRemover={() => pedirConfirmacao(foto.id)} />
        ))}
        <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => adicionar('camara')} className="h-16 gap-1">
          <Camera className="size-4" />
          Câmara
        </Button>
        <Button type="button" variant="outline" size="sm" loading={aImportar} onClick={() => adicionar('galeria')} className="h-16 gap-1">
          <ImagePlus className="size-4" />
          Galeria
        </Button>
      </div>
      {erro && <p className="text-destructive text-sm">{erro}</p>}
      {dialogo}
    </div>
  )
}

function MiniaturaFoto({ blob, numero, onRemover }: { blob: Blob; numero: number; onRemover: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return (
    <div className="group relative size-16 overflow-hidden rounded-md border">
      {url && (
        <button type="button" onClick={() => setAVerGrande(true)} aria-label={`Ver ${nomeFoto(numero)} em grande`} className="block size-full">
          <img src={url} alt={nomeFoto(numero)} className="size-full object-cover" />
        </button>
      )}
      <span className="bg-background/80 absolute top-0 left-0 px-1 text-[10px] font-medium">
        {nomeFoto(numero)}
      </span>
      <button
        type="button"
        onClick={() => descarregarFicheiro(blob, `${nomeFoto(numero)}.jpg`)}
        aria-label={`Descarregar ${nomeFoto(numero)}`}
        className="bg-background/80 text-foreground absolute bottom-0 left-0 flex size-5 items-center justify-center rounded-tr-md"
      >
        <Download className="size-3" />
      </button>
      <button
        type="button"
        onClick={onRemover}
        aria-label={`Remover ${nomeFoto(numero)}`}
        className="bg-destructive text-destructive-foreground absolute top-0 right-0 flex size-5 items-center justify-center rounded-bl-md"
      >
        <X className="size-3" />
      </button>
      {aVerGrande && url && <PreviewImagem url={url} etiqueta={nomeFoto(numero)} onFechar={() => setAVerGrande(false)} />}
    </div>
  )
}
