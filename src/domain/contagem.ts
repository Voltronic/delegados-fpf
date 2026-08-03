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
