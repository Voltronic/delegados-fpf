import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  iniciarJogo,
  terminarJogo,
  retomarJogo,
  pausarRelogioJogo,
  retomarRelogioJogo,
  reiniciarRelogioJogo,
  definirPeriodoAtualJogo,
} from '@/adapters/storage/jogos'
import { segmentosJogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { formatarMinuto, formatarRelogioJogo, segundosDerivados } from '@/domain/relogio'
import {
  atualizarServicoPrimeiroPlano,
  garantirPermissaoNotificacoes,
  iniciarServicoPrimeiroPlano,
  servicoPrimeiroPlanoDisponivel,
} from '@/adapters/nativo/servicoPrimeiroPlano'
import { RegistoEventos } from './RegistoEventos'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Pause, Play, RotateCcw, Square } from 'lucide-react'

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

  // Terminado implica sempre pausado (`terminarJogo` também define `relogioParadoEm`) — não
  // precisa de condição própria aqui.
  const emJogo = !!(jogo?.iniciadoEm && !jogo.relogioParadoEm)
  // Diferente de `emJogo` de propósito: uma vez iniciado, o serviço fica sempre ativo, mesmo
  // terminado ou pausado — nunca voltar a parar/arrancar (ver useEffect abaixo).
  const servicoAtivo = !!jogo?.iniciadoEm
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
  // Pausado (inclui terminado, que pausa sempre): o relógio fica parado exatamente nesse momento
  // (não no último tick, que podia ficar até 1s desatualizado) — nunca a recalcular a partir de
  // `agora` enquanto parado.
  const agoraEfetivo = jogo?.relogioParadoEm ? new Date(jogo.relogioParadoEm).getTime() : agora
  const segundos = cronometroAutomatico
    ? segundosDerivados(jogo?.periodoAtualId, jogo?.periodosIniciadosEm, segmentos, agoraEfetivo, jogo?.pausasAcumuladasMs)
    : null
  const minuto = segundos === null ? null : Math.floor(segundos / 60)

  // Foreground service ligado ao jogo real: arranca sempre que este ecrã é montado com o jogo já
  // iniciado (cobre tanto o clique em "Iniciar" como reabrir o jogo depois de a app ter sido
  // morta) e NUNCA mais é parado/reiniciado a partir daqui — nem ao desmontar (sobreviver a ir
  // para segundo plano é todo o propósito do serviço), nem ao Terminar/Retomar. O plugin nativo
  // (`startForegroundService`) já para qualquer instância anterior antes de arrancar uma nova —
  // fazer isso uma segunda vez na mesma sessão (ex.: Terminar → Retomar, que antes parava e
  // voltava a arrancar o serviço) sofria de `ForegroundServiceDidNotStartInTimeException` do
  // Android 12+ e rebentava a app; agora só corre uma vez por jogo aberto.
  useEffect(() => {
    if (!servicoAtivo || !cronometroAutomatico || !servicoPrimeiroPlanoDisponivel()) return
    let cancelado = false
    ;(async () => {
      try {
        const permitido = await garantirPermissaoNotificacoes()
        if (!permitido || cancelado) return
        await iniciarServicoPrimeiroPlano(formatarMinuto(minuto ?? 0))
      } catch (e) {
        console.error('Falha ao iniciar o serviço de primeiro plano', e)
      }
    })()
    return () => {
      cancelado = true
    }
    // `minuto` fica de fora de propósito: só isto arranca o serviço (uma vez), a atualização a
    // cada segundo é o efeito seguinte — repetir este aqui reiniciava o serviço a cada tick.
  }, [servicoAtivo, cronometroAutomatico])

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
  // Só relevante para desportos com relógio automático — `terminarJogo` marca sempre
  // `relogioParadoEm`, mas um desporto de relógio manual (marcador do recinto) não tem noção de
  // "pausa" nenhuma para mostrar (nunca chega a ter um botão "Parar relógio" para a acionar).
  const pausado = cronometroAutomatico && !terminado && !!jogo.relogioParadoEm
  const tempoAtual = cronometroAutomatico && segundos !== null ? formatarRelogioJogo(segundos, segmentos, jogo.periodoAtualId) : ''

  return (
    <div className="flex flex-col gap-3">
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">{terminado ? 'Terminado' : pausado ? 'Pausado' : 'Em jogo'}</CardTitle>
          <CardDescription>
            Iniciado às {formatarDataHora(jogo.iniciadoEm)}
            {terminado && jogo.terminadoEm && <> · terminado às {formatarDataHora(jogo.terminadoEm)}</>}
          </CardDescription>
          {cronometroAutomatico && tempoAtual && (
            <CardAction>
              <span className="text-2xl font-bold tabular-nums">{tempoAtual}</span>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {terminado ? (
            <Button type="button" size="sm" variant="outline" className="gap-1 self-start" onClick={() => retomarJogo(jogoId)}>
              <Play className="size-4" />
              Reabrir jogo
            </Button>
          ) : pausado ? (
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => retomarRelogioJogo(jogoId)}>
                <Play className="size-4" />
                Continuar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="ml-auto gap-1"
                onClick={() => terminarJogo(jogoId)}
              >
                <Square className="size-4" />
                Terminar jogo
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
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
                    <>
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
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        onClick={() => pausarRelogioJogo(jogoId)}
                      >
                        <Pause className="size-4" />
                        Parar relógio
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {/* Separado por linha própria de propósito: distinto de "Parar relógio", que é reversível
                  e trivial — este é o fim definitivo do jogo, nunca deve ser confundido com uma pausa. */}
              <div className="flex border-t pt-2">
                <Button type="button" size="sm" variant="destructive" className="gap-1" onClick={() => terminarJogo(jogoId)}>
                  <Square className="size-4" />
                  Terminar jogo
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {desporto.registaEventos && (
        <RegistoEventos
          jogoId={jogoId}
          tiposEvento={desporto.tiposEvento}
          tempoAtual={tempoAtual}
          periodoAtualId={jogo.periodoAtualId}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      )}
    </div>
  )
}
