import { CondicoesReuniao } from './CondicoesReuniao'
import { PontosValidar } from './PontosValidar'
import { AnexosJogo } from './AnexosJogo'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { ListChecks, Paperclip, TriangleAlert } from 'lucide-react'

interface EcraPrepararProps {
  jogoId: string
}

export function EcraPreparar({ jogoId }: EcraPrepararProps) {
  return (
    <div className="flex flex-col gap-4">
      <DicaEcra
        ecraId="preparar"
        titulo="Preparar"
        itens={[
          { Icone: ListChecks, titulo: 'Condições do Jogo', descricao: 'Responde às perguntas de contexto (há MVP? há antidopagem?) — determinam o que aparece depois na Reunião e no Pós-jogo.' },
          {
            Icone: TriangleAlert,
            titulo: 'Pontos a validar',
            descricao: 'Alertas da FPF e anomalias dos últimos jogos desta equipa — junta os que se aplicam e acompanha-os até estarem resolvidos.',
          },
          { Icone: Paperclip, titulo: 'Documentos do jogo', descricao: 'Anexa fotos ou PDFs (maquetes, plantas, cartazes) consultáveis em qualquer ecrã do jogo.' },
        ]}
      />
      <CondicoesReuniao jogoId={jogoId} />
      <PontosValidar jogoId={jogoId} />
      <AnexosJogo jogoId={jogoId} />
    </div>
  )
}
