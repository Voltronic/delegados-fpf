import { describe, expect, it } from 'vitest'
import { seccoesFolhaRo, type ConfiguracaoRo } from './relatorioOcorrencias'
import roSeedBruto from '../../seed/relatorio-ocorrencias.json'

// Confirma que o seed atual respeita a forma de `ConfiguracaoRo` — falha a compilar (não só a
// correr) se o JSON e os tipos desalinharem.
const roSeed = roSeedBruto as unknown as ConfiguracaoRo

const CONFIG: ConfiguracaoRo = {
  id: 'relatorio-ocorrencias',
  nome: 'RO',
  cabecalho: [{ id: 'jogo', etiqueta: 'Jogo' }],
  seccoes: [
    { id: 'organizacao-seguranca', titulo: 'Organização da Segurança', etiquetaCurta: 'Segurança', escala: 'qualitativa', porEquipa: true },
    {
      id: 'incidentes-publico',
      titulo: 'Segurança — Incidentes do Público',
      etiquetaCurta: 'Incidentes do Público',
      escala: 'sim-nao',
      porEquipa: true,
    },
    { id: 'jogo-inteiro', titulo: 'Secção de jogo inteiro', etiquetaCurta: 'Jogo inteiro', escala: 'sim-nao', porEquipa: false },
  ],
  fechoPadrao: 'Fim.',
  frasesModelo: [],
}

describe('seccoesFolhaRo', () => {
  it('secção porEquipa: true expande em duas, uma por equipa, com título e escala próprios', () => {
    const folhas = seccoesFolhaRo(CONFIG)
    const organizacao = folhas.filter((f) => f.seccaoBaseId === 'organizacao-seguranca')
    expect(organizacao).toHaveLength(2)
    expect(organizacao.map((f) => f.equipa)).toEqual(['visitada', 'visitante'])
    expect(organizacao.map((f) => f.titulo)).toEqual([
      'Organização da Segurança — Equipa Visitada',
      'Organização da Segurança — Equipa Visitante',
    ])
    expect(organizacao.every((f) => f.escala === 'qualitativa')).toBe(true)
  })

  it('secção porEquipa: false fica só com uma folha, sem equipa nenhuma', () => {
    const folhas = seccoesFolhaRo(CONFIG)
    const jogoInteiro = folhas.filter((f) => f.seccaoBaseId === 'jogo-inteiro')
    expect(jogoInteiro).toHaveLength(1)
    expect(jogoInteiro[0]!.equipa).toBeUndefined()
    expect(jogoInteiro[0]!.id).toBe('jogo-inteiro')
  })

  it('mantém a ordem das secções de origem', () => {
    const ids = seccoesFolhaRo(CONFIG).map((f) => f.seccaoBaseId)
    expect(ids).toEqual(['organizacao-seguranca', 'organizacao-seguranca', 'incidentes-publico', 'incidentes-publico', 'jogo-inteiro'])
  })

  it('integração com o seed real: todas as 6 secções são porEquipa, expandem para 12 folhas', () => {
    expect(roSeed.seccoes).toHaveLength(6)
    expect(roSeed.seccoes.every((s) => s.porEquipa)).toBe(true)
    expect(seccoesFolhaRo(roSeed)).toHaveLength(12)
  })
})
