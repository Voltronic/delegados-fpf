import { describe, expect, it } from 'vitest'
import { faseInicialAoAbrir, moverAnexoOrdem, ordenarAnexos, segmentosJogo, verificacaoCompleta } from './jogo'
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

describe('ordenarAnexos', () => {
  it('sem `ordem` nenhuma, mantém a ordem de chegada (`criadoEm`)', () => {
    const anexos = [
      { id: 'b', ordem: undefined, criadoEm: '2026-08-15T10:01:00.000Z' },
      { id: 'a', ordem: undefined, criadoEm: '2026-08-15T10:00:00.000Z' },
    ]
    expect(ordenarAnexos(anexos).map((a) => a.id)).toEqual(['a', 'b'])
  })

  it('com `ordem` definida, ordena por ela, mais baixo primeiro', () => {
    const anexos = [
      { id: 'a', ordem: 2, criadoEm: '2026-08-15T10:00:00.000Z' },
      { id: 'b', ordem: 0, criadoEm: '2026-08-15T10:01:00.000Z' },
      { id: 'c', ordem: 1, criadoEm: '2026-08-15T10:02:00.000Z' },
    ]
    expect(ordenarAnexos(anexos).map((a) => a.id)).toEqual(['b', 'c', 'a'])
  })

  it('mistura: quem já tem `ordem` vem sempre antes de quem nunca foi reordenado', () => {
    const anexos = [
      { id: 'sem-ordem', ordem: undefined, criadoEm: '2026-08-15T09:00:00.000Z' },
      { id: 'com-ordem', ordem: 0, criadoEm: '2026-08-15T11:00:00.000Z' },
    ]
    expect(ordenarAnexos(anexos).map((a) => a.id)).toEqual(['com-ordem', 'sem-ordem'])
  })
})

describe('moverAnexoOrdem', () => {
  const ordenados = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('mover para cima troca com o anterior, atribui ordem sequencial a todos', () => {
    expect(moverAnexoOrdem(ordenados, 'b', 'cima')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
      { id: 'c', ordem: 2 },
    ])
  })

  it('mover para baixo troca com o seguinte', () => {
    expect(moverAnexoOrdem(ordenados, 'b', 'baixo')).toEqual([
      { id: 'a', ordem: 0 },
      { id: 'c', ordem: 1 },
      { id: 'b', ordem: 2 },
    ])
  })

  it('já no topo/fundo: null, nunca tenta mover', () => {
    expect(moverAnexoOrdem(ordenados, 'a', 'cima')).toBeNull()
    expect(moverAnexoOrdem(ordenados, 'c', 'baixo')).toBeNull()
  })

  it('id desconhecido: null', () => {
    expect(moverAnexoOrdem(ordenados, 'inexistente', 'cima')).toBeNull()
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
})
