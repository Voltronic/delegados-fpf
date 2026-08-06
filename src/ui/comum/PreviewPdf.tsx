import { VisualizadorRegulamento } from '@/ui/regulamentos/VisualizadorRegulamento'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface PreviewPdfProps {
  url: string
  etiqueta: string
  onFechar: () => void
}

/** Preview em ecrã inteiro de um PDF já em miniatura na app (anexo) — mesmo `VisualizadorRegulamento` já usado para regulamentos. */
export function PreviewPdf({ url, etiqueta, onFechar }: PreviewPdfProps) {
  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div
        className="border-border flex items-center justify-between gap-2 border-b p-4"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <span className="truncate text-sm font-medium">{etiqueta}</span>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar preview" className="shrink-0">
          <X className="size-5" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto">
        <VisualizadorRegulamento origem={url} placeholderPesquisa="Pesquisar no documento…" />
      </div>
    </div>
  )
}
