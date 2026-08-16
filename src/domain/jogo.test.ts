import { describe, expect, it } from 'vitest'
import { faseInicialAoAbrir, proximoNumeroAnexo, segmentosJogo, verificacaoCompleta } from './jogo'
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
    expect(segmentos.map((s) => s.id)).toEqual(['1parte', '2parte', 'prolongamento', 'penaltis'])
  })

  it('só prolongamento permitido, sem pênaltis', () => {
    const segmentos = segmentosJogo(desportoFutebol, competicaoBase({ permiteProlongamento: true }))
    expect(segmentos.map((s) => s.id)).toEqual(['1parte', '2parte', 'prolongamento'])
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
