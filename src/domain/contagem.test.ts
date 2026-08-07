import { describe, expect, it } from 'vitest'
import {
  calcularAvisoReuniao,
  calcularContagemJogo,
  calcularEstadoJogo,
  formatarAvisoReuniao,
  formatarContagemJogo,
  formatarEstadoJogo,
} from './contagem'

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

describe('calcularAvisoReuniao', () => {
  const dataJogo = '2026-08-15T18:00:00.000Z' // reunião às 17:00, aviso às 16:45

  it('antes da janela do aviso: "nenhum"', () => {
    const agora = new Date('2026-08-15T16:44:59.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'preparar', agora, undefined, undefined)).toBe('nenhum')
  })

  it('dentro da janela, antes da hora da reunião: "aproxima"', () => {
    const agora = new Date('2026-08-15T16:50:00.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'preparar', agora, undefined, undefined)).toBe('aproxima')
    expect(calcularAvisoReuniao(dataJogo, 'pre-jogo', agora, undefined, undefined)).toBe('aproxima')
  })

  it('depois da hora da reunião, ainda sem ter avançado de estado: "atrasada"', () => {
    const agora = new Date('2026-08-15T17:05:00.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'preparar', agora, undefined, undefined)).toBe('atrasada')
  })

  it('já em estado Reunião ou além: "nenhum", mesmo dentro da janela de tempo', () => {
    const agora = new Date('2026-08-15T16:50:00.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'reuniao', agora, undefined, undefined)).toBe('nenhum')
    expect(calcularAvisoReuniao(dataJogo, 'jogo', agora, undefined, undefined)).toBe('nenhum')
    expect(calcularAvisoReuniao(dataJogo, 'pos-jogo', agora, undefined, undefined)).toBe('nenhum')
    expect(calcularAvisoReuniao(dataJogo, 'terminado', agora, undefined, undefined)).toBe('nenhum')
  })

  it('reunião dada como concluída: "nenhum", mesmo "atrasada" e mesmo com o estado ainda em preparar/pre-jogo', () => {
    const agora = new Date('2026-08-15T17:05:00.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'preparar', agora, '2026-08-15T16:50:00.000Z', undefined)).toBe('nenhum')
  })

  it('aviso "aproxima" dispensado: "nenhum" enquanto "aproxima", mas "atrasada" continua a aparecer depois', () => {
    const dispensadoEm = '2026-08-15T16:50:00.000Z'
    const aindaAproxima = new Date('2026-08-15T16:55:00.000Z').getTime()
    const jaAtrasada = new Date('2026-08-15T17:05:00.000Z').getTime()
    expect(calcularAvisoReuniao(dataJogo, 'preparar', aindaAproxima, undefined, dispensadoEm)).toBe('nenhum')
    expect(calcularAvisoReuniao(dataJogo, 'preparar', jaAtrasada, undefined, dispensadoEm)).toBe('atrasada')
  })
})

describe('formatarAvisoReuniao', () => {
  it('"aproxima" e "atrasada" têm mensagem, "nenhum" não mostra nada', () => {
    expect(formatarAvisoReuniao('aproxima')).toBe('A reunião de pré-jogo está prestes a começar.')
    expect(formatarAvisoReuniao('atrasada')).toBe('A reunião de pré-jogo já devia ter começado.')
    expect(formatarAvisoReuniao('nenhum')).toBeNull()
  })
})

describe('calcularEstadoJogo', () => {
  const dataJogo = '2026-08-15T18:00:00.000Z'

  it('dia diferente, nada aconteceu ainda: "preparar"', () => {
    const agora = new Date('2026-08-10T12:00:00.000Z').getTime()
    expect(calcularEstadoJogo(dataJogo, agora, undefined, undefined, undefined, undefined)).toBe('preparar')
  })

  it('mesmo dia do jogo, nada mais aconteceu: "pre-jogo"', () => {
    const agora = new Date('2026-08-15T09:00:00.000Z').getTime()
    expect(calcularEstadoJogo(dataJogo, agora, undefined, undefined, undefined, undefined)).toBe('pre-jogo')
  })

  it('apresentação da reunião aberta: "reuniao", mesmo noutro dia (não devia acontecer, mas a apresentação vence à mesma)', () => {
    const agora = new Date('2026-08-15T17:00:00.000Z').getTime()
    expect(calcularEstadoJogo(dataJogo, agora, '2026-08-15T17:00:00.000Z', undefined, undefined, undefined)).toBe('reuniao')
  })

  it('apresentação fechada de novo: volta a "pre-jogo", nunca fica preso em "reuniao"', () => {
    const agora = new Date('2026-08-15T17:10:00.000Z').getTime()
    expect(calcularEstadoJogo(dataJogo, agora, undefined, undefined, undefined, undefined)).toBe('pre-jogo')
  })

  it('jogo iniciado: "jogo", vence a apresentação estar aberta (não devia acontecer, mas por ordem de prioridade)', () => {
    const agora = new Date('2026-08-15T18:10:00.000Z').getTime()
    expect(calcularEstadoJogo(dataJogo, agora, '2026-08-15T17:00:00.000Z', '2026-08-15T18:00:00.000Z', undefined, undefined)).toBe(
      'jogo',
    )
  })

  it('jogo terminado (Terminar jogo): "pos-jogo"', () => {
    const agora = new Date('2026-08-15T20:00:00.000Z').getTime()
    expect(
      calcularEstadoJogo(dataJogo, agora, undefined, '2026-08-15T18:00:00.000Z', '2026-08-15T19:50:00.000Z', undefined),
    ).toBe('pos-jogo')
  })

  it('jogo fechado por completo: "terminado", vence tudo o resto', () => {
    const agora = new Date('2026-08-15T21:00:00.000Z').getTime()
    expect(
      calcularEstadoJogo(
        dataJogo,
        agora,
        undefined,
        '2026-08-15T18:00:00.000Z',
        '2026-08-15T19:50:00.000Z',
        '2026-08-15T20:30:00.000Z',
      ),
    ).toBe('terminado')
  })
})

describe('formatarEstadoJogo', () => {
  it('mostra um rótulo por estado', () => {
    expect(formatarEstadoJogo('preparar')).toBe('Preparar')
    expect(formatarEstadoJogo('pre-jogo')).toBe('Pré-jogo')
    expect(formatarEstadoJogo('reuniao')).toBe('Reunião')
    expect(formatarEstadoJogo('jogo')).toBe('Jogo')
    expect(formatarEstadoJogo('pos-jogo')).toBe('Pós-jogo')
    expect(formatarEstadoJogo('terminado')).toBe('Terminado')
  })
})
