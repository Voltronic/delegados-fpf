import { useState } from 'react'
import { definirEstadoVerificacao, definirNotaVerificacao, definirFotosVerificacao } from '@/adapters/storage/verificacoes'
import type { EstadoVerificacao } from '@/domain/jogo'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { GaleriaFotos } from './GaleriaFotos'
import { Save } from 'lucide-react'
import { cn } from '@/lib/utils'

interface VerificacaoPendenteProps {
  jogoId: string
  itemId: string
  etiqueta: string
}

const ESTADOS: { valor: EstadoVerificacao; etiqueta: string }[] = [
  { valor: 'ok', etiqueta: 'OK' },
  { valor: 'anomalia', etiqueta: 'Anomalia' },
  { valor: 'na', etiqueta: 'N/A' },
]

/**
 * Como `CampoPendente` — rascunho local até "Guardar". Nunca aparece com um registo já existente
 * (só surge como pendente quando ainda não há nenhum), por isso começa sempre em branco. `GaleriaFotos`
 * não precisa de um `verificacaoId` prévio — só guarda ids de `db.fotos` (já ligados a `jogoId`) em
 * estado local; a associação ao registo da verificação só acontece no "Guardar", por isso as fotos
 * podem ser tiradas antes de o registo sequer existir.
 */
export function VerificacaoPendente({ jogoId, itemId, etiqueta }: VerificacaoPendenteProps) {
  const [estado, setEstado] = useState<EstadoVerificacao | undefined>(undefined)
  const [nota, setNota] = useState('')
  const [fotos, setFotos] = useState<string[]>([])

  const sujo = estado !== undefined

  async function guardar() {
    if (!estado) return
    const verificacaoId = await definirEstadoVerificacao(jogoId, itemId, estado)
    if (estado === 'anomalia') {
      if (nota.trim()) await definirNotaVerificacao(jogoId, itemId, nota)
      if (fotos.length > 0) await definirFotosVerificacao(verificacaoId, fotos)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{etiqueta}</span>
      <div className="flex flex-wrap gap-2">
        {ESTADOS.map((e) => (
          <Button
            key={e.valor}
            type="button"
            size="sm"
            variant={estado === e.valor ? 'default' : 'outline'}
            className={cn(estado === e.valor && e.valor === 'anomalia' && 'bg-destructive text-destructive-foreground')}
            onClick={() => setEstado(e.valor)}
          >
            {e.etiqueta}
          </Button>
        ))}
      </div>
      {estado === 'anomalia' && (
        <div className="flex flex-col gap-2">
          <Textarea placeholder="Descreve a anomalia…" value={nota} onChange={(e) => setNota(e.target.value)} className="text-sm" />
          <GaleriaFotos jogoId={jogoId} fotoIds={fotos} onAlterar={setFotos} />
        </div>
      )}
      {sujo && (
        <Button type="button" size="sm" variant="secondary" className="gap-1 self-start" onClick={guardar}>
          <Save className="size-4" />
          Guardar
        </Button>
      )}
    </div>
  )
}
