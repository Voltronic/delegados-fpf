import { describe, expect, it } from 'vitest'
import { preencherModelo } from './preencherModelo'

describe('preencherModelo', () => {
  it('substitui uma chave simples', () => {
    expect(preencherModelo('Aos {{tempo}} da {{parte}}', { tempo: '23:10', parte: '1.ª parte' })).toBe('Aos 23:10 da 1.ª parte')
  })

  it('substitui a mesma chave repetida em vários sítios', () => {
    expect(preencherModelo('{{equipa}} contra {{equipa}}', { equipa: 'Visitada' })).toBe('Visitada contra Visitada')
  })

  it('sem chaves nenhumas no template: devolve o texto tal como está', () => {
    expect(preencherModelo('Texto sem placeholders.', { tempo: '23:10' })).toBe('Texto sem placeholders.')
  })

  it('chave em falta em `valores`: mantém o {{placeholder}} visível, não apaga em silêncio', () => {
    expect(preencherModelo('Aos {{tempo}} da {{parte}}', { tempo: '23:10' })).toBe('Aos 23:10 da {{parte}}')
  })

  it('chave com underscore no nome', () => {
    expect(preencherModelo('{{lista_expressoes}}', { lista_expressoes: '- Expressão 1;' })).toBe('- Expressão 1;')
  })

  it('valor vazio substitui na mesma (string vazia é um valor válido, não "em falta")', () => {
    expect(preencherModelo('Nome: {{nome}}.', { nome: '' })).toBe('Nome: .')
  })
})
