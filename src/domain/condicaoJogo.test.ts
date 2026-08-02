import { describe, expect, it } from 'vitest'
import { avaliarCondicao } from './condicaoJogo'

describe('avaliarCondicao', () => {
  it('sem referência, o item existe sempre', () => {
    expect(avaliarCondicao(undefined, [])).toBe('sempre')
  })

  it('sem registo da condição, o estado é sempre indeterminado — nunca "não"', () => {
    expect(avaliarCondicao({ id: 'var', quando: 'sim' }, [])).toBe('indeterminado')
    expect(avaliarCondicao({ id: 'var', quando: 'nao' }, [])).toBe('indeterminado')
  })

  it('condição a sim ativa itens que pedem "sim" e desativa os que pedem "não"', () => {
    const condicoes = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'var', estado: 'sim' as const }]
    expect(avaliarCondicao({ id: 'var', quando: 'sim' }, condicoes)).toBe('sim')
    expect(avaliarCondicao({ id: 'var', quando: 'nao' }, condicoes)).toBe('nao')
  })

  it('condição a não ativa itens que pedem "não" e desativa os que pedem "sim"', () => {
    const condicoes = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'var', estado: 'nao' as const }]
    expect(avaliarCondicao({ id: 'var', quando: 'sim' }, condicoes)).toBe('nao')
    expect(avaliarCondicao({ id: 'var', quando: 'nao' }, condicoes)).toBe('sim')
  })

  it('condição indeterminada mantém-se indeterminada nos dois sentidos', () => {
    const condicoes = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'var', estado: 'indeterminado' as const }]
    expect(avaliarCondicao({ id: 'var', quando: 'sim' }, condicoes)).toBe('indeterminado')
    expect(avaliarCondicao({ id: 'var', quando: 'nao' }, condicoes)).toBe('indeterminado')
  })

  it('condição por equipa (2 registos): basta uma equipa a "sim" para ativar', () => {
    const condicoes = [
      { id: 'cj1', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'nao' as const, equipa: 'visitada' as const },
      { id: 'cj2', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'sim' as const, equipa: 'visitante' as const },
    ]
    expect(avaliarCondicao({ id: 'diretor-imprensa', quando: 'sim' }, condicoes)).toBe('sim')
  })

  it('condição por equipa: só "não" quando ambas as equipas são "não"', () => {
    const condicoes = [
      { id: 'cj1', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'nao' as const, equipa: 'visitada' as const },
      { id: 'cj2', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'nao' as const, equipa: 'visitante' as const },
    ]
    expect(avaliarCondicao({ id: 'diretor-imprensa', quando: 'sim' }, condicoes)).toBe('nao')
    expect(avaliarCondicao({ id: 'diretor-imprensa', quando: 'nao' }, condicoes)).toBe('sim')
  })

  it('condição por equipa: uma equipa "não" e outra por confirmar mantém-se indeterminada', () => {
    const condicoes = [
      { id: 'cj1', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'nao' as const, equipa: 'visitada' as const },
      { id: 'cj2', jogoId: 'j1', condicaoId: 'diretor-imprensa', estado: 'indeterminado' as const, equipa: 'visitante' as const },
    ]
    expect(avaliarCondicao({ id: 'diretor-imprensa', quando: 'sim' }, condicoes)).toBe('indeterminado')
  })
})
