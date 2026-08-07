import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { iniciarJogo, terminarJogo, retomarJogo, reiniciarRelogioJogo, definirPeriodoAtualJogo } from '@/adapters/storage/jogos'
import { segmentosJogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { formatarMinuto, formatarTempo, segundosDerivados } from '@/domain/relogio'
import {
  atualizarServicoPrimeiroPlano,
  garantirPermissaoNotificacoes,
  iniciarServicoPrimeiroPlano,
  pararServicoPrimeiroPlano,
  servicoPrimeiroPlanoDisponivel,
} from '@/adapters/nativo/servicoPrimeiroPlano'
import { RegistoEventos } from './RegistoEventos'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Play, RotateCcw, Square } from 'lucide-react'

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

  // Respeita sempre a configuração da competição (prolongamento/grandes penalidades só entram
  // se `competicao.permiteProlongamento`/`permitePenaltis` — `segmentosJogo`, nunca hardcoded).
  const segmentos = desporto && competicao ? segmentosJogo(desporto, competicao) : []
  // Terminado: o relógio fica parado exatamente no momento de "Terminar" (não no último tick,
  // que podia ficar até 1s desatualizado) — nunca a recalcular a partir de `agora` enquanto parado.
  const agoraEfetivo = jogo?.terminadoEm ? new Date(jogo.terminadoEm).getTime() : agora
  const segundos = cronometroAutomatico ? segundosDerivados(jogo?.periodoAtualId, jogo?.periodosIniciadosEm, segmentos, agoraEfetivo) : null
  const minuto = segundos === null ? null : Math.floor(segundos / 60)

  // Foreground service ligado ao jogo real: arranca sempre que este ecrã é montado com o jogo já
  // em curso (cobre tanto o clique em "Iniciar" como reabrir um jogo já iniciado depois de a app
  // ter sido morta) e para só ao terminar — nunca ao desmontar, para sobreviver a ir para segundo
  // plano (todo o propósito do serviço).
  useEffect(() => {
    if (!emJogo || !cronometroAutomatico || !servicoPrimeiroPlanoDisponivel()) return
    let cancelado = false
    ;(async () => {
      try {
        const permitido = await garantirPermissaoNotificacoes()
        if (!permitido || cancelado) return
        await iniciarServicoPrimeiroPlano(formatarMinuto(minuto ?? 0))
      } catch (e) {
        // Nunca deixar uma falha do plugin nativo (ex.: arrancar o serviço uma segunda vez, ao
        // "Retomar" depois de "Terminar") propagar por apanhar — o relógio no ecrã continua a
        // funcionar sem a notificação, em vez de rebentar a app inteira.
        console.error('Falha ao (re)iniciar o serviço de primeiro plano', e)
      }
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

  const terminado = !!jogo.terminadoEm

  return (
    <div className="flex flex-col gap-3">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">{terminado ? 'Terminado' : 'Em jogo'}</CardTitle>
          <CardDescription>
            Iniciado às {formatarDataHora(jogo.iniciadoEm)}
            {terminado && jogo.terminadoEm && <> · terminado às {formatarDataHora(jogo.terminadoEm)}</>}
          </CardDescription>
          {cronometroAutomatico && segundos !== null && (
            <CardAction>
              <span className="text-2xl font-bold tabular-nums">{formatarTempo(segundos)}</span>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {segmentos.map((s) => (
            <Button
              key={s.id}
              type="button"
              size="sm"
              variant={jogo.periodoAtualId === s.id ? 'default' : 'outline'}
              onClick={() => definirPeriodoAtualJogo(jogoId, s.id)}
            >
              {s.etiqueta}
            </Button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            {cronometroAutomatico && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1"
                onClick={() => reiniciarRelogioJogo(jogoId)}
                aria-label="Reiniciar relógio"
                title="Reiniciar relógio"
              >
                <RotateCcw className="size-4" />
              </Button>
            )}
            {terminado ? (
              <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => retomarJogo(jogoId)}>
                <Play className="size-4" />
                Retomar
              </Button>
            ) : (
              <Button type="button" size="sm" variant="destructive" className="gap-1" onClick={terminar}>
                <Square className="size-4" />
                Terminar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {desporto.registaEventos && (
        <RegistoEventos
          jogoId={jogoId}
          tiposEvento={desporto.tiposEvento}
          tempoAtual={cronometroAutomatico && segundos !== null ? formatarTempo(segundos) : ''}
          periodoAtualId={jogo.periodoAtualId}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      )}
    </div>
  )
}
