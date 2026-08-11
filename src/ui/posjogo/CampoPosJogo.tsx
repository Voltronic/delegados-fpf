import type { Campo, ValorCampo } from '@/domain/campo'
import { CampoComNome } from '@/ui/comum/CampoComNome'
import { Card, CardContent } from '@/components/ui/card'

interface CampoPosJogoProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

/**
 * Bloco de edição direta de UM campo em Pós-jogo — reaproveita `CampoComNome` (o mesmo já usado
 * na Reunião), sempre visível e editável aqui, ao contrário do painel de Pendentes onde um campo
 * já respondido desaparece por completo (lacuna do ponto 156: sem isto, não havia mais nenhum
 * sítio na app para o voltar a ver ou corrigir depois). Sem `CardHeader`/`CardTitle` próprios — a
 * `<Label>` que o `CampoComNome` já mostra serve de título, evitar duplicar a etiqueta.
 */
export function CampoPosJogo({ campo, jogoId, valoresCampos, nomeEquipaVisitada, nomeEquipaVisitante }: CampoPosJogoProps) {
  return (
    <Card>
      <CardContent>
        <CampoComNome
          campo={campo}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      </CardContent>
    </Card>
  )
}
