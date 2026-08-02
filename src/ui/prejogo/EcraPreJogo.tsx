import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { ChecklistVerificacoes } from './ChecklistVerificacoes'
import { PontosValidar } from './PontosValidar'
import { AnexosJogo } from './AnexosJogo'
import { RegistosBoj } from '@/ui/boj/RegistosBoj'

interface EcraPreJogoProps {
  jogoId: string
}

export function EcraPreJogo({ jogoId }: EcraPreJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])

  if (!jogo || !competicao) return null

  return (
    <div className="flex flex-col gap-4">
      <PontosValidar jogoId={jogoId} />
      <ChecklistVerificacoes jogoId={jogoId} desportoId={competicao.desportoId} />
      <RegistosBoj jogoId={jogoId} fase={jogo.fase} />
      <AnexosJogo jogoId={jogoId} />
    </div>
  )
}
