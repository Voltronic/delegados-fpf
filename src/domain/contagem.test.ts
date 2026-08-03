import { describe, expect, it } from 'vitest'
import { calcularContagemJogo, formatarContagemJogo } from './contagem'

describe('calcularContagemJogo', () => {
  const dataJogo = '2026-08-15T18:00:00.000Z'

  it('deriva sempre do timestamp — dois cálculos com o mesmo "agora" dão o mesmo resultado', () => {
    const agora = new Date('2026-08-15T17:30:00.000Z').getTime()
    const a = calcularContagemJogo(dataJogo, undefined, undefined, agora)
    const b = calcularContagemJogo(dataJogo, undefined, undefined, agora)
    expect(a).toEqual(b)
    expect(a).toEqual({ estado: 'por-iniciar', minutosRestantes: 30 })
  })

  it('hora agendada já passou mas não foi iniciado: "atrasado", nunca "em-jogo"', () => {
    const agora = new Date('2026-08-15T18:05:00.000Z').getTime()
    expect(calcularContagemJogo(dataJogo, undefined, undefined, agora)).toEqual({ estado: 'atrasado', minutosRestantes: 0 })
  })

  it('iniciadoEm vence a hora agendada — "em-jogo" mesmo antes da hora prevista', () => {
    const agora = new Date('2026-08-15T17:00:00.000Z').getTime()
    expect(calcularContagemJogo(dataJogo, '2026-08-15T16:55:00.000Z', undefined, agora)).toEqual({
      estado: 'em-jogo',
      minutosRestantes: 0,
    })
  })

  it('terminadoEm vence tudo o resto', () => {
    const agora = new Date('2026-08-15T20:00:00.000Z').getTime()
    expect(
      calcularContagemJogo(dataJogo, '2026-08-15T18:00:00.000Z', '2026-08-15T19:50:00.000Z', agora),
    ).toEqual({ estado: 'terminado', minutosRestantes: 0 })
  })
})

describe('formatarContagemJogo', () => {
  it('mostra minutos quando falta menos de uma hora', () => {
    expect(formatarContagemJogo({ estado: 'por-iniciar', minutosRestantes: 45 })).toBe('Faltam 45 min')
  })

  it('mostra horas e minutos quando falta uma hora ou mais', () => {
    expect(formatarContagemJogo({ estado: 'por-iniciar', minutosRestantes: 125 })).toBe('Faltam 2h05')
  })

  it('mostra "Por iniciar" quando está atrasado', () => {
    expect(formatarContagemJogo({ estado: 'atrasado', minutosRestantes: 0 })).toBe('Por iniciar')
  })

  it('mostra "Em jogo" quando já foi iniciado', () => {
    expect(formatarContagemJogo({ estado: 'em-jogo', minutosRestantes: 0 })).toBe('Em jogo')
  })

  it('mostra "Terminado" quando já terminou', () => {
    expect(formatarContagemJogo({ estado: 'terminado', minutosRestantes: 0 })).toBe('Terminado')
  })
})
