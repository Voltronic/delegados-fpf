import { useEffect, useState } from 'react'
import { calcularAvisoReuniao, calcularEstadoJogo } from '@/domain/contagem'
import { concluirReuniao, dispensarAvisoAproximaReuniao } from '@/adapters/storage/jogos'
import { Badge } from '@/components/ui/badge'
import { X } from 'lucide-react'

interface BadgeAvisoReuniaoProps {
  jogoId: string
  dataHoraJogo: string
  apresentacaoAtivaDesde: string | undefined
  iniciadoEm: string | undefined
  terminadoEm: string | undefined
  fechadoEm: string | undefined
  reuniaoConcluidaEm: string | undefined
  avisoReuniaoDispensadoEm: string | undefined
}

/** Versão compacta de `AvisoReuniao.tsx` para a lista de jogos — visível sem ter de abrir o jogo. */
export function BadgeAvisoReuniao({
  jogoId,
  dataHoraJogo,
  apresentacaoAtivaDesde,
  iniciadoEm,
  terminadoEm,
  fechadoEm,
  reuniaoConcluidaEm,
  avisoReuniaoDispensadoEm,
}: BadgeAvisoReuniaoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estadoJogo = calcularEstadoJogo(dataHoraJogo, agora, apresentacaoAtivaDesde, iniciadoEm, terminadoEm, fechadoEm)
  const estado = calcularAvisoReuniao(dataHoraJogo, estadoJogo, agora, reuniaoConcluidaEm, avisoReuniaoDispensadoEm)
  if (estado === 'nenhum') return null

  function fechar() {
    if (estado === 'atrasada') concluirReuniao(jogoId)
    else dispensarAvisoAproximaReuniao(jogoId)
  }

  return (
    <Badge
      variant={estado === 'atrasada' ? 'destructive' : undefined}
      className={estado === 'atrasada' ? 'gap-0.5 pr-1' : 'gap-0.5 bg-accent pr-1 text-accent-foreground'}
    >
      Reunião
      {/* O cartão inteiro tem onClick para abrir o jogo — sem stopPropagation isto abria o jogo em vez de fechar o aviso. */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          fechar()
        }}
        aria-label="Fechar aviso"
        className="rounded-full p-0.5 hover:bg-black/10"
      >
        <X className="size-2.5" />
      </button>
    </Badge>
  )
}
