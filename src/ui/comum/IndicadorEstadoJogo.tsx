import { useEffect, useState } from 'react'
import { calcularContagemJogo, calcularEstadoJogo, formatarContagemJogo, formatarEstadoJogo } from '@/domain/contagem'

interface IndicadorEstadoJogoProps {
  dataHoraJogo: string
  apresentacaoAtivaDesde: string | undefined
  iniciadoEm: string | undefined
  terminadoEm: string | undefined
  fechadoEm: string | undefined
}

export function IndicadorEstadoJogo({
  dataHoraJogo,
  apresentacaoAtivaDesde,
  iniciadoEm,
  terminadoEm,
  fechadoEm,
}: IndicadorEstadoJogoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 15_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estado = calcularEstadoJogo(dataHoraJogo, agora, apresentacaoAtivaDesde, iniciadoEm, terminadoEm, fechadoEm)
  const contagem = calcularContagemJogo(dataHoraJogo, iniciadoEm, terminadoEm, agora)
  // Só faz sentido mostrar a contagem antes de o jogo começar — "atrasado" já não tem nada a contar.
  const mostrarContagem = (estado === 'preparar' || estado === 'pre-jogo') && contagem.estado === 'por-iniciar'

  return (
    <span className="text-right text-sm font-medium tabular-nums">
      {formatarEstadoJogo(estado)}
      {mostrarContagem && (
        <span className="text-primary-foreground/80 block text-xs font-normal">{formatarContagemJogo(contagem)}</span>
      )}
    </span>
  )
}
