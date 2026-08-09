import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { fecharJogo, reabrirPosJogo } from '@/adapters/storage/jogos'
import { formatarDataHora } from '@/domain/formatacao'
import { segmentosJogo } from '@/domain/jogo'
import { ControloDisciplina } from './ControloDisciplina'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Play, Square } from 'lucide-react'

interface EcraPosJogoProps {
  jogoId: string
}

export function EcraPosJogo({ jogoId }: EcraPosJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())

  if (!jogo) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const fechado = !!jogo.fechadoEm

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader>
          <CardTitle>{fechado ? 'Terminado' : 'Pós-jogo'}</CardTitle>
          <CardDescription>
            {fechado && jogo.fechadoEm
              ? `Fechado às ${formatarDataHora(jogo.fechadoEm)}.`
              : 'Este ecrã ainda vai ganhar relatórios, BOJ e outros registos numa fase seguinte.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {fechado ? (
            <Button type="button" variant="outline" className="gap-1" onClick={() => reabrirPosJogo(jogoId)}>
              <Play className="size-4" />
              Voltar a Pós-jogo
            </Button>
          ) : (
            <Button type="button" variant="destructive" className="gap-1" onClick={() => fecharJogo(jogoId)}>
              <Square className="size-4" />
              Fechar jogo
            </Button>
          )}
        </CardContent>
      </Card>

      {desporto?.registaEventos && competicao && (
        <ControloDisciplina
          jogoId={jogoId}
          tiposEvento={desporto.tiposEvento}
          segmentos={segmentosJogo(desporto, competicao)}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      )}
    </div>
  )
}
