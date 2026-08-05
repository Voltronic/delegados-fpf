import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { VisualizadorRegulamento } from './VisualizadorRegulamento'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface RegulamentoOverlayProps {
  competicaoId: string
  onFechar: () => void
}

/** Visualização em ecrã inteiro do regulamento de uma competição — mesmo `VisualizadorRegulamento` já usado em Configuração → Competições, só sem a capacidade de importar/substituir. */
export function RegulamentoOverlay({ competicaoId, onFechar }: RegulamentoOverlayProps) {
  const regulamento = useLiveQuery(() => db.regulamentos.where('competicaoId').equals(competicaoId).first(), [competicaoId])
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!regulamento) return
    const objectUrl = URL.createObjectURL(regulamento.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [regulamento])

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div
        className="flex items-center gap-2 border-b p-4"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar regulamento">
          <X className="size-5" />
        </Button>
        <h1 className="text-lg font-semibold">Regulamento</h1>
      </div>
      <div className="flex-1 overflow-y-auto">
        {url ? <VisualizadorRegulamento origem={url} /> : <p className="text-muted-foreground p-4 text-sm">A abrir regulamento…</p>}
      </div>
    </div>
  )
}
