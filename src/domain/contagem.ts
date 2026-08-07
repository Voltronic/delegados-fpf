import { mesmoDiaCalendario } from './jogo'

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

export type EstadoJogo = 'preparar' | 'pre-jogo' | 'reuniao' | 'jogo' | 'pos-jogo' | 'terminado'

/**
 * Estado mostrado nos badges (lista de jogos, cabeçalho do jogo) — distinto de `Jogo.fase`, que só
 * controla que ecrã está visível (navegação manual pela barra inferior, os "cinco modos" da regra
 * 5 do `CLAUDE.md`) e continua livremente escolhível a qualquer momento, sem implicar que essa
 * etapa esteja mesmo em curso. Este estado deriva quase todo da atividade real, nunca da
 * navegação: Reunião só enquanto a apresentação em ecrã inteiro estiver mesmo aberta
 * (`apresentacaoAtivaDesde`, `iniciarApresentacaoReuniao`/`pararApresentacaoReuniao`), Jogo só
 * enquanto o relógio estiver associado a um jogo iniciado e não terminado. `fechadoEm` (Terminado)
 * vence tudo — é o único que exige uma ação explícita e reversível do delegado
 * (`fecharJogo`/`reabrirPosJogo`), nunca inferido de tempo ou atividade.
 */
export function calcularEstadoJogo(
  dataHoraJogoIso: string,
  agoraMs: number,
  apresentacaoAtivaDesde: string | undefined,
  iniciadoEm: string | undefined,
  terminadoEm: string | undefined,
  fechadoEm: string | undefined,
): EstadoJogo {
  if (fechadoEm) return 'terminado'
  if (terminadoEm) return 'pos-jogo'
  if (iniciadoEm) return 'jogo'
  if (apresentacaoAtivaDesde) return 'reuniao'
  return mesmoDiaCalendario(dataHoraJogoIso, new Date(agoraMs).toISOString()) ? 'pre-jogo' : 'preparar'
}

export function formatarEstadoJogo(estado: EstadoJogo): string {
  if (estado === 'preparar') return 'Preparar'
  if (estado === 'pre-jogo') return 'Pré-jogo'
  if (estado === 'reuniao') return 'Reunião'
  if (estado === 'jogo') return 'Jogo'
  if (estado === 'pos-jogo') return 'Pós-jogo'
  return 'Terminado'
}

/** A reunião de pré-jogo começa 1h antes da hora do jogo; o aviso (no ecrã e por notificação, `adapters/nativo/notificacoesJogo.ts`) dispara 15 min antes disso — uma única fonte de verdade para os dois. */
export const MINUTOS_REUNIAO_ANTES_JOGO = 60
export const MINUTOS_AVISO_ANTES_REUNIAO = 15

export type EstadoAvisoReuniao = 'nenhum' | 'aproxima' | 'atrasada'

/**
 * Só relevante antes de o estado geral do jogo (`calcularEstadoJogo`) ter avançado para Reunião
 * (ou além) — uma vez lá, o aviso deixa de fazer sentido, mesmo que o timestamp ainda caia dentro
 * da janela. Recebe `estadoJogo` já calculado (nunca `fase` diretamente — essa é só navegação
 * manual, livre de tocar a qualquer momento, e não é fiável para isto: tocar na aba "Jogo" antes
 * de o jogo ter mesmo começado não pode silenciar o aviso). 'aproxima' entre o aviso e a hora da
 * reunião; 'atrasada' se a hora da reunião já passou e o estado ainda não avançou.
 * `reuniaoConcluidaEm` vence tudo (reunião dada como concluída, ex.: ao entrar em modo de
 * apresentação); `avisoAproximaDispensadoEm` só suprime o estado 'aproxima', nunca 'atrasada'.
 */
export function calcularAvisoReuniao(
  dataHoraJogoIso: string,
  estadoJogo: EstadoJogo,
  agoraMs: number,
  reuniaoConcluidaEm: string | undefined,
  avisoAproximaDispensadoEm: string | undefined,
): EstadoAvisoReuniao {
  if (estadoJogo !== 'preparar' && estadoJogo !== 'pre-jogo') return 'nenhum'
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
