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
  ajustarRelogioJogo,
} from '@/adapters/storage/jogos'
import { placarDosEventos, segmentosJogo } from '@/domain/jogo'
import { formatarDataHora } from '@/domain/formatacao'
import { formatarMinuto, formatarMinutoJogo, formatarRelogioJogo, segundosDerivados, tempoLimiteAtingido } from '@/domain/relogio'
import { iniciarServicoPrimeiroPlano, servicoPrimeiroPlanoDisponivel } from '@/adapters/nativo/servicoPrimeiroPlano'
import { RegistoEventos } from './RegistoEventos'
import { RegistoOcorrencias } from '@/ui/ocorrencias/RegistoOcorrencias'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Flag, MessageSquareWarning, Pause, Play, RotateCcw, Square, Timer } from 'lucide-react'

interface EcraModoJogoProps {
  jogoId: string
}

export function EcraModoJogo({ jogoId }: EcraModoJogoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const eventos = useLiveQuery(() => db.eventos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const [agora, setAgora] = useState(() => Date.now())
  // Trocar de período com o relógio a correr, ou parar antes do tempo limite da parte, não são
  // ações do dia a dia — pedem confirmação (regra 5 do CLAUDE.md, lista fechada de confirmações).
  const [periodoAConfirmar, setPeriodoAConfirmar] = useState<string | null>(null)
  const [aConfirmarParagemCedo, setAConfirmarParagemCedo] = useState(false)
  const [aAjustarRelogio, setAAjustarRelogio] = useState(false)
  const [minutoEditado, setMinutoEditado] = useState('')
  const [segundoEditado, setSegundoEditado] = useState('')

  // Terminado implica sempre pausado (`terminarJogo` também define `relogioParadoEm`) — não
  // precisa de condição própria aqui.
  const emJogo = !!(jogo?.iniciadoEm && !jogo.relogioParadoEm)
  // Diferente de `emJogo` de propósito: uma vez iniciado, o serviço fica sempre ativo, mesmo
  // terminado ou pausado — nunca voltar a parar/arrancar (ver useEffect abaixo).
  const servicoAtivo = !!jogo?.iniciadoEm
  const cronometroAutomatico = desporto?.cronometro === 'app'

  // Respeita sempre a configuração da competição (prolongamento/grandes penalidades só entram
  // se `competicao.permiteProlongamento`/`permitePenaltis` — `segmentosJogo`, nunca hardcoded).
  const segmentos = desporto && competicao ? segmentosJogo(desporto, competicao) : []
  const segmentoAtual = segmentos.find((s) => s.id === jogo?.periodoAtualId)
  // O relógio conta automaticamente sempre que o desporto o faz nativamente (`cronometro ===
  // 'app'`), e também em qualquer intervalo, mesmo em desportos de relógio manual (`cronometro
  // === 'marcador'`, futsal/futebol de praia) — pedido do utilizador: para estes dois desportos,
  // só o tempo de intervalo interessa contar (perceber se há atrasos das equipas a voltar para a
  // 2.ª parte); os restantes períodos continuam manuais, lidos do marcador do recinto, como
  // sempre foram.
  const relogioAtivo = cronometroAutomatico || segmentoAtual?.intervalo === true

  // Relógio derivado, nunca acumulado (regra 3) — recalculado a cada tick a partir dos
  // timestamps guardados em `periodosIniciadosEm`, nunca um contador próprio.
  useEffect(() => {
    if (!emJogo || !relogioAtivo) return
    // Enquanto pausado, este efeito nem chega a correr — `agora` fica parado no último tick de
    // antes da pausa. Sem este `setAgora` imediato, ao retomar o relógio mostrava esse valor
    // antigo (parecia não continuar do minuto:segundo certo) até ao primeiro tick do intervalo,
    // até 1s depois — corrigia sozinho, mas só passado esse tempo.
    setAgora(Date.now())
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [emJogo, relogioAtivo])

  // Pausado (inclui terminado, que pausa sempre): o relógio fica parado exatamente nesse momento
  // (não no último tick, que podia ficar até 1s desatualizado) — nunca a recalcular a partir de
  // `agora` enquanto parado.
  const agoraEfetivo = jogo?.relogioParadoEm ? new Date(jogo.relogioParadoEm).getTime() : agora
  const segundos = relogioAtivo
    ? segundosDerivados(jogo?.periodoAtualId, jogo?.periodosIniciadosEm, segmentos, agoraEfetivo, jogo?.pausasAcumuladasMs)
    : null
  // Minuto a registar (notificação, registo de eventos) — nunca "M:SS", sempre a convenção do
  // futebol (0:00 a 0:59 é o 1', não o 0'; ver `formatarMinutoJogo`).
  const minutoAtual = segundos === null ? '' : formatarMinutoJogo(segundos, segmentos, jogo?.periodoAtualId)

  // Foreground service ligado ao jogo real: arranca sempre que este ecrã é montado com o jogo já
  // iniciado (cobre tanto o clique em "Iniciar" como reabrir o jogo depois de a app ter sido
  // morta) e NUNCA mais é parado/reiniciado a partir daqui — nem ao desmontar (sobreviver a ir
  // para segundo plano é todo o propósito do serviço), nem ao Terminar/Retomar. Ambos os efeitos
  // chamam sempre a MESMA função (`iniciarServicoPrimeiroPlano`, que já trata a permissão e o
  // arranque como uma secção crítica só) — nunca `atualizarServicoPrimeiroPlano` direto: os dois
  // efeitos disparam no mesmo render quando o jogo fica "em curso" (`servicoAtivo` e `emJogo`
  // ficam `true` juntos), e chamar "atualizar" antes de "arrancar" ter terminado rebentava a app
  // nativamente (reportado ao vivo: "carrego em Iniciar jogo, a app rebenta" / "volto a abrir e
  // rebenta logo" — ver `adapters/nativo/servicoPrimeiroPlano.ts`).
  useEffect(() => {
    if (!servicoAtivo || !cronometroAutomatico || !servicoPrimeiroPlanoDisponivel()) return
    iniciarServicoPrimeiroPlano(minutoAtual || formatarMinuto(1)).catch((e) =>
      console.error('Falha ao iniciar o serviço de primeiro plano', e),
    )
    // `minutoAtual` fica de fora de propósito: este efeito só existe para o arranque inicial (uma
    // vez por jogo aberto); a atualização a cada segundo é o efeito seguinte — repetir este aqui
    // dispararia a mesma chamada a cada tick, redundante (inofensivo, mas desnecessário).
  }, [servicoAtivo, cronometroAutomatico])

  useEffect(() => {
    if (!emJogo || !cronometroAutomatico || !minutoAtual || !servicoPrimeiroPlanoDisponivel()) return
    iniciarServicoPrimeiroPlano(minutoAtual).catch(() => {})
  }, [minutoAtual, emJogo, cronometroAutomatico])

  if (!jogo || !competicao || !desporto) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const dica = (
    <DicaEcra
      ecraId="jogo"
      titulo="Jogo"
      itens={[
        { Icone: Timer, titulo: 'Relógio', descricao: 'Inicia, para/continua e muda de período — tudo com o minuto real do jogo, nunca um contador à parte.' },
        { Icone: Flag, titulo: 'Registo de Eventos', descricao: 'Golos, cartões e substituições, por equipa — um toque regista, os detalhes preenchem-se a seguir.' },
        { Icone: MessageSquareWarning, titulo: 'Registo de Ocorrências', descricao: 'Qualquer incidente, mesmo antes do apito inicial — tempo, equipa, descrição e fotos.' },
        { Icone: Square, titulo: 'Terminar jogo', descricao: 'Encerra o cronómetro em definitivo — ação diferente de "Parar relógio", que só pausa.' },
      ]}
    />
  )

  if (!jogo.iniciadoEm) {
    return (
      <div className="flex flex-col gap-3">
        {dica}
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
        {/* Uma ocorrência pode acontecer mesmo antes de o relógio arrancar (ex.: incidente à chegada
            da equipa) — o registo não pode ficar bloqueado à espera de "Iniciar jogo" (pedido do
            utilizador: sempre visível, não só depois de iniciado). */}
        <RegistoOcorrencias
          jogoId={jogoId}
          tempoAtual=""
          periodoAtualId={jogo.periodoAtualId}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      </div>
    )
  }

  const terminado = !!jogo.terminadoEm
  // Só relevante para desportos com relógio automático — `terminarJogo` marca sempre
  // `relogioParadoEm`, mas um desporto de relógio manual (marcador do recinto) não tem noção de
  // "pausa" nenhuma para mostrar (nunca chega a ter um botão "Parar relógio" para a acionar).
  const pausado = cronometroAutomatico && !terminado && !!jogo.relogioParadoEm
  const tempoAtual = relogioAtivo && segundos !== null ? formatarRelogioJogo(segundos, segmentos, jogo.periodoAtualId) : ''

  function tentarMudarPeriodo(periodoId: string) {
    if (periodoId === jogo!.periodoAtualId) return
    // Só pede confirmação se o relógio estiver mesmo a correr — trocar de período antes de o
    // relógio arrancar (ou já pausado, onde o seletor nem aparece) não perde nada.
    if (emJogo) setPeriodoAConfirmar(periodoId)
    else definirPeriodoAtualJogo(jogoId, periodoId)
  }

  function tentarPararRelogio() {
    if (segundos !== null && !tempoLimiteAtingido(segundos, segmentos, jogo!.periodoAtualId)) {
      setAConfirmarParagemCedo(true)
    } else {
      pausarRelogioJogo(jogoId)
    }
  }

  function abrirAjusteRelogio() {
    if (segundos === null) return
    setMinutoEditado(String(Math.floor(segundos / 60)))
    setSegundoEditado(String(segundos % 60).padStart(2, '0'))
    setAAjustarRelogio(true)
  }

  function aplicarAjusteRelogio() {
    const minutos = Number(minutoEditado)
    const segs = Number(segundoEditado)
    if (Number.isNaN(minutos) || Number.isNaN(segs) || minutos < 0 || segs < 0 || segs > 59) return
    ajustarRelogioJogo(jogoId, minutos * 60 + segs)
    setAAjustarRelogio(false)
  }

  const placar = desporto.registaEventos ? placarDosEventos(eventos ?? []) : null

  return (
    <div className="flex flex-col gap-3">
      {dica}
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">{terminado ? 'Terminado' : pausado ? 'Pausado' : 'Em jogo'}</CardTitle>
          <CardDescription>
            Iniciado às {formatarDataHora(jogo.iniciadoEm)}
            {terminado && jogo.terminadoEm && <> · terminado às {formatarDataHora(jogo.terminadoEm)}</>}
          </CardDescription>
          {placar && (
            <div className="col-span-2 flex items-center justify-center gap-3 pt-1">
              <span className="min-w-0 flex-1 truncate text-right text-sm font-medium">{nomeEquipa(jogo.equipaVisitadaId)}</span>
              <span className="shrink-0 text-2xl font-bold tabular-nums">
                {placar.visitada} - {placar.visitante}
              </span>
              <span className="min-w-0 flex-1 truncate text-left text-sm font-medium">{nomeEquipa(jogo.equipaVisitanteId)}</span>
            </div>
          )}
          {relogioAtivo && tempoAtual && (
            <CardAction>
              {pausado ? (
                <button
                  type="button"
                  onClick={abrirAjusteRelogio}
                  aria-label="Ajustar o relógio"
                  className="rounded-md text-2xl font-bold tabular-nums underline decoration-dotted underline-offset-4"
                >
                  {tempoAtual}
                </button>
              ) : (
                <span className="text-2xl font-bold tabular-nums">{tempoAtual}</span>
              )}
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
                    onClick={() => tentarMudarPeriodo(s.id)}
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
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={tentarPararRelogio}>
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
          tempoAtual={minutoAtual}
          periodoAtualId={jogo.periodoAtualId}
          segmentos={segmentos}
          periodosIniciadosEm={jogo.periodosIniciadosEm}
          substituicaoExtraLesaoCabeca={!!jogo.substituicaoExtraLesaoCabeca}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
        />
      )}

      <RegistoOcorrencias
        jogoId={jogoId}
        tempoAtual={tempoAtual}
        periodoAtualId={jogo.periodoAtualId}
        nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
        nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
      />

      <AlertDialog open={!!periodoAConfirmar} onOpenChange={(aberto) => !aberto && setPeriodoAConfirmar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mudar de período?</AlertDialogTitle>
            <AlertDialogDescription>
              O relógio está a correr — mudar de parte agora não apaga nada, mas começa logo a contar a nova parte.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                definirPeriodoAtualJogo(jogoId, periodoAConfirmar!)
                setPeriodoAConfirmar(null)
              }}
            >
              Mudar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={aConfirmarParagemCedo} onOpenChange={setAConfirmarParagemCedo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Parar o relógio antes do tempo?</AlertDialogTitle>
            <AlertDialogDescription>
              {segmentoAtual?.etiqueta} ainda não chegou aos {segmentoAtual?.duracaoMin} minutos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                pausarRelogioJogo(jogoId)
                setAConfirmarParagemCedo(false)
              }}
            >
              Parar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={aAjustarRelogio} onOpenChange={setAAjustarRelogio}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Ajustar relógio</DialogTitle>
            <DialogDescription>{segmentoAtual?.etiqueta}, tempo decorrido nesta parte.</DialogDescription>
          </DialogHeader>
          <div className="flex items-end justify-center gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="minuto-ajustado">Minuto</Label>
              <Input
                id="minuto-ajustado"
                type="number"
                min={0}
                inputMode="numeric"
                value={minutoEditado}
                onChange={(e) => setMinutoEditado(e.target.value)}
                className="h-11 w-20 text-center text-lg"
              />
            </div>
            <span className="pb-3 text-xl font-bold">:</span>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="segundo-ajustado">Segundo</Label>
              <Input
                id="segundo-ajustado"
                type="number"
                min={0}
                max={59}
                inputMode="numeric"
                value={segundoEditado}
                onChange={(e) => setSegundoEditado(e.target.value)}
                className="h-11 w-20 text-center text-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAAjustarRelogio(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={aplicarAjusteRelogio}>
              Aplicar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
