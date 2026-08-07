import { useEffect, useState } from 'react'
import { calcularAvisoReuniao } from '@/domain/contagem'
import type { Fase } from '@/domain/jogo'
import { Badge } from '@/components/ui/badge'

interface BadgeAvisoReuniaoProps {
  dataHoraJogo: string
  fase: Fase
}

/** Versão compacta de `AvisoReuniao.tsx` para a lista de jogos — visível sem ter de abrir o jogo. */
export function BadgeAvisoReuniao({ dataHoraJogo, fase }: BadgeAvisoReuniaoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estado = calcularAvisoReuniao(dataHoraJogo, fase, agora)
  if (estado === 'nenhum') return null

  return estado === 'atrasada' ? (
    <Badge variant="destructive">Reunião</Badge>
  ) : (
    <Badge className="bg-accent text-accent-foreground">Reunião</Badge>
  )
}
