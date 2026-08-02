import { describe, expect, it } from 'vitest'
import { normalizarIdsNovos } from './desporto'

const slugificar = (texto: string) => texto.toLowerCase().trim().replace(/\s+/g, '-')

describe('normalizarIdsNovos', () => {
  it('mantém o id de itens já existentes, mesmo que a etiqueta mude', () => {
    const resultado = normalizarIdsNovos(
      [{ id: 'relvado', etiqueta: 'Estado do relvado' }],
      new Set(['relvado']),
      slugificar,
    )
    expect(resultado).toEqual([{ id: 'relvado', etiqueta: 'Estado do relvado' }])
  })

  it('deriva o id de um item novo a partir da etiqueta', () => {
    const resultado = normalizarIdsNovos(
      [{ id: 'temp-1', etiqueta: 'Balizas' }],
      new Set(),
      slugificar,
    )
    expect(resultado).toEqual([{ id: 'balizas', etiqueta: 'Balizas' }])
  })

  it('desambigua ids novos que colidem entre si', () => {
    const resultado = normalizarIdsNovos(
      [
        { id: 'temp-1', etiqueta: 'Zona técnica' },
        { id: 'temp-2', etiqueta: 'Zona Técnica' },
      ],
      new Set(),
      slugificar,
    )
    expect(resultado.map((i) => i.id)).toEqual(['zona-técnica', 'zona-técnica-2'])
  })

  it('desambigua um id novo que colide com um id já existente', () => {
    const resultado = normalizarIdsNovos(
      [
        { id: 'relvado', etiqueta: 'Relvado' },
        { id: 'temp-1', etiqueta: 'Relvado' },
      ],
      new Set(['relvado']),
      slugificar,
    )
    expect(resultado.map((i) => i.id)).toEqual(['relvado', 'relvado-2'])
  })
})
