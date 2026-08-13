import { useEffect, useState } from 'react'
import { calcularEstadoJogo, formatarEstadoJogo } from '@/domain/contagem'
import { Badge } from '@/components/ui/badge'

interface BadgeEstadoJogoProps {
  dataHoraJogo: string
  apresentacaoAtivaDesde: string | undefined
  iniciadoEm: string | undefined
  terminadoEm: string | undefined
  fechadoEm: string | undefined
}

/** Estado real do jogo (`calcularEstadoJogo`), não a fase de navegação — tem o seu próprio tique porque a lista não se torna a atualizar sozinha só com o passar do tempo (ex.: a passagem de Contexto a Pré-jogo à meia-noite). */
export function BadgeEstadoJogo({ dataHoraJogo, apresentacaoAtivaDesde, iniciadoEm, terminadoEm, fechadoEm }: BadgeEstadoJogoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estado = calcularEstadoJogo(dataHoraJogo, agora, apresentacaoAtivaDesde, iniciadoEm, terminadoEm, fechadoEm)
  return <Badge variant="secondary">{formatarEstadoJogo(estado)}</Badge>
}
