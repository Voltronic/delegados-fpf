import { describe, expect, it } from 'vitest'
import { atribuirOrdemSequencial, ordenarDocumentos } from './documento'

describe('ordenarDocumentos', () => {
  it('sem ordem definida: cai para criadoEm decrescente (mais recente primeiro)', () => {
    const documentos = [
      { id: 'a', criadoEm: '2026-01-01T00:00:00.000Z' },
      { id: 'b', criadoEm: '2026-03-01T00:00:00.000Z' },
      { id: 'c', criadoEm: '2026-02-01T00:00:00.000Z' },
    ]
    expect(ordenarDocumentos(documentos).map((d) => d.id)).toEqual(['b', 'c', 'a'])
  })

  it('com ordem definida: usa ordem crescente, ignora criadoEm', () => {
    const documentos = [
      { id: 'a', criadoEm: '2026-03-01T00:00:00.000Z', ordem: 2 },
      { id: 'b', criadoEm: '2026-01-01T00:00:00.000Z', ordem: 0 },
      { id: 'c', criadoEm: '2026-02-01T00:00:00.000Z', ordem: 1 },
    ]
    expect(ordenarDocumentos(documentos).map((d) => d.id)).toEqual(['b', 'c', 'a'])
  })

  it('mistura: documentos com ordem ficam sempre antes dos sem ordem', () => {
    const documentos = [
      { id: 'semOrdem', criadoEm: '2026-05-01T00:00:00.000Z' },
      { id: 'comOrdem', criadoEm: '2026-01-01T00:00:00.000Z', ordem: 0 },
    ]
    expect(ordenarDocumentos(documentos).map((d) => d.id)).toEqual(['comOrdem', 'semOrdem'])
  })
})

describe('atribuirOrdemSequencial', () => {
  it('atribui ordem crescente pela posição na lista dada', () => {
    const lista = [{ id: 'b' }, { id: 'c' }, { id: 'a' }]
    expect(atribuirOrdemSequencial(lista)).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'c', ordem: 1 },
      { id: 'a', ordem: 2 },
    ])
  })

  it('lista vazia: devolve lista vazia', () => {
    expect(atribuirOrdemSequencial([])).toEqual([])
  })
})
