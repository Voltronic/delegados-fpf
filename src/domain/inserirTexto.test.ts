import { describe, expect, it } from 'vitest'
import { inserirNoCursor } from './inserirTexto'

describe('inserirNoCursor', () => {
  it('sem posição (nunca tocado): acrescenta sempre no fim, com quebra de linha', () => {
    expect(inserirNoCursor('Já havia isto', 'Novo', null)).toBe('Já havia isto\nNovo')
  })

  it('sem posição e texto vazio: só o texto novo, sem quebra de linha a mais', () => {
    expect(inserirNoCursor('', 'Novo', null)).toBe('Novo')
  })

  it('cursor no fim do texto: mesmo resultado que acrescentar no fim', () => {
    const texto = 'Já havia isto'
    expect(inserirNoCursor(texto, 'Novo', { inicio: texto.length, fim: texto.length })).toBe('Já havia isto\nNovo')
  })

  it('cursor no início do texto: insere antes, com quebra de linha a separar do que já lá estava', () => {
    expect(inserirNoCursor('Já havia isto', 'Novo', { inicio: 0, fim: 0 })).toBe('Novo\nJá havia isto')
  })

  it('cursor a meio de duas linhas: insere entre as duas, sem juntar tudo numa linha só', () => {
    const texto = 'Primeira linha\nSegunda linha'
    const posicaoEntreLinhas = 'Primeira linha\n'.length
    expect(inserirNoCursor(texto, 'Nova linha', { inicio: posicaoEntreLinhas, fim: posicaoEntreLinhas })).toBe(
      'Primeira linha\nNova linha\nSegunda linha',
    )
  })

  it('seleção (início ≠ fim): o texto selecionado é substituído, não só inserido a meio dele', () => {
    const texto = 'Antes SELECIONADO depois'
    const inicio = texto.indexOf('SELECIONADO')
    const fim = inicio + 'SELECIONADO'.length
    expect(inserirNoCursor(texto, 'Novo', { inicio, fim })).toBe('Antes Novo depois')
  })

  it('texto vazio com posição {0,0}: só o texto novo, sem quebras de linha a mais', () => {
    expect(inserirNoCursor('', 'Novo', { inicio: 0, fim: 0 })).toBe('Novo')
  })

  it('cursor logo a seguir a uma quebra de linha já existente: não duplica a quebra', () => {
    const texto = 'Primeira linha\n'
    expect(inserirNoCursor(texto, 'Novo', { inicio: texto.length, fim: texto.length })).toBe('Primeira linha\nNovo')
  })
})
