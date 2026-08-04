import { CondicoesReuniao } from './CondicoesReuniao'
import { PontosValidar } from './PontosValidar'
import { AnexosJogo } from './AnexosJogo'

interface EcraPrepararProps {
  jogoId: string
}

export function EcraPreparar({ jogoId }: EcraPrepararProps) {
  return (
    <div className="flex flex-col gap-4">
      <CondicoesReuniao jogoId={jogoId} />
      <PontosValidar jogoId={jogoId} />
      <AnexosJogo jogoId={jogoId} />
    </div>
  )
}
