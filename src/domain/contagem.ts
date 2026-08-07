import type { Fase } from './jogo'

export type EstadoContagemJogo = 'por-iniciar' | 'atrasado' | 'em-jogo' | 'terminado'

export interface ContagemJogo {
  estado: EstadoContagemJogo
  /** Só relevante com `estado === 'por-iniciar'`. */
  minutosRestantes: number
}

/**
 * "Já começou" nunca vem da hora agendada — só de `iniciadoEm`, que o delegado controla ao
 * clicar "Iniciar" (jogos atrasam-se). Antes disso, se a hora agendada já passou, mostra
 * "atrasado" em vez de fingir que já começou.
 */
export function calcularContagemJogo(
  dataHoraJogoIso: string,
  iniciadoEm: string | undefined,
  terminadoEm: string | undefined,
  agoraMs: number,
): ContagemJogo {
  if (terminadoEm) return { estado: 'terminado', minutosRestantes: 0 }
  if (iniciadoEm) return { estado: 'em-jogo', minutosRestantes: 0 }

  const inicioMs = new Date(dataHoraJogoIso).getTime()
  const diferencaMs = inicioMs - agoraMs
  if (diferencaMs <= 0) return { estado: 'atrasado', minutosRestantes: 0 }
  return { estado: 'por-iniciar', minutosRestantes: Math.ceil(diferencaMs / 60000) }
}

export function formatarContagemJogo(c: ContagemJogo): string {
  if (c.estado === 'terminado') return 'Terminado'
  if (c.estado === 'em-jogo') return 'Em jogo'
  if (c.estado === 'atrasado') return 'Por iniciar'
  if (c.minutosRestantes < 60) return `Faltam ${c.minutosRestantes} min`
  const horas = Math.floor(c.minutosRestantes / 60)
  const minutos = c.minutosRestantes % 60
  return `Faltam ${horas}h${minutos.toString().padStart(2, '0')}`
}

/** A reunião de pré-jogo começa 1h antes da hora do jogo; o aviso (no ecrã e por notificação, `adapters/nativo/notificacoesJogo.ts`) dispara 15 min antes disso — uma única fonte de verdade para os dois. */
export const MINUTOS_REUNIAO_ANTES_JOGO = 60
export const MINUTOS_AVISO_ANTES_REUNIAO = 15

export type EstadoAvisoReuniao = 'nenhum' | 'aproxima' | 'atrasada'

/**
 * Só relevante antes de o delegado ter avançado para a fase Reunião (ou além) — uma vez lá, o
 * aviso deixa de fazer sentido, mesmo que o timestamp ainda caia dentro da janela. 'aproxima'
 * entre o aviso e a hora da reunião; 'atrasada' se a hora da reunião já passou e a fase ainda
 * não avançou (nunca deriva de `fase` sozinha — só a combinação com a hora real diz se é tarde).
 * `reuniaoConcluidaEm` vence tudo (reunião dada como concluída, ex.: ao entrar em modo de
 * apresentação — `fase` por si só não é fiável para isto, `faseInicialAoAbrir` pode repô-la ao
 * reabrir o jogo); `avisoAproximaDispensadoEm` só suprime o estado 'aproxima', nunca 'atrasada'.
 */
export function calcularAvisoReuniao(
  dataHoraJogoIso: string,
  fase: Fase,
  agoraMs: number,
  reuniaoConcluidaEm: string | undefined,
  avisoAproximaDispensadoEm: string | undefined,
): EstadoAvisoReuniao {
  if (fase !== 'preparar' && fase !== 'pre') return 'nenhum'
  if (reuniaoConcluidaEm) return 'nenhum'
  const horaReuniaoMs = new Date(dataHoraJogoIso).getTime() - MINUTOS_REUNIAO_ANTES_JOGO * 60_000
  const horaAvisoMs = horaReuniaoMs - MINUTOS_AVISO_ANTES_REUNIAO * 60_000
  if (agoraMs < horaAvisoMs) return 'nenhum'
  if (agoraMs < horaReuniaoMs) return avisoAproximaDispensadoEm ? 'nenhum' : 'aproxima'
  return 'atrasada'
}

export function formatarAvisoReuniao(estado: EstadoAvisoReuniao): string | null {
  if (estado === 'aproxima') return 'A reunião de pré-jogo está prestes a começar.'
  if (estado === 'atrasada') return 'A reunião de pré-jogo já devia ter começado.'
  return null
}
