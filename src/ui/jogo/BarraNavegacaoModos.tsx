import { ClipboardCheck, FileText, ListChecks, Play, Users } from 'lucide-react'
import type { Fase } from '@/domain/jogo'
import { useRipple } from '@/components/ui/ripple'
import { cn } from '@/lib/utils'

interface ModoNav {
  id: Fase
  etiqueta: string
  Icone: typeof ClipboardCheck
}

const MODOS: ModoNav[] = [
  { id: 'preparar', etiqueta: 'Preparar', Icone: ListChecks },
  { id: 'pre', etiqueta: 'Pré-jogo', Icone: ClipboardCheck },
  { id: 'reuniao', etiqueta: 'Reunião', Icone: Users },
  { id: 'jogo', etiqueta: 'Jogo', Icone: Play },
  { id: 'pos', etiqueta: 'Pós-jogo', Icone: FileText },
]

interface BarraNavegacaoModosProps {
  ativo: Fase
  onMudar: (fase: Fase) => void
}

export function BarraNavegacaoModos({ ativo, onMudar }: BarraNavegacaoModosProps) {
  return (
    <nav
      className="bg-card border-border shadow-elevation-2 fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {MODOS.map((modo) => (
        <ItemNav key={modo.id} modo={modo} ativo={ativo === modo.id} onSelecionar={() => onMudar(modo.id)} />
      ))}
    </nav>
  )
}

function ItemNav({
  modo,
  ativo,
  onSelecionar,
}: {
  modo: ModoNav
  ativo: boolean
  onSelecionar: () => void
}) {
  const { onPointerDown, rippleElement } = useRipple()
  const { Icone } = modo

  return (
    <button
      type="button"
      onClick={onSelecionar}
      onPointerDown={onPointerDown}
      aria-current={ativo ? 'page' : undefined}
      className="text-muted-foreground focus-visible:ring-ring relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 overflow-hidden py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
    >
      {rippleElement}
      <span
        className={cn(
          'flex h-8 w-16 items-center justify-center rounded-full transition-colors duration-200',
          ativo && 'bg-secondary',
        )}
      >
        <Icone className={cn('size-5', ativo ? 'text-secondary-foreground' : 'text-muted-foreground')} />
      </span>
      <span className={cn('text-xs font-medium transition-colors duration-200', ativo && 'text-foreground')}>
        {modo.etiqueta}
      </span>
    </button>
  )
}
