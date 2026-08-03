import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { iniciarJogo, terminarJogo, definirPeriodoAtualJogo } from '@/adapters/storage/jogos'
import { segmentosJogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Play, Square } from 'lucide-react'

interface EcraModoJogoProps {
  jogoId: string
}

export function EcraModoJogo({ jogoId }: EcraModoJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])

  if (!jogo || !competicao || !desporto) return null

  if (!jogo.iniciadoEm) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Por iniciar</CardTitle>
          <CardDescription>Agendado para {formatarDataHora(jogo.dataHora)}.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button size="lg" className="gap-2" onClick={() => iniciarJogo(jogoId)}>
            <Play className="size-5" />
            Iniciar jogo
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (jogo.terminadoEm) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Jogo terminado</CardTitle>
          <CardDescription>
            Iniciado às {formatarDataHora(jogo.iniciadoEm)} · terminado às {formatarDataHora(jogo.terminadoEm)}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const segmentos = segmentosJogo(desporto, competicao)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Em jogo</CardTitle>
        <CardDescription>Iniciado às {formatarDataHora(jogo.iniciadoEm)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Período atual</span>
          <div className="flex flex-wrap gap-2">
            {segmentos.map((s) => (
              <Button
                key={s.id}
                type="button"
                variant={jogo.periodoAtualId === s.id ? 'default' : 'outline'}
                onClick={() => definirPeriodoAtualJogo(jogoId, s.id)}
              >
                {s.etiqueta}
              </Button>
            ))}
          </div>
        </div>
        <Button size="lg" variant="destructive" className="gap-2 self-start" onClick={() => terminarJogo(jogoId)}>
          <Square className="size-5" />
          Terminar jogo
        </Button>
      </CardContent>
    </Card>
  )
}
