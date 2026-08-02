import { describe, expect, it } from 'vitest'
import { calcularContagemDecrescente, formatarContagem } from './contagem'

describe('calcularContagemDecrescente', () => {
  it('deriva sempre do timestamp — dois cálculos com o mesmo "agora" dão o mesmo resultado', () => {
    const dataJogo = '2026-08-15T18:00:00.000Z'
    const agora = new Date('2026-08-15T17:30:00.000Z').getTime()
    const a = calcularContagemDecrescente(dataJogo, agora)
    const b = calcularContagemDecrescente(dataJogo, agora)
    expect(a).toEqual(b)
    expect(a).toEqual({ jaComecou: false, minutosRestantes: 30 })
  })

  it('marca como já começado quando a hora do jogo já passou', () => {
    const dataJogo = '2026-08-15T18:00:00.000Z'
    const agora = new Date('2026-08-15T18:05:00.000Z').getTime()
    expect(calcularContagemDecrescente(dataJogo, agora)).toEqual({ jaComecou: true, minutosRestantes: 0 })
  })
})

describe('formatarContagem', () => {
  it('mostra minutos quando falta menos de uma hora', () => {
    expect(formatarContagem({ jaComecou: false, minutosRestantes: 45 })).toBe('Faltam 45 min')
  })

  it('mostra horas e minutos quando falta uma hora ou mais', () => {
    expect(formatarContagem({ jaComecou: false, minutosRestantes: 125 })).toBe('Faltam 2h05')
  })

  it('mostra "já começou" quando o jogo já arrancou', () => {
    expect(formatarContagem({ jaComecou: true, minutosRestantes: 0 })).toBe('Já começou')
  })
})
