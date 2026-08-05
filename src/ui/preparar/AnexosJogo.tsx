import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarAnexo, eliminarAnexo } from '@/adapters/storage/anexos'
import { escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { PreviewImagem } from '@/ui/comum/PreviewImagem'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Paperclip } from 'lucide-react'
import type { Anexo } from '@/domain/jogo'

interface AnexosJogoProps {
  jogoId: string
}

export function AnexosJogo({ jogoId }: AnexosJogoProps) {
  const anexos = useLiveQuery(() => db.anexos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function adicionar() {
    if (!etiqueta.trim()) return
    setAImportar(true)
    setErro(null)
    try {
      const blob = await escolherFotoDaGaleria()
      await adicionarAnexo(jogoId, etiqueta.trim(), blob)
      setEtiqueta('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o anexo')
    } finally {
      setAImportar(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Anexos do jogo</CardTitle>
        <CardDescription>Maquetes, plantas, cartazes — consultáveis em qualquer modo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex gap-2">
          <Input
            placeholder="Etiqueta (ex.: Equipa visitada)…"
            value={etiqueta}
            onChange={(e) => setEtiqueta(e.target.value)}
          />
          <Button type="button" onClick={adicionar} disabled={!etiqueta.trim() || aImportar} className="gap-1">
            <Paperclip className="size-4" />
            {aImportar ? 'A importar…' : 'Escolher'}
          </Button>
        </div>
        {erro && <p className="text-destructive text-sm">{erro}</p>}

        <div className="flex flex-wrap gap-3">
          {anexos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem anexos.</p>}
          {anexos?.map((anexo) => <MiniaturaAnexo key={anexo.id} anexo={anexo} onEliminar={() => eliminarAnexo(anexo.id)} />)}
        </div>
      </CardContent>
    </Card>
  )
}

function MiniaturaAnexo({ anexo, onEliminar }: { anexo: Anexo; onEliminar: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(anexo.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [anexo.ficheiro])

  return (
    <div className="group relative w-28 overflow-hidden rounded-md border">
      {url && (
        <button type="button" onClick={() => setAVerGrande(true)} aria-label={`Ver ${anexo.etiqueta} em grande`} className="block">
          <img src={url} alt={anexo.etiqueta} className="h-28 w-28 object-cover" />
        </button>
      )}
      <p className="truncate p-1 text-xs">{anexo.etiqueta}</p>
      <button
        type="button"
        onClick={onEliminar}
        aria-label={`Eliminar ${anexo.etiqueta}`}
        className="bg-destructive text-destructive-foreground absolute top-0 right-0 flex size-5 items-center justify-center rounded-bl-md"
      >
        <Trash2 className="size-3" />
      </button>
      {aVerGrande && url && <PreviewImagem url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
    </div>
  )
}
