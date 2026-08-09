import { describe, expect, it } from 'vitest'
import { atribuirIdsBullets, atribuirIdsSlides, textoPessoa } from './guiao'
import type { Bullet, Guiao, Slide } from './guiao'
import type { Campo, ValorCampo } from './campo'
import type { CondicaoJogo } from './jogo'

function slide(parcial: Partial<Slide>): Slide {
  return { ordem: 1, tema: 'Tema', bullets: [], campos: [], ...parcial }
}

function bullet(parcial: Partial<Bullet>): Bullet {
  return { texto: 'Texto', ...parcial }
}

describe('atribuirIdsSlides', () => {
  it('mantém o id de um slide que já o tem', () => {
    const resultado = atribuirIdsSlides([slide({ id: 'forca-policial', tema: 'Segurança' })])
    expect(resultado[0]!.id).toBe('forca-policial')
  })

  it('gera um id a partir do tema para um slide sem id', () => {
    const resultado = atribuirIdsSlides([slide({ tema: 'Dados do jogo' })])
    expect(resultado[0]!.id).toBe('dados-do-jogo')
  })

  it('desambigua temas repetidos entre si', () => {
    const resultado = atribuirIdsSlides([slide({ tema: 'Segurança' }), slide({ tema: 'Segurança' })])
    expect(resultado.map((s) => s.id)).toEqual(['seguranca', 'seguranca-2'])
  })

  it('desambigua um tema novo que colide com um id já existente', () => {
    const resultado = atribuirIdsSlides([
      slide({ id: 'seguranca', tema: 'Outra coisa' }),
      slide({ tema: 'Segurança' }),
    ])
    expect(resultado.map((s) => s.id)).toEqual(['seguranca', 'seguranca-2'])
  })
})

describe('atribuirIdsBullets', () => {
  it('mantém o id de um bullet que já o tem', () => {
    const resultado = atribuirIdsBullets([slide({ bullets: [bullet({ id: 'ja-tem-id', texto: 'Outra coisa' })] })])
    expect(resultado[0]!.bullets[0]!.id).toBe('ja-tem-id')
  })

  it('gera um id a partir do texto para um bullet sem id', () => {
    const resultado = atribuirIdsBullets([slide({ bullets: [bullet({ texto: 'Relembrar comportamento linear' })] })])
    expect(resultado[0]!.bullets[0]!.id).toBe('relembrar-comportamento-linear')
  })

  it('desambigua textos repetidos, mesmo em slides diferentes — únicos em todo o guião', () => {
    const resultado = atribuirIdsBullets([
      slide({ tema: 'A', bullets: [bullet({ texto: 'Confirmar' })] }),
      slide({ tema: 'B', bullets: [bullet({ texto: 'Confirmar' })] }),
    ])
    expect(resultado.flatMap((s) => s.bullets.map((b) => b.id))).toEqual(['confirmar', 'confirmar-2'])
  })

  it('não mexe no texto nem noutros campos do bullet, só acrescenta o id', () => {
    const resultado = atribuirIdsBullets([slide({ bullets: [bullet({ texto: 'Rega', descricao: 'Confirmar' })] })])
    expect(resultado[0]!.bullets[0]).toMatchObject({ texto: 'Rega', descricao: 'Confirmar', id: 'rega' })
  })
})

describe('textoPessoa', () => {
  const campoResponsavel: Campo = {
    id: 'responsavel',
    etiqueta: 'Responsável',
    tipo: 'presenca',
    condicao: { id: 'emergencia-externa', quando: 'sim' },
  }
  const slideEmergencia = slide({
    tema: 'Emergência Médica',
    campos: [{ campoRef: 'responsavel', condicao: { id: 'emergencia-externa', quando: 'sim' } }],
    pessoa: { etiqueta: 'Nome / responsável', campoOrigem: 'responsavel', textoQuandoNao: 'Garantido pelas equipas médicas dos clubes' },
  })
  const guiao: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [slideEmergencia] }

  it('sem campoOrigem, mostra a etiqueta simples', () => {
    const s = slide({ pessoa: { etiqueta: 'Nome do árbitro' } })
    const g: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [s] }
    expect(textoPessoa(g, s, [], [], [], 'Visitada', 'Visitante')).toBe('Nome do árbitro')
  })

  it('com nome capturado e condição a sim, mostra o nome em vez da etiqueta', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'responsavel', valor: true, nome: 'Ana Silva', estado: 'preenchido' }]
    const condicoes: CondicaoJogo[] = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'sim' }]
    expect(textoPessoa(guiao, slideEmergencia, [campoResponsavel], valores, condicoes, 'Visitada', 'Visitante')).toBe('Ana Silva')
  })

  it('com condição indeterminada, mostra o nome já capturado (nunca esconde em silêncio)', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'responsavel', valor: true, nome: 'Ana Silva', estado: 'preenchido' }]
    expect(textoPessoa(guiao, slideEmergencia, [campoResponsavel], valores, [], 'Visitada', 'Visitante')).toBe('Ana Silva')
  })

  it('com condição a não, ignora o nome já capturado e usa textoQuandoNao', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'responsavel', valor: true, nome: 'Ana Silva', estado: 'preenchido' }]
    const condicoes: CondicaoJogo[] = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'nao' }]
    expect(textoPessoa(guiao, slideEmergencia, [campoResponsavel], valores, condicoes, 'Visitada', 'Visitante')).toBe(
      'Garantido pelas equipas médicas dos clubes',
    )
  })

  it('com condição a não e sem textoQuandoNao, cai na etiqueta por omissão', () => {
    const s = slide({
      campos: [{ campoRef: 'responsavel', condicao: { id: 'emergencia-externa', quando: 'sim' } }],
      pessoa: { etiqueta: 'Nome do comandante', campoOrigem: 'responsavel' },
    })
    const g: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [s] }
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'responsavel', valor: true, nome: 'Ana Silva', estado: 'preenchido' }]
    const condicoes: CondicaoJogo[] = [{ id: 'cj1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'nao' }]
    expect(textoPessoa(g, s, [campoResponsavel], valores, condicoes, 'Visitada', 'Visitante')).toBe('Nome do comandante')
  })

  it('nome por-equipa é prefixado com o nome da equipa', () => {
    const campoPorEquipa: Campo = { id: 'diretor', etiqueta: 'Diretor', tipo: 'presenca', ambito: 'por-equipa' }
    const s = slide({ campos: [{ campoRef: 'diretor' }], pessoa: { etiqueta: 'Nome', campoOrigem: 'diretor' } })
    const g: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [s] }
    const valores: ValorCampo[] = [
      { id: 'v1', jogoId: 'j1', campoId: 'diretor', equipa: 'visitada', valor: true, nome: 'Ana', estado: 'preenchido' },
    ]
    expect(textoPessoa(g, s, [campoPorEquipa], valores, [], 'Porto', 'Braga')).toBe('Porto: Ana')
  })

  describe('camposOrigem (vários campos combinados)', () => {
    const campoArbitro: Campo = { id: 'arbitro', etiqueta: 'Árbitro / Associação', tipo: 'presenca' }
    const campoQuartoArbitro: Campo = { id: 'quarto-arbitro', etiqueta: '4.º árbitro', tipo: 'presenca' }
    const s = slide({
      campos: [{ campoRef: 'arbitro' }, { campoRef: 'quarto-arbitro' }],
      pessoa: { etiqueta: 'Nome do árbitro', camposOrigem: ['arbitro', 'quarto-arbitro'] },
    })
    const g: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [s] }

    it('sem nenhum presente, cai na etiqueta por omissão', () => {
      expect(textoPessoa(g, s, [campoArbitro, campoQuartoArbitro], [], [], 'Visitada', 'Visitante')).toBe('Nome do árbitro')
    })

    it('só o árbitro presente, mostra só o nome dele', () => {
      const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'arbitro', valor: true, nome: 'Carlos Silva', estado: 'preenchido' }]
      expect(textoPessoa(g, s, [campoArbitro, campoQuartoArbitro], valores, [], 'Visitada', 'Visitante')).toBe('Carlos Silva')
    })

    it('árbitro e 4.º árbitro presentes, junta os dois nomes', () => {
      const valores: ValorCampo[] = [
        { id: 'v1', jogoId: 'j1', campoId: 'arbitro', valor: true, nome: 'Carlos Silva', estado: 'preenchido' },
        { id: 'v2', jogoId: 'j1', campoId: 'quarto-arbitro', valor: true, nome: 'Rui Costa', estado: 'preenchido' },
      ]
      expect(textoPessoa(g, s, [campoArbitro, campoQuartoArbitro], valores, [], 'Visitada', 'Visitante')).toBe('Carlos Silva · Rui Costa')
    })

    it('4.º árbitro marcado Ausente não entra, mesmo com nome já escrito antes', () => {
      const valores: ValorCampo[] = [
        { id: 'v1', jogoId: 'j1', campoId: 'arbitro', valor: true, nome: 'Carlos Silva', estado: 'preenchido' },
        { id: 'v2', jogoId: 'j1', campoId: 'quarto-arbitro', valor: false, nome: 'Rui Costa', estado: 'preenchido' },
      ]
      expect(textoPessoa(g, s, [campoArbitro, campoQuartoArbitro], valores, [], 'Visitada', 'Visitante')).toBe('Carlos Silva')
    })
  })
})
