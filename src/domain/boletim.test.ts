import { describe, expect, it } from 'vitest'
import { numerarBloco, seccaoPorId, seccoesFolha, type ConfiguracaoBoj } from './boletim'
import bojSeedBruto from '../../seed/boletim-organizacao-jogo.json'

// Confirma que o seed atual respeita a forma de `ConfiguracaoBoj` — falha a compilar (não só a
// correr) se o JSON e os tipos desalinharem.
const bojSeed = bojSeedBruto as ConfiguracaoBoj

describe('seccaoPorId', () => {
  it('encontra uma secção de topo pelo id', () => {
    expect(seccaoPorId(bojSeed, 'informacoes-gerais')?.titulo).toBe('Informações Gerais')
  })

  it('id inexistente: devolve undefined', () => {
    expect(seccaoPorId(bojSeed, 'nao-existe')).toBeUndefined()
  })
})

describe('seccoesFolha', () => {
  it('achata as subsecções de organizacao/organizacao-comercial, mantendo as outras secções tal como estão', () => {
    const folhas = seccoesFolha(bojSeed)
    const ids = folhas.map((s) => s.id)

    // As duas secções com subseccoes não aparecem elas próprias — só as suas subsecções.
    expect(ids).not.toContain('organizacao')
    expect(ids).not.toContain('organizacao-comercial')
    expect(ids).toContain('preparacao-jogo')
    expect(ids).toContain('organizacao-imprensa')
    expect(ids).toContain('marcas-concorrentes')
    expect(ids).toContain('publicidade-competicoes')

    // Secções sem subseccoes continuam presentes tal como estavam.
    expect(ids).toContain('informacoes-gerais')
    expect(ids).toContain('condicoes-relvado')
    expect(ids).toContain('condicoes-estadio')
    expect(ids).toContain('apoio-medico')
    expect(ids).toContain('organizacao-seguranca')
  })

  it('mantém a ordem: subsecções entram na posição da secção-mãe', () => {
    const ids = seccoesFolha(bojSeed).map((s) => s.id)
    const indiceInformacoesGerais = ids.indexOf('informacoes-gerais')
    const indiceApoioMedico = ids.indexOf('apoio-medico')
    const indicePreparacaoJogo = ids.indexOf('preparacao-jogo')
    const indiceOrganizacaoSeguranca = ids.indexOf('organizacao-seguranca')
    expect(indiceInformacoesGerais).toBeLessThan(indiceApoioMedico)
    expect(indiceApoioMedico).toBeLessThan(indicePreparacaoJogo)
    expect(indicePreparacaoJogo).toBeLessThan(indiceOrganizacaoSeguranca)
  })
})

describe('numerarBloco', () => {
  it('numera cada linha a começar em 1', () => {
    expect(numerarBloco('Primeira\nSegunda\nTerceira')).toBe('1. Primeira\n2. Segunda\n3. Terceira')
  })

  it('ignora linhas em branco, sem lhes atribuir número nem deixar buracos na numeração', () => {
    expect(numerarBloco('Primeira\n\nSegunda')).toBe('1. Primeira\n2. Segunda')
  })

  it('texto vazio: devolve vazio', () => {
    expect(numerarBloco('')).toBe('')
  })

  it('recomeça sempre em 1 — nunca corrida ao longo de vários blocos (cada chamada é independente)', () => {
    expect(numerarBloco('Só esta')).toBe('1. Só esta')
    expect(numerarBloco('Outra vez a primeira\nE a segunda')).toBe('1. Outra vez a primeira\n2. E a segunda')
  })
})
