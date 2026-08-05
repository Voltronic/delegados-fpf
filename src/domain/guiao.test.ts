import { describe, expect, it } from 'vitest'
import { atribuirIdsSlides, textoPessoa } from './guiao'
import type { Guiao, Slide } from './guiao'
import type { Campo, ValorCampo } from './campo'
import type { CondicaoJogo } from './jogo'

function slide(parcial: Partial<Slide>): Slide {
  return { ordem: 1, tema: 'Tema', bullets: [], campos: [], ...parcial }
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
})
