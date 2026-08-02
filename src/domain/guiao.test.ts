import { describe, expect, it } from 'vitest'
import { atribuirIdsSlides } from './guiao'
import type { Slide } from './guiao'

function slide(parcial: Partial<Slide>): Slide {
  return { ordem: 1, tema: 'Tema', bullets: [], campos: [], ...parcial }
}

describe('atribuirIdsSlides', () => {
  it('mantém o id de um slide que já o tem', () => {
    const resultado = atribuirIdsSlides([slide({ id: 'forca-policial', tema: 'Segurança' })])
    expect(resultado[0]!.id).toBe('forca-policial')
  })

  it('gera um id a partir do tema para um slide sem id', () => {
    const resultado = atribuirIdsSlides([slide({ tema: 'Dados do jogo' })])
    expect(resultado[0]!.id).toBe('dados-do-jogo')
  })

  it('desambigua temas repetidos entre si', () => {
    const resultado = atribuirIdsSlides([slide({ tema: 'Segurança' }), slide({ tema: 'Segurança' })])
    expect(resultado.map((s) => s.id)).toEqual(['seguranca', 'seguranca-2'])
  })

  it('desambigua um tema novo que colide com um id já existente', () => {
    const resultado = atribuirIdsSlides([
      slide({ id: 'seguranca', tema: 'Outra coisa' }),
      slide({ tema: 'Segurança' }),
    ])
    expect(resultado.map((s) => s.id)).toEqual(['seguranca', 'seguranca-2'])
  })
})
