import { CondicoesReuniao } from './CondicoesReuniao'
import { PontosValidar } from './PontosValidar'
import { ContextoNuvem } from './ContextoNuvem'
import { AnexosJogo } from './AnexosJogo'
import { LinhaPublicidadeJogo } from './LinhaPublicidadeJogo'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { Image, ListChecks, Paperclip, TriangleAlert } from 'lucide-react'

interface EcraPrepararProps {
  jogoId: string
}

export function EcraPreparar({ jogoId }: EcraPrepararProps) {
  return (
    <div className="flex flex-col gap-4">
      <DicaEcra
        ecraId="preparar"
        titulo="Contexto"
        itens={[
          { Icone: ListChecks, titulo: 'Condições do Jogo', descricao: 'Responde às perguntas de contexto (há MVP? há antidopagem?) — determinam o que aparece depois na Reunião e no Pós-jogo.' },
          {
            Icone: TriangleAlert,
            titulo: 'Validações',
            descricao: 'Alertas da FPF e anomalias dos últimos jogos desta equipa — junta os que se aplicam e acompanha-os até estarem resolvidos.',
          },
          {
            Icone: TriangleAlert,
            titulo: 'Contexto da nuvem',
            descricao: 'Notas soltas lidas na cloud da FPF, com foto ou ficheiro se precisares — só ficam aqui, nunca entram em nenhum relatório.',
          },
          { Icone: Paperclip, titulo: 'Documentos do jogo', descricao: 'Anexa fotos ou PDFs (maquetes, plantas, cartazes) consultáveis em qualquer ecrã do jogo.' },
          {
            Icone: Image,
            titulo: 'Linha de Publicidade',
            descricao: 'O ficheiro fica associado à equipa visitada nesta competição — sugerido automaticamente nos próximos jogos da mesma equipa, até aceitares, trocares ou removeres.',
          },
        ]}
      />
      <CondicoesReuniao jogoId={jogoId} />
      <PontosValidar jogoId={jogoId} />
      <ContextoNuvem jogoId={jogoId} />
      <AnexosJogo jogoId={jogoId} />
      <LinhaPublicidadeJogo jogoId={jogoId} />
    </div>
  )
}
