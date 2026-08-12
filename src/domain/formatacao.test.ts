import { describe, expect, it } from 'vitest'
import { correspondePesquisa, formatarAssuntoEmail, formatarData, formatarHora, formatarMomentoOcorrencia, formatarNumeroJogoInput } from './formatacao'

describe('formatarNumeroJogoInput', () => {
  it('insere os pontos nas posições certas (3-2-3-1) à medida que se escreve', () => {
    expect(formatarNumeroJogoInput('0')).toBe('0')
    expect(formatarNumeroJogoInput('018')).toBe('018')
    expect(formatarNumeroJogoInput('0182')).toBe('018.2')
    expect(formatarNumeroJogoInput('01801')).toBe('018.01')
    expect(formatarNumeroJogoInput('018010')).toBe('018.01.0')
    expect(formatarNumeroJogoInput('018010331')).toBe('018.01.033.1')
  })

  it('ignora tudo o que não seja dígito', () => {
    expect(formatarNumeroJogoInput('018.01.033.1')).toBe('018.01.033.1')
    expect(formatarNumeroJogoInput('abc018def01')).toBe('018.01')
  })

  it('nunca ultrapassa os 9 dígitos totais', () => {
    expect(formatarNumeroJogoInput('01801033199999')).toBe('018.01.033.1')
  })

  it('string vazia dá string vazia', () => {
    expect(formatarNumeroJogoInput('')).toBe('')
  })
})

describe('formatarData / formatarHora', () => {
  it('separam data e hora — nunca a mesma string duplicada nos dois (cabeçalho do BOJ)', () => {
    expect(formatarData('2026-08-15T18:30:00.000Z')).toBe('15/08/2026')
    expect(formatarHora('2026-08-15T18:30:00.000Z')).toBe('19:30')
  })

  it('string vazia dá string vazia nos dois', () => {
    expect(formatarData('')).toBe('')
    expect(formatarHora('')).toBe('')
  })
})

describe('correspondePesquisa', () => {
  const campos = ['Liga BPI', 'Nº 2', 'Jornada 4', 'Porto', 'Braga', '03/08/2026, 19:00', 'Estádio do Dragão', 'Reunião']

  it('termo vazio corresponde sempre', () => {
    expect(correspondePesquisa('', campos)).toBe(true)
    expect(correspondePesquisa('   ', campos)).toBe(true)
  })

  it('encontra por qualquer campo, não só o primeiro', () => {
    expect(correspondePesquisa('Braga', campos)).toBe(true)
    expect(correspondePesquisa('Dragão', campos)).toBe(true)
    expect(correspondePesquisa('Reunião', campos)).toBe(true)
  })

  it('ignora maiúsculas/minúsculas e acentos', () => {
    expect(correspondePesquisa('braga', campos)).toBe(true)
    expect(correspondePesquisa('DRAGAO', campos)).toBe(true)
    expect(correspondePesquisa('estadio', campos)).toBe(true)
  })

  it('não corresponde a texto ausente de todos os campos', () => {
    expect(correspondePesquisa('Benfica', campos)).toBe(false)
  })

  it('ignora campos nulos/indefinidos na lista', () => {
    expect(correspondePesquisa('Porto', ['Porto', null, undefined])).toBe(true)
  })
})

describe('formatarMomentoOcorrencia', () => {
  it('"pre"/"pos" mostram sempre o rótulo fixo, independentemente do tempo guardado', () => {
    expect(formatarMomentoOcorrencia('pre', '')).toBe('Antes do jogo')
    expect(formatarMomentoOcorrencia('pos', '23:45')).toBe('Após o jogo')
  })

  it('"jogo" mostra o tempo guardado, não o rótulo do botão', () => {
    expect(formatarMomentoOcorrencia('jogo', '23:45')).toBe('23:45')
  })

  it('"jogo" sem tempo guardado cai no rótulo genérico', () => {
    expect(formatarMomentoOcorrencia('jogo', '')).toBe('Tempo atual')
  })

  it('sem momento definido, mostra só o tempo (dados antigos/defensivo)', () => {
    expect(formatarMomentoOcorrencia(undefined, '23:45')).toBe('23:45')
  })
})

describe('formatarAssuntoEmail', () => {
  it('junta competição, tipo e as duas equipas no modelo pedido', () => {
    expect(formatarAssuntoEmail('Liga 3 Placard', 'LINEUP INICIAL', 'Sporting', 'Benfica')).toBe(
      'Liga 3 Placard | LINEUP INICIAL | Sporting X Benfica',
    )
  })

  it('funciona também para o lineup final, com o mesmo modelo, só o tipo muda', () => {
    expect(formatarAssuntoEmail('Liga 3 Placard', 'LINEUP FINAL', 'Sporting', 'Benfica')).toBe(
      'Liga 3 Placard | LINEUP FINAL | Sporting X Benfica',
    )
  })
})
