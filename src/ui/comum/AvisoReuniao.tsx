import { useEffect, useState } from 'react'
import { calcularAvisoReuniao, calcularEstadoJogo, formatarAvisoReuniao } from '@/domain/contagem'
import { concluirReuniao, dispensarAvisoAproximaReuniao } from '@/adapters/storage/jogos'
import { AlertTriangle, X } from 'lucide-react'

interface AvisoReuniaoProps {
  jogoId: string
  dataHoraJogo: string
  apresentacaoAtivaDesde: string | undefined
  iniciadoEm: string | undefined
  terminadoEm: string | undefined
  fechadoEm: string | undefined
  reuniaoConcluidaEm: string | undefined
  avisoReuniaoDispensadoEm: string | undefined
}

/** Duplica o alerta da notificação do sistema (`adapters/nativo/notificacoesJogo.ts`) dentro da app — para quem já a tem aberta, não vale a pena esperar por uma notificação que nunca vai chegar a ver. */
export function AvisoReuniao({
  jogoId,
  dataHoraJogo,
  apresentacaoAtivaDesde,
  iniciadoEm,
  terminadoEm,
  fechadoEm,
  reuniaoConcluidaEm,
  avisoReuniaoDispensadoEm,
}: AvisoReuniaoProps) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])

  const estadoJogo = calcularEstadoJogo(dataHoraJogo, agora, apresentacaoAtivaDesde, iniciadoEm, terminadoEm, fechadoEm)
  const estado = calcularAvisoReuniao(dataHoraJogo, estadoJogo, agora, reuniaoConcluidaEm, avisoReuniaoDispensadoEm)
  const mensagem = formatarAvisoReuniao(estado)
  if (!mensagem) return null

  // "Já devia ter começado" (vermelho) fecha a reunião de vez — "está quase a começar" só se dispensa a si próprio, a reunião continua por concluir.
  function fechar() {
    if (estado === 'atrasada') concluirReuniao(jogoId)
    else dispensarAvisoAproximaReuniao(jogoId)
  }

  return (
    <div
      role="status"
      className={`flex items-center gap-2 rounded-lg p-3 text-sm font-medium ${
        estado === 'atrasada' ? 'bg-destructive text-destructive-foreground' : 'bg-accent text-accent-foreground'
      }`}
    >
      <AlertTriangle className="size-4 shrink-0" />
      <span className="flex-1">{mensagem}</span>
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar aviso"
        className="shrink-0 rounded-full p-1 hover:bg-black/10"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
