import { describe, expect, it } from 'vitest'
import { inserirNoCursor } from './inserirTexto'

describe('inserirNoCursor', () => {
  it('sem posição (nunca tocado): acrescenta sempre no fim, com quebra de linha', () => {
    const resultado = inserirNoCursor('Já havia isto', 'Novo', null)
    expect(resultado.texto).toBe('Já havia isto\nNovo')
    expect(resultado.posicaoCursor).toBe(resultado.texto.length)
  })

  it('sem posição e texto vazio: só o texto novo, sem quebra de linha a mais', () => {
    const resultado = inserirNoCursor('', 'Novo', null)
    expect(resultado.texto).toBe('Novo')
    expect(resultado.posicaoCursor).toBe(4)
  })

  it('cursor no fim do texto: mesmo resultado que acrescentar no fim', () => {
    const texto = 'Já havia isto'
    const resultado = inserirNoCursor(texto, 'Novo', { inicio: texto.length, fim: texto.length })
    expect(resultado.texto).toBe('Já havia isto\nNovo')
    expect(resultado.posicaoCursor).toBe(resultado.texto.length)
  })

  it('cursor no início do texto: insere antes, com quebra de linha a separar do que já lá estava', () => {
    const resultado = inserirNoCursor('Já havia isto', 'Novo', { inicio: 0, fim: 0 })
    expect(resultado.texto).toBe('Novo\nJá havia isto')
    expect(resultado.posicaoCursor).toBe('Novo'.length)
  })

  it('cursor a meio de duas linhas: insere entre as duas, sem juntar tudo numa linha só', () => {
    const texto = 'Primeira linha\nSegunda linha'
    const posicaoEntreLinhas = 'Primeira linha\n'.length
    const resultado = inserirNoCursor(texto, 'Nova linha', { inicio: posicaoEntreLinhas, fim: posicaoEntreLinhas })
    expect(resultado.texto).toBe('Primeira linha\nNova linha\nSegunda linha')
    expect(resultado.posicaoCursor).toBe('Primeira linha\nNova linha'.length)
  })

  it('seleção (início ≠ fim): o texto selecionado é substituído, não só inserido a meio dele', () => {
    const texto = 'Antes SELECIONADO depois'
    const inicio = texto.indexOf('SELECIONADO')
    const fim = inicio + 'SELECIONADO'.length
    const resultado = inserirNoCursor(texto, 'Novo', { inicio, fim })
    expect(resultado.texto).toBe('Antes Novo depois')
    expect(resultado.posicaoCursor).toBe('Antes Novo'.length)
  })

  it('texto vazio com posição {0,0}: só o texto novo, sem quebras de linha a mais', () => {
    const resultado = inserirNoCursor('', 'Novo', { inicio: 0, fim: 0 })
    expect(resultado.texto).toBe('Novo')
    expect(resultado.posicaoCursor).toBe(4)
  })

  it('cursor logo a seguir a uma quebra de linha já existente: não duplica a quebra', () => {
    const texto = 'Primeira linha\n'
    const resultado = inserirNoCursor(texto, 'Novo', { inicio: texto.length, fim: texto.length })
    expect(resultado.texto).toBe('Primeira linha\nNovo')
    expect(resultado.posicaoCursor).toBe(resultado.texto.length)
  })

  it('duas inserções seguidas sem tocar no texto entre elas: a segunda continua depois da primeira, nunca no início', () => {
    const primeira = inserirNoCursor('', 'Primeiro dado', null)
    const segunda = inserirNoCursor(primeira.texto, 'Segundo dado', { inicio: primeira.posicaoCursor, fim: primeira.posicaoCursor })
    expect(segunda.texto).toBe('Primeiro dado\nSegundo dado')
  })
})
