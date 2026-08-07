import type { SegmentoJogo } from './jogo'

export function minutoDecorrido(inicioMs: number, agoraMs: number): number {
  return Math.max(0, Math.floor((agoraMs - inicioMs) / 60000))
}

export function formatarMinuto(minutos: number): string {
  return `${minutos}'`
}

/**
 * Minuto a mostrar: soma da duração dos períodos já concluídos (os anteriores ao atual, na
 * ordem de `segmentos`) + o tempo decorrido desde o início do período atual — nunca acumulado
 * tick a tick (regra 3), sempre recalculado a partir dos timestamps guardados. `null` quando não
 * há período atual ou ainda não foi registado o início desse período (nada a derivar).
 */
export function minutoDerivado(
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  agoraMs: number,
): number | null {
  if (!periodoAtualId) return null
  const inicioAtual = periodosIniciadosEm?.[periodoAtualId]
  if (!inicioAtual) return null
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return null
  const minutosAnteriores = segmentos.slice(0, indiceAtual).reduce((soma, s) => soma + (s.duracaoMin ?? 0), 0)
  return minutosAnteriores + minutoDecorrido(new Date(inicioAtual).getTime(), agoraMs)
}
