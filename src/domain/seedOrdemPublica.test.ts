import { describe, expect, it } from 'vitest'
import camposSeed from '../../seed/campos.json'
import destaquesSeed from '../../seed/destaques-bullet.json'
import guiaoFutebol from '../../seed/guiao-futebol.json'
import guiaoFutsal from '../../seed/guiao-futsal.json'
import guiaoPraia from '../../seed/guiao-futebol-praia.json'
import bojSeed from '../../seed/boletim-organizacao-jogo.json'
import roSeed from '../../seed/relatorio-ocorrencias.json'
import { atribuirIdsBullets, type Guiao } from './guiao'

const CAMPO_ID = 'ordem-publica-destino-arbitragem'

const guioes = [
  { id: 'guiao-futebol', seed: guiaoFutebol, descricao: 'Centro do terreno ou acesso aos balneários?' },
  { id: 'guiao-futsal', seed: guiaoFutsal, descricao: 'Centro do terreno ou entrada para balneários?' },
  { id: 'guiao-futebol-praia', seed: guiaoPraia, descricao: 'Centro do terreno ou entrada para balneários?' },
]

describe('pergunta de ordem pública no slide da Força Policial', () => {
  it('o campo existe na biblioteca, como texto livre', () => {
    const campo = camposSeed.campos.find((c) => c.id === CAMPO_ID)
    expect(campo).toBeDefined()
    expect(campo?.tipo).toBe('texto')
  })

  for (const { id, seed, descricao } of guioes) {
    it(`${id}: o campo está logo a seguir ao Policiamento e o bullet associado mantém o texto antigo por omissão`, () => {
      const slides = atribuirIdsBullets(seed.slides as unknown as Guiao['slides'])
      const slide = slides.find((s) => s.campos.some((c) => c.campoRef === 'policiamento-obrigatorio'))!
      const refs = slide.campos.map((c) => c.campoRef)
      expect(refs[refs.indexOf('policiamento-obrigatorio') + 1]).toBe(CAMPO_ID)

      const bullet = slide.bullets.find((b) => b.textoQuandoPreenchido?.campoId === CAMPO_ID)!
      expect(bullet.texto).toBe('Alteração de ordem pública, equipa de arbitragem?')
      expect(bullet.descricao).toBe(descricao)

      const destaque = destaquesSeed.destaques.find((d) => d.guiaoId === id && d.campoId === CAMPO_ID)
      expect(destaque?.bulletId).toBe(bullet.id)
    })
  }

  it('não é usado no BOJ nem no RO', () => {
    expect(JSON.stringify(bojSeed)).not.toContain(CAMPO_ID)
    expect(JSON.stringify(roSeed)).not.toContain(CAMPO_ID)
  })
})
