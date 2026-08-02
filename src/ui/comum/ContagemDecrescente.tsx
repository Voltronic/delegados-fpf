import { useEffect, useState } from 'react'
import { calcularContagemDecrescente, formatarContagem } from '@/domain/contagem'

interface ContagemDecrescenteProps {
  dataHoraJogo: string
}

export function ContagemDecrescente({ dataHoraJogo }: ContagemDecrescenteProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 15_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const contagem = calcularContagemDecrescente(dataHoraJogo, agora)

  return (
    <span className="text-sm font-medium tabular-nums">
      {formatarContagem(contagem)}
    </span>
  )
}
