import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface PreviewImagemProps {
  url: string
  etiqueta: string
  onFechar: () => void
}

/** Preview em ecrã inteiro de uma imagem já em miniatura na app (foto, anexo) — toque fora da imagem também fecha. */
export function PreviewImagem({ url, etiqueta, onFechar }: PreviewImagemProps) {
  return (
    <div className="bg-background/95 fixed inset-0 z-50 flex flex-col" onClick={onFechar}>
      <div className="flex items-center justify-between gap-2 p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <span className="truncate text-sm font-medium">{etiqueta}</span>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar preview" className="shrink-0">
          <X className="size-5" />
        </Button>
      </div>
      <div className="flex flex-1 items-center justify-center overflow-auto p-4">
        <img src={url} alt={etiqueta} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
      </div>
    </div>
  )
}
