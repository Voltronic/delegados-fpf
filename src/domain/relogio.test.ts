import { describe, expect, it } from 'vitest'
import { formatarMinuto, minutoDecorrido, minutoDerivado } from './relogio'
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
