import { useEffect, useState } from 'react'
import { calcularAvisoReuniao, formatarAvisoReuniao } from '@/domain/contagem'
import type { Fase } from '@/domain/jogo'
import { AlertTriangle } from 'lucide-react'

interface AvisoReuniaoProps {
  dataHoraJogo: string
  fase: Fase
}

/** Duplica o alerta da notificação do sistema (`adapters/nativo/notificacoesJogo.ts`) dentro da app — para quem já a tem aberta, não vale a pena esperar por uma notificação que nunca vai chegar a ver. */
export function AvisoReuniao({ dataHoraJogo, fase }: AvisoReuniaoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estado = calcularAvisoReuniao(dataHoraJogo, fase, agora)
  const mensagem = formatarAvisoReuniao(estado)
  if (!mensagem) return null

  return (
    <div
      role="status"
      className={`flex items-center gap-2 rounded-lg p-3 text-sm font-medium ${
        estado === 'atrasada' ? 'bg-destructive text-destructive-foreground' : 'bg-accent text-accent-foreground'
      }`}
    >
      <AlertTriangle className="size-4 shrink-0" />
      {mensagem}
    </div>
  )
}
