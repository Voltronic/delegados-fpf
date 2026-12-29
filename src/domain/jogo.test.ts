import { describe, expect, it } from 'vitest'
import { contagemSubstituicoes, ehSegmentoDeProlongamento, faseInicialAoAbrir, placarDosEventos, proximoNumeroAnexo, segmentosJogo, verificacaoCompleta } from './jogo'
import type { Evento, SegmentoJogo } from './jogo'
import type { Desporto } from './desporto'
import type { Competicao } from './competicao'

describe('faseInicialAoAbrir', () => {
  const dataJogo = '2026-08-15T18:00:00.000Z'

  it('terminado: vai sempre para pós-jogo, mesmo com iniciadoEm definido', () => {
    const fase = faseInicialAoAbrir(
      { dataHora: dataJogo, iniciadoEm: '2026-08-15T18:00:00.000Z', terminadoEm: '2026-08-15T19:50:00.000Z' },
      '2026-08-16T10:00:00.000Z',
    )
    expect(fase).toBe('pos')
  })

  it('iniciado, não terminado: vai para jogo', () => {
    const fase = faseInicialAoAbrir(
      { dataHora: dataJogo, iniciadoEm: '2026-08-15T18:05:00.000Z', terminadoEm: undefined },
      '2026-08-15T18:30:00.000Z',
    )
    expect(fase).toBe('jogo')
  })

  it('nem iniciado nem terminado, é o dia do jogo: vai para pré-jogo', () => {
    const fase = faseInicialAoAbrir({ dataHora: dataJogo, iniciadoEm: undefined, terminadoEm: undefined }, '2026-08-15T09:00:00.000Z')
    expect(fase).toBe('pre')
  })

  it('nem iniciado nem terminado, ainda não é o dia do jogo: vai para preparar', () => {
    const fase = faseInicialAoAbrir({ dataHora: dataJogo, iniciadoEm: undefined, terminadoEm: undefined }, '2026-08-10T09:00:00.000Z')
    expect(fase).toBe('preparar')
  })
})

describe('verificacaoCompleta', () => {
  it('"anomalia" só está completa com nota preenchida', () => {
    expect(verificacaoCompleta({ estado: 'anomalia', nota: undefined })).toBe(false)
    expect(verificacaoCompleta({ estado: 'anomalia', nota: '' })).toBe(false)
    expect(verificacaoCompleta({ estado: 'anomalia', nota: '   ' })).toBe(false)
    expect(verificacaoCompleta({ estado: 'anomalia', nota: 'Relva por cortar.' })).toBe(true)
  })

  it('"ok" e "na" estão sempre completos, com ou sem nota', () => {
    expect(verificacaoCompleta({ estado: 'ok', nota: undefined })).toBe(true)
    expect(verificacaoCompleta({ estado: 'na', nota: undefined })).toBe(true)
  })
})

describe('segmentosJogo', () => {
  const desportoFutebol: Desporto = {
    id: 'futebol',
    nome: 'Futebol',
    cronometro: 'app',
    estruturaTempo: {
      periodos: [
        { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
        { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
      ],
    },
    registaEventos: true,
    tiposEvento: [],
    catalogoVerificacoes: [],
  }

  function competicaoBase(overrides: Partial<Competicao> = {}): Competicao {
    return {
      id: 'c1',
      nome: 'Competição',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [],
      ...overrides,
    }
  }

  it('sem prolongamento nem pênaltis permitidos: só os períodos do desporto', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase())
    expect(segmentos).toEqual([
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ])
  })

  it('com prolongamento e pênaltis permitidos: acrescentam-se a seguir aos períodos do desporto', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase({ permiteProlongamento: true, permitePenaltis: true }))
    expect(segmentos.map((s) => s.id)).toEqual([
      '1parte',
      '2parte',
      'intervalo-fim-jogo',
      'prolongamento-1parte',
      'intervalo-prolongamento',
      'prolongamento-2parte',
      'penaltis',
    ])
  })

  it('só prolongamento permitido, sem pênaltis', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase({ permiteProlongamento: true }))
    expect(segmentos.map((s) => s.id)).toEqual([
      '1parte',
      '2parte',
      'intervalo-fim-jogo',
      'prolongamento-1parte',
      'intervalo-prolongamento',
      'prolongamento-2parte',
    ])
  })

  it('prolongamento: as 2 pausas ficam marcadas como intervalo, as 2 partes não', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase({ permiteProlongamento: true }))
    expect(segmentos.find((s) => s.id === 'intervalo-fim-jogo')?.intervalo).toBe(true)
    expect(segmentos.find((s) => s.id === 'intervalo-prolongamento')?.intervalo).toBe(true)
    expect(segmentos.find((s) => s.id === 'prolongamento-1parte')?.intervalo).toBeUndefined()
    expect(segmentos.find((s) => s.id === 'prolongamento-2parte')?.intervalo).toBeUndefined()
  })

  it('prolongamento: as 2 partes têm 15 minutos, as 2 pausas não têm duração fixa', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase({ permiteProlongamento: true }))
    expect(segmentos.find((s) => s.id === 'prolongamento-1parte')?.duracaoMin).toBe(15)
    expect(segmentos.find((s) => s.id === 'prolongamento-2parte')?.duracaoMin).toBe(15)
    expect(segmentos.find((s) => s.id === 'intervalo-fim-jogo')?.duracaoMin).toBeUndefined()
    expect(segmentos.find((s) => s.id === 'intervalo-prolongamento')?.duracaoMin).toBeUndefined()
  })

  it('passa a flag "intervalo" dos períodos do desporto para os segmentos do jogo', () => {
    const desportoComIntervalo: Desporto = {
      ...desportoFutebol,
      estruturaTempo: {
        periodos: [
          { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
          { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
          { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
        ],
      },
    }
    const segmentos = segmentosJogo(desportoComIntervalo, competicaoBase())
    expect(segmentos.find((s) => s.id === 'intervalo')?.intervalo).toBe(true)
    expect(segmentos.find((s) => s.id === '1parte')?.intervalo).toBeUndefined()
  })
})

describe('proximoNumeroAnexo', () => {
  it('sem anexos ainda: começa em 1', () => {
    expect(proximoNumeroAnexo([])).toBe(1)
  })

  it('ignora etiquetas que não sejam "Anexo N" (ex.: nomeadas pelo delegado em Documentos do jogo)', () => {
    expect(proximoNumeroAnexo(['Equipa visitada', 'Comprovativo'])).toBe(1)
  })

  it('avança a partir do maior número já usado, mesmo vindo de blocos diferentes (Contexto da nuvem + Validações)', () => {
    expect(proximoNumeroAnexo(['Anexo 1', 'Anexo 2'])).toBe(3)
  })

  it('nunca reutiliza um número, mesmo que o anexo com esse número tenha sido eliminado entretanto', () => {
    // "Anexo 1" e "Anexo 2" já foram apagados, só "Anexo 3" continua a existir — o próximo é 4, não 1.
    expect(proximoNumeroAnexo(['Anexo 3'])).toBe(4)
  })
})

describe('placarDosEventos', () => {
  function golo(equipa: 'visitada' | 'visitante'): Evento {
    return { id: crypto.randomUUID(), jogoId: 'j1', tempo: '10:00', periodo: '1parte', tipo: 'golo', equipa, criadoEm: '2026-08-19T10:00:00.000Z' }
  }

  it('sem eventos: 0 - 0', () => {
    expect(placarDosEventos([])).toEqual({ visitada: 0, visitante: 0 })
  })

  it('conta só os eventos de golo, por equipa — ignora cartões/substituições', () => {
    const eventos: Evento[] = [
      golo('visitada'),
      golo('visitada'),
      golo('visitante'),
      { id: 'c1', jogoId: 'j1', tempo: '20:00', periodo: '1parte', tipo: 'cartao-amarelo', equipa: 'visitante', criadoEm: '2026-08-19T10:20:00.000Z' },
    ]
    expect(placarDosEventos(eventos)).toEqual({ visitada: 2, visitante: 1 })
  })
})

describe('ehSegmentoDeProlongamento', () => {
  it('só as 2 partes de jogo do prolongamento, nunca as pausas à volta nem os pênaltis', () => {
    expect(ehSegmentoDeProlongamento('prolongamento-1parte')).toBe(true)
    expect(ehSegmentoDeProlongamento('prolongamento-2parte')).toBe(true)
    expect(ehSegmentoDeProlongamento('intervalo-fim-jogo')).toBe(false)
    expect(ehSegmentoDeProlongamento('intervalo-prolongamento')).toBe(false)
    expect(ehSegmentoDeProlongamento('penaltis')).toBe(false)
    expect(ehSegmentoDeProlongamento('2parte')).toBe(false)
    expect(ehSegmentoDeProlongamento(undefined)).toBe(false)
  })
})

describe('contagemSubstituicoes', () => {
  const segmentos: SegmentoJogo[] = [
    { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
    { id: 'intervalo', etiqueta: 'Intervalo', duracaoMin: 15, intervalo: true },
    { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
  ]

  function substituicao(equipa: 'visitada' | 'visitante', periodo: string, tempo: string): Evento {
    return { id: crypto.randomUUID(), jogoId: 'j1', tempo, periodo, tipo: 'substituicao', equipa, criadoEm: '2026-08-19T10:00:00.000Z' }
  }

  it('sem substituições: 0 de 5, 0 paragens de 3', () => {
    expect(contagemSubstituicoes([], 'visitada', segmentos, false, false)).toEqual({
      substituicoes: 0,
      maxSubstituicoes: 5,
      paragens: 0,
      maxParagens: 3,
    })
  })

  it('ignora eventos de outra equipa ou de outro tipo', () => {
    const eventos = [substituicao('visitante', '1parte', "20'"), { ...substituicao('visitada', '1parte', "20'"), tipo: 'cartao-amarelo' }]
    expect(contagemSubstituicoes(eventos, 'visitada', segmentos, false, false).substituicoes).toBe(0)
  })

  it('várias substituições da mesma equipa no mesmo minuto contam só 1 paragem', () => {
    const eventos = [substituicao('visitada', '2parte', "60'"), substituicao('visitada', '2parte', "60'"), substituicao('visitada', '2parte', "60'")]
    const contagem = contagemSubstituicoes(eventos, 'visitada', segmentos, false, false)
    expect(contagem.substituicoes).toBe(3)
    expect(contagem.paragens).toBe(1)
  })

  it('substituições em minutos diferentes contam paragens diferentes', () => {
    const eventos = [substituicao('visitada', '2parte', "60'"), substituicao('visitada', '2parte', "75'")]
    expect(contagemSubstituicoes(eventos, 'visitada', segmentos, false, false).paragens).toBe(2)
  })

  it('substituição feita no intervalo conta para o total mas nunca para as paragens', () => {
    const eventos = [substituicao('visitada', 'intervalo', "45'"), substituicao('visitada', 'intervalo', "45'"), substituicao('visitada', '2parte', "50'")]
    const contagem = contagemSubstituicoes(eventos, 'visitada', segmentos, false, false)
    expect(contagem.substituicoes).toBe(3)
    expect(contagem.paragens).toBe(1) // só a de "50'", na 2.ª parte — as 2 do intervalo não queimam paragem
  })

  it('as duas equipas a substituir no mesmo minuto: cada uma soma a sua própria paragem', () => {
    const eventos = [substituicao('visitada', '2parte', "60'"), substituicao('visitante', '2parte', "60'")]
    expect(contagemSubstituicoes(eventos, 'visitada', segmentos, false, false).paragens).toBe(1)
    expect(contagemSubstituicoes(eventos, 'visitante', segmentos, false, false).paragens).toBe(1)
  })

  it('chegou ao prolongamento: mais 1 substituição e mais 1 paragem', () => {
    expect(contagemSubstituicoes([], 'visitada', segmentos, true, false)).toEqual({
      substituicoes: 0,
      maxSubstituicoes: 6,
      paragens: 0,
      maxParagens: 4,
    })
  })

  it('lesão grave na cabeça: mais 1 substituição e mais 1 paragem, independente de ter chegado ao prolongamento', () => {
    expect(contagemSubstituicoes([], 'visitada', segmentos, false, true)).toEqual({
      substituicoes: 0,
      maxSubstituicoes: 6,
      paragens: 0,
      maxParagens: 4,
    })
  })

  it('prolongamento + lesão grave na cabeça juntos: somam-se os dois', () => {
    expect(contagemSubstituicoes([], 'visitada', segmentos, true, true)).toEqual({
      substituicoes: 0,
      maxSubstituicoes: 7,
      paragens: 0,
      maxParagens: 5,
    })
  })
})
