import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { ChecklistVerificacoes } from './ChecklistVerificacoes'
import { RegistosBoj } from '@/ui/boj/RegistosBoj'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { ClipboardCheck, NotebookPen } from 'lucide-react'

interface EcraPreJogoProps {
  jogoId: string
}

export function EcraPreJogo({ jogoId }: EcraPreJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])

  if (!jogo || !competicao) return null

  return (
    <div className="flex flex-col gap-4">
      <DicaEcra
        ecraId="pre-jogo"
        titulo="Pré-jogo"
        itens={[
          { Icone: ClipboardCheck, titulo: 'Verificações', descricao: 'Checklist do recinto — cada item fica OK, Anomalia (com descrição e fotos) ou Não aplicável.' },
          { Icone: NotebookPen, titulo: 'Registos do BOJ', descricao: 'Notas livres para o Boletim, além da checklist — para o que não encaixa nas verificações.' },
        ]}
      />
      <ChecklistVerificacoes jogoId={jogoId} desportoId={competicao.desportoId} competicaoId={competicao.id} />
      <RegistosBoj jogoId={jogoId} fase={jogo.fase} />
    </div>
  )
}
