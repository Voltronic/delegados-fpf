import { usePinchZoom } from './usePinchZoom'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface PreviewImagemProps {
  url: string
  etiqueta: string
  onFechar: () => void
}

/**
 * Preview em ecrã inteiro de uma imagem já em miniatura na app (foto, anexo) — toque fora da
 * imagem fecha; dentro da imagem, zoom por pinça em qualquer zona (mantém o ponto entre os dedos
 * fixo no ecrã), duplo toque alterna entre 1x e 2.5x, um dedo arrasta enquanto ampliada. Sem
 * `<img>` nativo a fazer scroll — o zoom é sempre `transform`, nunca o scroll da página.
 */
export function PreviewImagem({ url, etiqueta, onFechar }: PreviewImagemProps) {
  const { containerRef, transformacao, ampliada, handlers } = usePinchZoom<HTMLImageElement>()

  return (
    <div className="bg-background/95 fixed inset-0 z-50 flex flex-col" onClick={onFechar}>
      <div className="flex items-center justify-between gap-2 p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <span className="truncate text-sm font-medium">{etiqueta}</span>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar preview" className="shrink-0">
          <X className="size-5" />
        </Button>
      </div>
      <div ref={containerRef} className="flex flex-1 items-center justify-center overflow-hidden p-4">
        <img
          src={url}
          alt={etiqueta}
          draggable={false}
          className="max-h-full max-w-full touch-none object-contain select-none"
          style={{
            transform: `translate(${transformacao.x}px, ${transformacao.y}px) scale(${transformacao.escala})`,
            cursor: ampliada ? 'grab' : undefined,
          }}
          onClick={(e) => e.stopPropagation()}
          {...handlers}
        />
      </div>
    </div>
  )
}
