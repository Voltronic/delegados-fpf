import { useState } from 'react'
import { definirEstadoVerificacao, definirNotaVerificacao } from '@/adapters/storage/verificacoes'
import type { EstadoVerificacao } from '@/domain/jogo'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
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
 * (só surge como pendente quando ainda não há nenhum), por isso começa sempre em branco. Fotos de
 * anomalia continuam só na secção "Verificações" do Pré-jogo (permanente, nunca desaparece) —
 * aqui só o essencial para desbloquear depressa: estado e nota.
 */
export function VerificacaoPendente({ jogoId, itemId, etiqueta }: VerificacaoPendenteProps) {
  const [estado, setEstado] = useState<EstadoVerificacao | undefined>(undefined)
  const [nota, setNota] = useState('')

  const sujo = estado !== undefined

  async function guardar() {
    if (!estado) return
    await definirEstadoVerificacao(jogoId, itemId, estado)
    if (estado === 'anomalia' && nota.trim()) {
      await definirNotaVerificacao(jogoId, itemId, nota)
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
        <Textarea placeholder="Descreve a anomalia…" value={nota} onChange={(e) => setNota(e.target.value)} className="text-sm" />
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
