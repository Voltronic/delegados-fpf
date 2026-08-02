export interface ContagemDecrescente {
  jaComecou: boolean
  minutosRestantes: number
}

export function calcularContagemDecrescente(dataHoraJogoIso: string, agoraMs: number): ContagemDecrescente {
  const inicioMs = new Date(dataHoraJogoIso).getTime()
  const diferencaMs = inicioMs - agoraMs
  if (diferencaMs <= 0) return { jaComecou: true, minutosRestantes: 0 }
  return { jaComecou: false, minutosRestantes: Math.ceil(diferencaMs / 60000) }
}

export function formatarContagem(c: ContagemDecrescente): string {
  if (c.jaComecou) return 'Já começou'
  if (c.minutosRestantes < 60) return `Faltam ${c.minutosRestantes} min`
  const horas = Math.floor(c.minutosRestantes / 60)
  const minutos = c.minutosRestantes % 60
  return `Faltam ${horas}h${minutos.toString().padStart(2, '0')}`
}
