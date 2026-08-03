import { useEffect, useState } from 'react'
import { calcularContagemJogo, formatarContagemJogo } from '@/domain/contagem'

interface IndicadorEstadoJogoProps {
  dataHoraJogo: string
  iniciadoEm: string | undefined
  terminadoEm: string | undefined
}

export function IndicadorEstadoJogo({ dataHoraJogo, iniciadoEm, terminadoEm }: IndicadorEstadoJogoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 15_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const contagem = calcularContagemJogo(dataHoraJogo, iniciadoEm, terminadoEm, agora)

  return (
    <span className="text-sm font-medium tabular-nums">
      {formatarContagemJogo(contagem)}
    </span>
  )
}
