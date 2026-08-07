import { describe, expect, it } from 'vitest'
import { compararVersaoEsquema } from './versaoEsquema'

describe('compararVersaoEsquema', () => {
  it('ficheiro mais recente que a app: recusar', () => {
    expect(compararVersaoEsquema(2, 1)).toBe('recusar')
  })

  it('mesma versão: importar', () => {
    expect(compararVersaoEsquema(1, 1)).toBe('importar')
  })

  it('ficheiro mais antigo que a app: migrar', () => {
    expect(compararVersaoEsquema(1, 2)).toBe('migrar')
  })

  it('usa VERSAO_ESQUEMA_ATUAL por omissão quando a versão da app não é indicada', () => {
    expect(compararVersaoEsquema(1)).toBe('importar')
  })
})
