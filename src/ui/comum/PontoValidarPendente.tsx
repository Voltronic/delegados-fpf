import { useEffect, useState } from 'react'
import { definirDesfechoPontoValidar } from '@/adapters/storage/pontosValidar'
import { ROTULOS_DESFECHO_PONTO_VALIDAR, type DesfechoPontoValidar, type PontoValidar } from '@/domain/jogo'
import { Button } from '@/components/ui/button'
import { Save } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PontoValidarPendenteProps {
  ponto: PontoValidar
}

const DESFECHOS: { valor: DesfechoPontoValidar; etiqueta: string }[] = (
  Object.keys(ROTULOS_DESFECHO_PONTO_VALIDAR) as DesfechoPontoValidar[]
).map((valor) => ({ valor, etiqueta: ROTULOS_DESFECHO_PONTO_VALIDAR[valor] }))

/** Como `CampoPendente` — rascunho local até "Guardar", para não desaparecer da lista ao primeiro toque. */
export function PontoValidarPendente({ ponto }: PontoValidarPendenteProps) {
  const [desfecho, setDesfecho] = useState<DesfechoPontoValidar | undefined>(ponto.desfecho)

  useEffect(() => setDesfecho(ponto.desfecho), [ponto.desfecho])

  const sujo = desfecho !== ponto.desfecho

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">{ponto.descricao}</span>
      <div className="flex flex-wrap gap-2">
        {DESFECHOS.map((d) => (
          <Button
            key={d.valor}
            type="button"
            size="sm"
            variant={desfecho === d.valor ? 'default' : 'outline'}
            className={cn(desfecho === d.valor && d.valor === 'agravou-se' && 'bg-destructive text-destructive-foreground')}
            onClick={() => setDesfecho(d.valor)}
          >
            {d.etiqueta}
          </Button>
        ))}
      </div>
      {sujo && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="gap-1 self-start"
          onClick={() => desfecho && definirDesfechoPontoValidar(ponto.id, desfecho)}
        >
          <Save className="size-4" />
          Guardar
        </Button>
      )}
    </div>
  )
}
