import { describe, expect, it } from 'vitest'
import { resolverCampoObrigatorio, nomesCapturados, valoresIniciaisDoJogo, type Campo, type ValorCampo } from './campo'
import type { CampoObrigatorioCompeticao } from './competicao'
import type { Guiao } from './guiao'

const biblioteca: Campo[] = [
  { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao', descricao: 'Descrição base' },
]

describe('resolverCampoObrigatorio', () => {
  it('devolve null quando o campoRef não existe na biblioteca', () => {
    const ref: CampoObrigatorioCompeticao = { campoRef: 'inexistente', momento: 'pre' }
    expect(resolverCampoObrigatorio(ref, biblioteca)).toBeNull()
  })

  it('usa os valores base quando não há override', () => {
    const ref: CampoObrigatorioCompeticao = { campoRef: 'mvp', momento: 'pos' }
    const resolvido = resolverCampoObrigatorio(ref, biblioteca)
    expect(resolvido).toMatchObject({ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao', descricao: 'Descrição base', momento: 'pos' })
  })

  it('o override da competição vence quando definido', () => {
    const ref: CampoObrigatorioCompeticao = {
      campoRef: 'mvp',
      momento: 'pos',
      obrigatorio: true,
      descricao: 'Descrição específica desta competição',
    }
    const resolvido = resolverCampoObrigatorio(ref, biblioteca)
    expect(resolvido).toMatchObject({
      etiqueta: 'MVP atribuído',
      obrigatorio: true,
      descricao: 'Descrição específica desta competição',
    })
  })
})

describe('nomesCapturados', () => {
  const campoUnico: Campo = { id: 'diretor-campo', etiqueta: 'Diretor de Campo', tipo: 'presenca', capturaNome: true }
  const campoPorEquipa: Campo = { id: 'diretor-imprensa', etiqueta: 'Diretor de Imprensa', tipo: 'presenca', ambito: 'por-equipa', capturaNome: true }

  it('campo sem ambito: devolve um único nome, sem equipa', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'João Silva', estado: 'preenchido' }]
    expect(nomesCapturados(campoUnico, valores)).toEqual([{ nome: 'João Silva' }])
  })

  it('campo sem ambito: sem nome gravado, devolve lista vazia', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, estado: 'preenchido' }]
    expect(nomesCapturados(campoUnico, valores)).toEqual([])
  })

  it('campo por equipa: devolve um nome por equipa que tiver', () => {
    const valores: ValorCampo[] = [
      { id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'João', estado: 'preenchido' },
      { id: 'v2', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitante', valor: true, nome: 'Maria', estado: 'preenchido' },
    ]
    expect(nomesCapturados(campoPorEquipa, valores)).toEqual([
      { equipa: 'visitada', nome: 'João' },
      { equipa: 'visitante', nome: 'Maria' },
    ])
  })

  it('campo por equipa: só uma equipa presente, devolve só essa', () => {
    const valores: ValorCampo[] = [
      { id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'João', estado: 'preenchido' },
    ]
    expect(nomesCapturados(campoPorEquipa, valores)).toEqual([{ equipa: 'visitada', nome: 'João' }])
  })
})

describe('valoresIniciaisDoJogo', () => {
  const dados = {
    numero: '123.45.678.9',
    dataHora: '2026-08-01T15:41:00.000Z',
    estadio: 'Estádio José Alvalade',
    competicao: 'Liga 3',
    jornada: '5',
    equipaVisitada: 'Sporting',
    equipaVisitante: 'Benfica',
  }

  it('preenche só os campos com preenchimentoAutomatico, com o dado certo do jogo', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Dados do jogo',
          bullets: [],
          campos: [
            { id: 'codigo', etiqueta: 'Código', tipo: 'texto', preenchimentoAutomatico: 'numero' },
            { id: 'data-hora', etiqueta: 'Data/Hora', tipo: 'texto', preenchimentoAutomatico: 'dataHora' },
            { id: 'local', etiqueta: 'Local', tipo: 'texto', preenchimentoAutomatico: 'estadio' },
            { id: 'competicao', etiqueta: 'Competição', tipo: 'texto', preenchimentoAutomatico: 'competicao' },
            { id: 'jornada', etiqueta: 'Jornada', tipo: 'texto', preenchimentoAutomatico: 'jornada' },
            { id: 'visitado', etiqueta: 'Visitado', tipo: 'texto', preenchimentoAutomatico: 'equipaVisitada' },
            { id: 'visitante', etiqueta: 'Visitante', tipo: 'texto', preenchimentoAutomatico: 'equipaVisitante' },
            { id: 'assistencia', etiqueta: 'Assistência', tipo: 'texto' },
          ],
        },
      ],
    }
    const valores = valoresIniciaisDoJogo(guiao, dados)
    expect(valores).toEqual([
      { campoId: 'codigo', valor: '123.45.678.9' },
      { campoId: 'data-hora', valor: expect.any(String) },
      { campoId: 'local', valor: 'Estádio José Alvalade' },
      { campoId: 'competicao', valor: 'Liga 3' },
      { campoId: 'jornada', valor: '5' },
      { campoId: 'visitado', valor: 'Sporting' },
      { campoId: 'visitante', valor: 'Benfica' },
    ])
  })

  it('sem nenhum campo com preenchimentoAutomatico, devolve lista vazia', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ id: 'codigo', etiqueta: 'Código', tipo: 'texto' }] }],
    }
    expect(valoresIniciaisDoJogo(guiao, dados)).toEqual([])
  })
})
