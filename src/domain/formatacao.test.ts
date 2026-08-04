import { describe, expect, it } from 'vitest'
import { formatarNumeroJogoInput } from './formatacao'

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
