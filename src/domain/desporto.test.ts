import { describe, expect, it } from 'vitest'
import { aplicavelACompeticao, etiquetaResolvidaVerificacao, normalizarIdsNovos } from './desporto'
import type { ItemVerificacao } from './desporto'
import type { CondicaoJogo } from './jogo'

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

describe('etiquetaResolvidaVerificacao', () => {
  const item: ItemVerificacao = {
    id: 'apanha-bolas',
    etiqueta: 'Equipa de apanha-bolas presente e com coletes',
    etiquetaAlternativa: {
      condicao: { id: 'protocolo-multibolas', quando: 'sim' },
      etiqueta: 'Equipa de apanha-bolas presente e com coletes (protocolo multibolas)',
    },
  }

  it('usa a etiqueta normal sem condicoesJogo nenhuma (indeterminado)', () => {
    expect(etiquetaResolvidaVerificacao(item, [])).toBe('Equipa de apanha-bolas presente e com coletes')
  })

  it('usa a etiqueta normal quando a condição resolve "não"', () => {
    const condicoesJogo: CondicaoJogo[] = [{ id: '1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'nao' }]
    expect(etiquetaResolvidaVerificacao(item, condicoesJogo)).toBe('Equipa de apanha-bolas presente e com coletes')
  })

  it('usa a etiqueta alternativa quando a condição resolve "sim"', () => {
    const condicoesJogo: CondicaoJogo[] = [{ id: '1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }]
    expect(etiquetaResolvidaVerificacao(item, condicoesJogo)).toBe(
      'Equipa de apanha-bolas presente e com coletes (protocolo multibolas)',
    )
  })

  it('sem etiquetaAlternativa definida, ignora condicoesJogo por completo', () => {
    const semAlternativa: ItemVerificacao = { id: 'x', etiqueta: 'Item normal' }
    const condicoesJogo: CondicaoJogo[] = [{ id: '1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }]
    expect(etiquetaResolvidaVerificacao(semAlternativa, condicoesJogo)).toBe('Item normal')
  })
})

describe('aplicavelACompeticao', () => {
  it('sem `competicoes` definido, aplica-se a qualquer competição', () => {
    const item: ItemVerificacao = { id: 'relvado', etiqueta: 'Relvado' }
    expect(aplicavelACompeticao(item, 'liga-bpi')).toBe(true)
    expect(aplicavelACompeticao(item, 'liga-3-placard')).toBe(true)
  })

  it('com `competicoes` definido, só se aplica às competições listadas', () => {
    const item: ItemVerificacao = { id: 'peanha', etiqueta: 'Existência de peanha', competicoes: ['liga-3-placard'] }
    expect(aplicavelACompeticao(item, 'liga-3-placard')).toBe(true)
    expect(aplicavelACompeticao(item, 'liga-bpi')).toBe(false)
  })
})
