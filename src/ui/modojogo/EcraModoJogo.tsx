import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { iniciarJogo, terminarJogo, definirPeriodoAtualJogo } from '@/adapters/storage/jogos'
import { segmentosJogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { formatarMinuto, minutoDerivado } from '@/domain/relogio'
import {
  atualizarServicoPrimeiroPlano,
  garantirPermissaoNotificacoes,
  iniciarServicoPrimeiroPlano,
  pararServicoPrimeiroPlano,
  servicoPrimeiroPlanoDisponivel,
} from '@/adapters/nativo/servicoPrimeiroPlano'
import { RegistoEventos } from './RegistoEventos'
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
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const [agora, setAgora] = useState(() => Date.now())

  const emJogo = !!(jogo?.iniciadoEm && !jogo.terminadoEm)
  const cronometroAutomatico = desporto?.cronometro === 'app'

  // Relógio derivado, nunca acumulado (regra 3) — recalculado a cada tick a partir dos
  // timestamps guardados em `periodosIniciadosEm`, nunca um contador próprio.
  useEffect(() => {
    if (!emJogo || !cronometroAutomatico) return
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [emJogo, cronometroAutomatico])

  const segmentos = desporto && competicao ? segmentosJogo(desporto, competicao) : []
  const minuto = cronometroAutomatico ? minutoDerivado(jogo?.periodoAtualId, jogo?.periodosIniciadosEm, segmentos, agora) : null

  // Foreground service ligado ao jogo real: arranca sempre que este ecrã é montado com o jogo já
  // em curso (cobre tanto o clique em "Iniciar" como reabrir um jogo já iniciado depois de a app
  // ter sido morta) e para só ao terminar — nunca ao desmontar, para sobreviver a ir para segundo
  // plano (todo o propósito do serviço).
  useEffect(() => {
    if (!emJogo || !cronometroAutomatico || !servicoPrimeiroPlanoDisponivel()) return
    let cancelado = false
    ;(async () => {
      const permitido = await garantirPermissaoNotificacoes()
      if (!permitido || cancelado) return
      await iniciarServicoPrimeiroPlano(formatarMinuto(minuto ?? 0))
    })()
    return () => {
      cancelado = true
    }
    // `minuto` fica de fora de propósito: só isto arranca o serviço (uma vez), a atualização a
    // cada segundo é o efeito seguinte — repetir este aqui reiniciava o serviço a cada tick.
  }, [emJogo, cronometroAutomatico])

  useEffect(() => {
    if (!emJogo || !cronometroAutomatico || minuto === null || !servicoPrimeiroPlanoDisponivel()) return
    atualizarServicoPrimeiroPlano(formatarMinuto(minuto)).catch(() => {})
  }, [minuto, emJogo, cronometroAutomatico])

  if (!jogo || !competicao || !desporto) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  async function terminar() {
    if (servicoPrimeiroPlanoDisponivel()) await pararServicoPrimeiroPlano().catch(() => {})
    await terminarJogo(jogoId)
  }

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

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Em jogo</CardTitle>
          <CardDescription>Iniciado às {formatarDataHora(jogo.iniciadoEm)}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {cronometroAutomatico && minuto !== null && (
            <p className="text-center text-6xl font-bold tabular-nums">{formatarMinuto(minuto)}</p>
          )}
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
          <Button size="lg" variant="destructive" className="gap-2 self-start" onClick={terminar}>
            <Square className="size-5" />
            Terminar jogo
          </Button>
        </CardContent>
      </Card>

      {desporto.registaEventos && (
        <RegistoEventos
          jogoId={jogoId}
          tiposEvento={desporto.tiposEvento}
          tempoAtual={cronometroAutomatico && minuto !== null ? formatarMinuto(minuto) : ''}
          periodoAtualId={jogo.periodoAtualId}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      )}
    </div>
  )
}
