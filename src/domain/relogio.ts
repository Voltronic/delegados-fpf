import type { SegmentoJogo } from './jogo'

export function minutoDecorrido(inicioMs: number, agoraMs: number): number {
  return Math.max(0, Math.floor((agoraMs - inicioMs) / 60000))
}

export function formatarMinuto(minutos: number): string {
  return `${minutos}'`
}

/** "M:SS", para o relógio no ecrã (com segundos) — a notificação do foreground service continua só a minutos (`formatarMinuto`), não vale a pena atualizá-la a cada segundo. */
export function formatarTempo(totalSegundos: number): string {
  const minutos = Math.floor(totalSegundos / 60)
  const segundos = totalSegundos % 60
  return `${minutos}:${String(segundos).padStart(2, '0')}`
}

/**
 * Segundos a mostrar: soma da duração dos períodos já concluídos (os anteriores ao atual, na
 * ordem de `segmentos`) + o tempo decorrido desde o início do período atual, menos o tempo
 * acumulado em pausa nesse período (`pausasAcumuladasMs`, `Jogo.pausasAcumuladasMs`) — sem isto,
 * o relógio avançava sozinho enquanto pausado, contando tempo real que não devia contar (o
 * relógio tem de ser controlado só pelos botões, nunca pelo relógio do sistema a correr por
 * baixo). Nunca acumulado tick a tick (regra 3): a pausa em si também é só um timestamp guardado,
 * subtraído de cada cálculo, nunca um contador próprio. `null` quando não há período atual ou
 * ainda não foi registado o início desse período (nada a derivar).
 */
export function segundosDerivados(
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  agoraMs: number,
  pausasAcumuladasMs?: Record<string, number>,
): number | null {
  if (!periodoAtualId) return null
  const inicioAtual = periodosIniciadosEm?.[periodoAtualId]
  if (!inicioAtual) return null
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return null
  const segundosAnteriores = segmentos.slice(0, indiceAtual).reduce((soma, s) => soma + (s.duracaoMin ?? 0) * 60, 0)
  const pausaSegundos = Math.floor((pausasAcumuladasMs?.[periodoAtualId] ?? 0) / 1000)
  const decorrido = Math.max(0, Math.floor((agoraMs - new Date(inicioAtual).getTime()) / 1000) - pausaSegundos)
  return segundosAnteriores + decorrido
}

/**
 * Relógio no ecrã: "M:SS" em tempo normal; a partir do fim nominal do período atual passa a
 * "{fim nominal}+{descontos}" (ex.: "45+1:23", "90+0:40") — nunca um total corrido tipo "46:23",
 * que não é a notação do futebol. Períodos sem `duracaoMin` (prolongamento, grandes penalidades)
 * não têm noção de desconto: mostram sempre o total corrido.
 */
export function formatarRelogioJogo(
  totalSegundos: number,
  segmentos: SegmentoJogo[],
  periodoAtualId: string | undefined,
): string {
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return formatarTempo(totalSegundos)
  const segmento = segmentos[indiceAtual]!
  if (segmento.duracaoMin === undefined) return formatarTempo(totalSegundos)
  const minutosNominaisAteAoFim = segmentos.slice(0, indiceAtual).reduce((soma, s) => soma + (s.duracaoMin ?? 0), 0) + segmento.duracaoMin
  const segundosNominaisAteAoFim = minutosNominaisAteAoFim * 60
  if (totalSegundos <= segundosNominaisAteAoFim) return formatarTempo(totalSegundos)
  return `${minutosNominaisAteAoFim}+${formatarTempo(totalSegundos - segundosNominaisAteAoFim)}`
}

/** Igual a `segundosDerivados`, arredondado a minutos — usado onde só o minuto interessa (notificação do foreground service). */
export function minutoDerivado(
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  agoraMs: number,
  pausasAcumuladasMs?: Record<string, number>,
): number | null {
  const segundos = segundosDerivados(periodoAtualId, periodosIniciadosEm, segmentos, agoraMs, pausasAcumuladasMs)
  return segundos === null ? null : Math.floor(segundos / 60)
}
