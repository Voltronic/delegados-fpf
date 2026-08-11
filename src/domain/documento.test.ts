import { describe, expect, it } from 'vitest'
import { moverDocumentoOrdem, ordenarDocumentos } from './documento'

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

describe('moverDocumentoOrdem', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('move para cima: troca com o anterior e reatribui ordem sequencial a todos', () => {
    expect(moverDocumentoOrdem(lista, 'b', 'cima')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
      { id: 'c', ordem: 2 },
    ])
  })

  it('move para baixo: troca com o seguinte e reatribui ordem sequencial a todos', () => {
    expect(moverDocumentoOrdem(lista, 'b', 'baixo')).toEqual([
      { id: 'a', ordem: 0 },
      { id: 'c', ordem: 1 },
      { id: 'b', ordem: 2 },
    ])
  })

  it('já no topo: não pode mover para cima', () => {
    expect(moverDocumentoOrdem(lista, 'a', 'cima')).toBeNull()
  })

  it('já no fundo: não pode mover para baixo', () => {
    expect(moverDocumentoOrdem(lista, 'c', 'baixo')).toBeNull()
  })

  it('id desconhecido: devolve null', () => {
    expect(moverDocumentoOrdem(lista, 'inexistente', 'cima')).toBeNull()
  })
})
