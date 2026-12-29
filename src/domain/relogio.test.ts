import { describe, expect, it } from 'vitest'
import {
  formatarMinuto,
  formatarMinutoJogo,
  formatarRelogioJogo,
  formatarTempo,
  inicioAjustado,
  instanteMinutoAcumulado,
  instanteTempoLimite,
  minutoDecorrido,
  minutoDerivado,
  segundosDerivados,
  tempoLimiteAtingido,
} from './relogio'
import type { SegmentoJogo } from './jogo'

describe('minutoDecorrido', () => {
  it('arredonda para baixo, nunca negativo', () => {
    const inicio = new Date('2026-08-15T18:00:00.000Z').getTime()
    expect(minutoDecorrido(inicio, inicio + 90_000)).toBe(1)
    expect(minutoDecorrido(inicio, inicio - 5_000)).toBe(0)
  })
})

describe('formatarMinuto', () => {
  it('acrescenta o apóstrofo', () => {
    expect(formatarMinuto(23)).toBe("23'")
  })
})

describe('formatarTempo', () => {
  it('formata minutos:segundos, segundos sempre com dois dígitos', () => {
    expect(formatarTempo(0)).toBe('0:00')
    expect(formatarTempo(7)).toBe('0:07')
    expect(formatarTempo(65)).toBe('1:05')
    expect(formatarTempo(3600)).toBe('60:00')
  })
})

describe('segundosDerivados', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
  ]

  it('conta os segundos decorridos, não só minutos inteiros', () => {
    const inicio = new Date('2026-08-15T18:00:00.000Z')
    const agora = new Date('2026-08-15T18:00:07.000Z').getTime()
    expect(segundosDerivados('1parte', { '1parte': inicio.toISOString() }, segmentos, agora)).toBe(7)
  })

  it('minutoDerivado é sempre segundosDerivados a dividir por 60, arredondado por baixo', () => {
    const inicio = new Date('2026-08-15T18:00:00.000Z')
    const agora = new Date('2026-08-15T18:23:45.000Z').getTime()
    const periodosIniciadosEm = { '1parte': inicio.toISOString() }
    expect(segundosDerivados('1parte', periodosIniciadosEm, segmentos, agora)).toBe(23 * 60 + 45)
    expect(minutoDerivado('1parte', periodosIniciadosEm, segmentos, agora)).toBe(23)
  })

  it('subtrai o tempo acumulado em pausa no período atual — o relógio não avança sozinho enquanto pausado', () => {
    const inicio = new Date('2026-08-15T18:00:00.000Z')
    const agora = new Date('2026-08-15T18:10:00.000Z').getTime() // 10 min depois do início
    const periodosIniciadosEm = { '1parte': inicio.toISOString() }
    // Sem pausa: 10 minutos decorridos.
    expect(segundosDerivados('1parte', periodosIniciadosEm, segmentos, agora)).toBe(10 * 60)
    // Com 4 minutos acumulados em pausa: só 6 minutos "reais" de jogo contam.
    expect(segundosDerivados('1parte', periodosIniciadosEm, segmentos, agora, { '1parte': 4 * 60 * 1000 })).toBe(6 * 60)
  })

  it('pausas acumuladas só afetam o período a que pertencem, nunca outros períodos', () => {
    const periodosIniciadosEm = {
      '1parte': '2026-08-15T18:00:00.000Z',
      '2parte': '2026-08-15T18:50:00.000Z',
    }
    const agora = new Date('2026-08-15T19:00:00.000Z').getTime() // 10 min na 2.ª parte
    // Pausa registada só na 1.ª parte (já terminada) não deve mexer no cálculo da 2.ª parte.
    expect(segundosDerivados('2parte', periodosIniciadosEm, segmentos, agora, { '1parte': 5 * 60 * 1000 })).toBe(45 * 60 + 10 * 60)
  })

  describe('com um período "intervalo" entre as partes', () => {
    const segmentosComIntervalo: SegmentoJogo[] = [
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ]

    it('o intervalo é sempre um cronómetro à parte — começa em 0, nunca "continua" a 1.ª parte', () => {
      const periodosIniciadosEm = {
        '1parte': '2026-08-15T18:00:00.000Z',
        intervalo: '2026-08-15T18:45:00.000Z',
      }
      const agora = new Date('2026-08-15T18:50:00.000Z').getTime() // 5 min de intervalo
      expect(segundosDerivados('intervalo', periodosIniciadosEm, segmentosComIntervalo, agora)).toBe(5 * 60)
    })

    it('a 2.ª parte nunca herda a duração do intervalo — a base continua a ser só a 1.ª parte (45 min)', () => {
      const periodosIniciadosEm = {
        '1parte': '2026-08-15T18:00:00.000Z',
        intervalo: '2026-08-15T18:45:00.000Z',
        '2parte': '2026-08-15T19:00:00.000Z', // intervalo demorou 15 min
      }
      const agora = new Date('2026-08-15T19:05:00.000Z').getTime() // 5 min na 2.ª parte
      expect(segundosDerivados('2parte', periodosIniciadosEm, segmentosComIntervalo, agora)).toBe(45 * 60 + 5 * 60)
    })
  })
})

describe('minutoDerivado', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    { id: 'prolongamento', etiqueta: 'Prolongamento' },
  ]

  it('sem período atual, devolve null', () => {
    expect(minutoDerivado(undefined, {}, segmentos, Date.now())).toBeNull()
  })

  it('período atual sem timestamp de início, devolve null', () => {
    expect(minutoDerivado('1parte', {}, segmentos, Date.now())).toBeNull()
  })

  it('na 1.ª parte, é só o tempo decorrido desde o início desse período', () => {
    const inicio = new Date('2026-08-15T18:00:00.000Z')
    const agora = new Date('2026-08-15T18:23:00.000Z').getTime()
    expect(minutoDerivado('1parte', { '1parte': inicio.toISOString() }, segmentos, agora)).toBe(23)
  })

  it('na 2.ª parte, soma a duração da 1.ª parte ao tempo decorrido nesta', () => {
    const periodosIniciadosEm = {
      '1parte': '2026-08-15T18:00:00.000Z',
      '2parte': '2026-08-15T18:50:00.000Z',
    }
    const agora = new Date('2026-08-15T19:00:00.000Z').getTime()
    expect(minutoDerivado('2parte', periodosIniciadosEm, segmentos, agora)).toBe(55)
  })

  it('reselecionar um período já iniciado não reinicia o relógio — usa sempre o timestamp guardado', () => {
    const periodosIniciadosEm = { '1parte': '2026-08-15T18:00:00.000Z' }
    const agora = new Date('2026-08-15T18:10:00.000Z').getTime()
    expect(minutoDerivado('1parte', periodosIniciadosEm, segmentos, agora)).toBe(10)
  })

  it('prolongamento sem duracaoMin definida: períodos anteriores contam a duração toda deles', () => {
    const periodosIniciadosEm = {
      '1parte': '2026-08-15T18:00:00.000Z',
      '2parte': '2026-08-15T18:50:00.000Z',
      prolongamento: '2026-08-15T19:45:00.000Z',
    }
    const agora = new Date('2026-08-15T19:50:00.000Z').getTime()
    expect(minutoDerivado('prolongamento', periodosIniciadosEm, segmentos, agora)).toBe(95)
  })
})

describe('formatarRelogioJogo', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    { id: 'prolongamento', etiqueta: 'Prolongamento' },
  ]

  it('dentro do tempo nominal, mostra o total corrido normal', () => {
    expect(formatarRelogioJogo(23 * 60 + 45, segmentos, '1parte')).toBe('23:45')
  })

  it('exatamente ao fim do tempo nominal, ainda mostra o total corrido (não entrou em desconto)', () => {
    expect(formatarRelogioJogo(45 * 60, segmentos, '1parte')).toBe('45:00')
  })

  it('passado o fim nominal da 1.ª parte, mostra 45+desconto', () => {
    expect(formatarRelogioJogo(45 * 60 + 90, segmentos, '1parte')).toBe('45+1:30')
  })

  it('passado o fim nominal da 2.ª parte (cumulativo 90), mostra 90+desconto', () => {
    // 46 minutos decorridos na 2.ª parte (que soma aos 45 da 1.ª) = 91 min totais = 90 nominais + 1 min de desconto
    expect(formatarRelogioJogo(91 * 60, segmentos, '2parte')).toBe('90+1:00')
  })

  it('período sem duracaoMin (prolongamento): nunca entra em desconto, mostra sempre o total corrido', () => {
    expect(formatarRelogioJogo(200 * 60, segmentos, 'prolongamento')).toBe('200:00')
  })

  it('período desconhecido: cai para o total corrido normal', () => {
    expect(formatarRelogioJogo(90, segmentos, 'inexistente')).toBe('1:30')
  })
})

describe('formatarMinutoJogo', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    { id: 'prolongamento', etiqueta: 'Prolongamento' },
  ]

  it('dos 0:00 aos 0:59 é o 1.º minuto, nunca o "minuto 0" — arredonda sempre para cima', () => {
    expect(formatarMinutoJogo(0, segmentos, '1parte')).toBe("1'")
    expect(formatarMinutoJogo(5, segmentos, '1parte')).toBe("1'")
    expect(formatarMinutoJogo(59, segmentos, '1parte')).toBe("1'")
    expect(formatarMinutoJogo(60, segmentos, '1parte')).toBe("2'")
  })

  it('exatamente ao fim do tempo nominal, ainda mostra o minuto nominal (não entrou em desconto)', () => {
    expect(formatarMinutoJogo(45 * 60, segmentos, '1parte')).toBe("45'")
    expect(formatarMinutoJogo(45 * 60 - 1, segmentos, '1parte')).toBe("45'")
  })

  it('passado o fim nominal da 1.ª parte, mostra 45+desconto', () => {
    expect(formatarMinutoJogo(45 * 60 + 1, segmentos, '1parte')).toBe("45+1'")
    expect(formatarMinutoJogo(45 * 60 + 60, segmentos, '1parte')).toBe("45+2'")
  })

  it('passado o fim nominal da 2.ª parte (cumulativo 90), mostra 90+desconto', () => {
    expect(formatarMinutoJogo(90 * 60 + 30, segmentos, '2parte')).toBe("90+1'")
    expect(formatarMinutoJogo(91 * 60 + 1, segmentos, '2parte')).toBe("90+2'")
  })

  it('período sem duracaoMin (prolongamento): nunca entra em desconto, mostra sempre o minuto corrido', () => {
    expect(formatarMinutoJogo(200 * 60, segmentos, 'prolongamento')).toBe("201'")
  })

  it('período desconhecido: cai para o minuto corrido normal', () => {
    expect(formatarMinutoJogo(90, segmentos, 'inexistente')).toBe("2'")
  })

  it('com um intervalo entre as partes: a 2.ª parte começa a anunciar o minuto 46, nunca "61" (45 da 1.ª + 15 do intervalo)', () => {
    const segmentosComIntervalo: SegmentoJogo[] = [
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ]
    expect(formatarMinutoJogo(45 * 60, segmentosComIntervalo, '2parte')).toBe("46'")
  })

  it('durante o intervalo, o minuto fica sempre congelado no fim nominal da parte anterior — nunca conta os minutos do próprio intervalo', () => {
    const segmentosComIntervalo: SegmentoJogo[] = [
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ]
    expect(formatarMinutoJogo(0, segmentosComIntervalo, 'intervalo')).toBe("45'")
    expect(formatarMinutoJogo(10 * 60, segmentosComIntervalo, 'intervalo')).toBe("45'")
    // Mesmo já em desconto do próprio intervalo (> 15 min) — continua "45'", nunca "15+X'".
    expect(formatarMinutoJogo(15 * 60 + 1, segmentosComIntervalo, 'intervalo')).toBe("45'")
  })

  it('futebol de praia, 2.º intervalo: congela na soma dos dois períodos anteriores, não só o 1.º', () => {
    const segmentosPraia: SegmentoJogo[] = [
      { id: '1periodo', etiqueta: '1.º período', duracaoMin: 12 },
      { id: 'intervalo1', etiqueta: '1.º Intervalo', duracaoMin: 3, intervalo: true },
      { id: '2periodo', etiqueta: '2.º período', duracaoMin: 12 },
      { id: 'intervalo2', etiqueta: '2.º Intervalo', duracaoMin: 3, intervalo: true },
      { id: '3periodo', etiqueta: '3.º período', duracaoMin: 12 },
    ]
    expect(formatarMinutoJogo(0, segmentosPraia, 'intervalo1')).toBe("12'")
    expect(formatarMinutoJogo(0, segmentosPraia, 'intervalo2')).toBe("24'")
  })
})

describe('tempoLimiteAtingido', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    { id: 'prolongamento', etiqueta: 'Prolongamento' },
  ]

  it('antes do tempo limite da parte: falso', () => {
    expect(tempoLimiteAtingido(30 * 60, segmentos, '1parte')).toBe(false)
  })

  it('exatamente no tempo limite, ou depois: verdadeiro', () => {
    expect(tempoLimiteAtingido(45 * 60, segmentos, '1parte')).toBe(true)
    expect(tempoLimiteAtingido(45 * 60 + 90, segmentos, '1parte')).toBe(true)
  })

  it('compara só o tempo decorrido NESSA parte, não o total acumulado', () => {
    // 10 min na 2.ª parte (55 min totais) — bem longe do limite de 45 min da 2.ª parte.
    expect(tempoLimiteAtingido(55 * 60, segmentos, '2parte')).toBe(false)
  })

  it('período sem duracaoMin (prolongamento): sempre verdadeiro, nunca pede confirmação para parar', () => {
    expect(tempoLimiteAtingido(5 * 60, segmentos, 'prolongamento')).toBe(true)
  })

  it('um intervalo com duracaoMin compara-se a si próprio, não ao total acumulado com a 1.ª parte', () => {
    const segmentosComIntervalo: SegmentoJogo[] = [
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ]
    expect(tempoLimiteAtingido(10 * 60, segmentosComIntervalo, 'intervalo')).toBe(false)
    expect(tempoLimiteAtingido(15 * 60, segmentosComIntervalo, 'intervalo')).toBe(true)
  })
})

describe('instanteTempoLimite', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    { id: 'prolongamento', etiqueta: 'Prolongamento' },
  ]

  it('início + duração nominal, sem pausas', () => {
    const instante = instanteTempoLimite('1parte', { '1parte': '2026-08-15T18:00:00.000Z' }, segmentos)
    expect(instante).toBe('2026-08-15T18:45:00.000Z')
  })

  it('soma a pausa acumulada desse período — empurra o instante para a frente', () => {
    const instante = instanteTempoLimite(
      '1parte',
      { '1parte': '2026-08-15T18:00:00.000Z' },
      segmentos,
      { '1parte': 5 * 60_000 },
    )
    expect(instante).toBe('2026-08-15T18:50:00.000Z')
  })

  it('período ainda sem timestamp de início: null', () => {
    expect(instanteTempoLimite('1parte', {}, segmentos)).toBeNull()
  })

  it('período sem duracaoMin (prolongamento): null, não há tempo limite nenhum a atingir', () => {
    expect(instanteTempoLimite('prolongamento', { prolongamento: '2026-08-15T20:00:00.000Z' }, segmentos)).toBeNull()
  })
})

describe('instanteMinutoAcumulado', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
  ]

  it('o minuto 60 cai dentro da 2.ª parte (45 da 1.ª + 15 min de jogo) — 15 min depois do início da 2.ª parte, sem contar o intervalo', () => {
    const periodosIniciadosEm = {
      '1parte': '2026-08-15T18:00:00.000Z',
      intervalo: '2026-08-15T18:45:00.000Z',
      '2parte': '2026-08-15T19:00:00.000Z', // intervalo demorou 15 min
    }
    const instante = instanteMinutoAcumulado(60 * 60, '2parte', periodosIniciadosEm, segmentos)
    expect(instante).toBe('2026-08-15T19:15:00.000Z')
  })

  it('ainda na 1.ª parte (o alvo só chega mais tarde, noutro período): null', () => {
    const periodosIniciadosEm = { '1parte': '2026-08-15T18:00:00.000Z' }
    expect(instanteMinutoAcumulado(60 * 60, '1parte', periodosIniciadosEm, segmentos)).toBeNull()
  })

  it('o próprio intervalo nunca conta para o minuto acumulado: null', () => {
    const periodosIniciadosEm = { '1parte': '2026-08-15T18:00:00.000Z', intervalo: '2026-08-15T18:45:00.000Z' }
    expect(instanteMinutoAcumulado(60 * 60, 'intervalo', periodosIniciadosEm, segmentos)).toBeNull()
  })

  it('soma a pausa acumulada do período atual, tal como instanteTempoLimite', () => {
    const periodosIniciadosEm = {
      '1parte': '2026-08-15T18:00:00.000Z',
      intervalo: '2026-08-15T18:45:00.000Z',
      '2parte': '2026-08-15T19:00:00.000Z',
    }
    const instante = instanteMinutoAcumulado(60 * 60, '2parte', periodosIniciadosEm, segmentos, { '2parte': 5 * 60_000 })
    expect(instante).toBe('2026-08-15T19:20:00.000Z')
  })

  it('período ainda sem timestamp de início: null', () => {
    expect(instanteMinutoAcumulado(60 * 60, '2parte', {}, segmentos)).toBeNull()
  })
})

describe('inicioAjustado', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
  ]

  it('recuar o timestamp de início faz segundosDerivados devolver o novo valor pedido', () => {
    const agora = new Date('2026-08-15T18:30:00.000Z').getTime()
    const novoInicio = inicioAjustado(10 * 60, '1parte', segmentos, agora)
    expect(segundosDerivados('1parte', { '1parte': novoInicio }, segmentos, agora)).toBe(10 * 60)
  })

  it('funciona também na 2.ª parte, descontando a duração nominal da 1.ª', () => {
    const agora = new Date('2026-08-15T19:00:00.000Z').getTime()
    const novoInicio = inicioAjustado(50 * 60, '2parte', segmentos, agora) // 45 (1.ª) + 5 min na 2.ª
    expect(
      segundosDerivados('2parte', { '1parte': '2026-08-15T18:00:00.000Z', '2parte': novoInicio }, segmentos, agora),
    ).toBe(50 * 60)
  })
})
