import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirFaladoItemDebriefing } from '@/adapters/storage/debriefing'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Check, X } from 'lucide-react'

export interface ItemAgendaDebriefing {
  id: string
  grupo: string
  texto: string
}

interface ModoReuniaoDebriefingProps {
  jogoId: string
  itens: ItemAgendaDebriefing[]
  onFechar: () => void
}

/**
 * Ecrã de leitura em ecrã inteiro, para o delegado percorrer durante o Debriefing final com as
 * forças de segurança/clubes — cada item marca-se como falado ao tocar, nunca desaparece (o
 * delegado pode voltar atrás e desmarcar), só muda de aspeto. Sem swipe/atalhos de teclado (ao
 * contrário de `ModoApresentacao.tsx`): aqui não há uma ordem obrigatória de bullets a seguir, o
 * delegado conduz a reunião livremente pela lista.
 */
export function ModoReuniaoDebriefing({ jogoId, itens, onFechar }: ModoReuniaoDebriefingProps) {
  const estadoItens = useLiveQuery(() => db.estadoItensDebriefing.where('jogoId').equals(jogoId).toArray(), [jogoId])
  if (!estadoItens) return null

  const falados = new Set(estadoItens.filter((e) => e.falado).map((e) => e.itemId))
  const totalFalados = itens.filter((i) => falados.has(i.id)).length

  const grupos = [...new Set(itens.map((i) => i.grupo))]

  return (
    <div className="bg-background fixed inset-0 z-50 flex flex-col">
      <div className="flex items-center justify-between gap-2 p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Sair do modo reunião">
          <X className="size-6" />
        </Button>
        <span className="font-medium">Modo reunião</span>
        <span className="text-muted-foreground text-sm">
          {totalFalados} de {itens.length}
        </span>
      </div>

      <div className="min-h-0 flex-1 flex flex-col gap-4 overflow-y-auto p-3">
        {itens.length === 0 && <p className="text-muted-foreground text-sm">Sem nada para falar.</p>}
        {grupos.map((grupo) => (
          <div key={grupo} className="flex flex-col gap-2">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{grupo}</p>
            {itens
              .filter((i) => i.grupo === grupo)
              .map((item) => {
                const falado = falados.has(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => definirFaladoItemDebriefing(jogoId, item.id, !falado)}
                    className={cn(
                      'flex items-start gap-3 rounded-md border p-3 text-left text-base transition-colors',
                      falado ? 'bg-muted text-muted-foreground' : 'bg-card',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                        falado ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground',
                      )}
                    >
                      {falado && <Check className="size-3.5" />}
                    </span>
                    <span className={cn(falado && 'line-through')}>{item.texto}</span>
                  </button>
                )
              })}
          </div>
        ))}
      </div>
    </div>
  )
}
