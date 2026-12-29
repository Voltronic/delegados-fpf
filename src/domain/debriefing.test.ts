import { describe, expect, it } from 'vitest'
import {
  atribuirOrdemSequencialDebriefing,
  itensAutomaticosDebriefing,
  ordenarPorEstadoDebriefing,
  type ContextoItensDebriefing,
  type EstadoItemDebriefing,
} from './debriefing'
import type { Campo, ValorCampo } from './campo'
import type { PontoValidar, RegistoBoj, Verificacao } from './jogo'

function baseContexto(overrides: Partial<ContextoItensDebriefing> = {}): ContextoItensDebriefing {
  return {
    bibliotecaCampos: [],
    valoresCampos: [],
    verificacoes: [],
    catalogoVerificacoes: [],
    pontosValidar: [],
    registosBoj: [],
    ...overrides,
  }
}

describe('itensAutomaticosDebriefing', () => {
  it('inclui todos os registos do BOJ, prefixando os de anomalia', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Falta água no balneário', anomalia: true, momento: 'pre', fotos: [] },
      { id: 'r2', jogoId: 'j1', descricao: 'Relvado em bom estado', anomalia: false, momento: 'pre', fotos: [] },
    ]
    const itens = itensAutomaticosDebriefing(baseContexto({ registosBoj }))
    expect(itens).toEqual([
      { id: 'registoBoj:r1', origem: 'registoBoj', texto: 'Anomalia: Falta água no balneário' },
      { id: 'registoBoj:r2', origem: 'registoBoj', texto: 'Relvado em bom estado' },
    ])
  })

  it('inclui só verificações com anomalia, nunca ok/n.a.', () => {
    const verificacoes: Verificacao[] = [
      { id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Buraco na área', fotos: [] },
      { id: 'v2', jogoId: 'j1', item: 'balizas', estado: 'ok', fotos: [] },
      { id: 'v3', jogoId: 'j1', item: 'redes', estado: 'na', fotos: [] },
    ]
    const catalogoVerificacoes = [{ id: 'relvado', etiqueta: 'Relvado' }]
    const itens = itensAutomaticosDebriefing(baseContexto({ verificacoes, catalogoVerificacoes }))
    expect(itens).toEqual([{ id: 'verificacao:v1', origem: 'verificacao', texto: 'Relvado: Buraco na área' }])
  })

  it('inclui validações "não resolvido"/"agravou-se", nunca "resolvido" nem por resolver', () => {
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Iluminação fraca', origem: 'cloud-fpf', desfecho: 'mantem-se' },
      { id: 'p2', jogoId: 'j1', descricao: 'Som do estádio', origem: 'cloud-fpf', desfecho: 'agravou-se' },
      { id: 'p3', jogoId: 'j1', descricao: 'Sinalética', origem: 'cloud-fpf', desfecho: 'resolvido' },
      { id: 'p4', jogoId: 'j1', descricao: 'Ainda por avaliar', origem: 'cloud-fpf' },
    ]
    const itens = itensAutomaticosDebriefing(baseContexto({ pontosValidar }))
    expect(itens).toEqual([
      { id: 'pontoValidar:p1', origem: 'pontoValidar', texto: 'Iluminação fraca (Não resolvido)' },
      { id: 'pontoValidar:p2', origem: 'pontoValidar', texto: 'Som do estádio (Agravou-se)' },
    ])
  })

  it('inclui um campo "entregue-com-texto" só quando "não entregue", nunca "entregue"', () => {
    const bibliotecaCampos: Campo[] = [{ id: 'lineups', etiqueta: 'Lineups entregues', tipo: 'entregue-com-texto' }]
    const valoresCampos: ValorCampo[] = [
      { id: 'vc1', jogoId: 'j1', campoId: 'lineups', estado: 'preenchido', valor: { estado: 'nao-entregue', motivo: 'Sem sinal' } },
    ]
    const itens = itensAutomaticosDebriefing(baseContexto({ bibliotecaCampos, valoresCampos }))
    expect(itens).toEqual([{ id: 'campo:vc1', origem: 'campo', texto: 'Lineups entregues: Não entregue — Sem sinal' }])

    const valoresPositivos: ValorCampo[] = [
      { id: 'vc2', jogoId: 'j1', campoId: 'lineups', estado: 'preenchido', valor: { estado: 'entregue', motivo: null } },
    ]
    expect(itensAutomaticosDebriefing(baseContexto({ bibliotecaCampos, valoresCampos: valoresPositivos }))).toEqual([])
  })

  it('inclui confirmações de pós-jogo "problema"/"não ocorreu" (lista-repetível), nunca "conforme"', () => {
    const bibliotecaCampos: Campo[] = [{ id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel', confirmacaoPos: true }]
    const valoresCampos: ValorCampo[] = [
      {
        id: 'vc1',
        jogoId: 'j1',
        campoId: 'acoes-clube',
        estado: 'preenchido',
        valor: ['Sorteio de camisola', 'Homenagem'],
        confirmacoesAcoes: {
          'Sorteio de camisola': { estado: 'problema', nota: 'Não houve tempo' },
          Homenagem: { estado: 'conforme' },
        },
      },
    ]
    const itens = itensAutomaticosDebriefing(baseContexto({ bibliotecaCampos, valoresCampos }))
    expect(itens).toEqual([
      {
        id: 'confirmacaoPos:vc1:Sorteio de camisola',
        origem: 'confirmacaoPos',
        texto: 'Ações do clube — Sorteio de camisola: Problema — Não houve tempo',
      },
    ])
  })

  it('inclui confirmação composta "não ocorreu", nunca "conforme"', () => {
    const bibliotecaCampos: Campo[] = [{ id: 'antidopagem', etiqueta: 'Controlo Antidopagem', tipo: 'sim-nao-com-jogadores', confirmacaoPos: true }]
    const valoresCampos: ValorCampo[] = [
      {
        id: 'vc1',
        jogoId: 'j1',
        campoId: 'antidopagem',
        estado: 'preenchido',
        valor: { estado: 'sim', jogadorVisitada1: 'A', jogadorVisitada2: 'B', jogadorVisitante1: 'C', jogadorVisitante2: 'D' },
        confirmacaoComposta: { estado: 'nao-ocorreu' },
      },
    ]
    const itens = itensAutomaticosDebriefing(baseContexto({ bibliotecaCampos, valoresCampos }))
    expect(itens).toEqual([{ id: 'confirmacaoPos:vc1:composta', origem: 'confirmacaoPos', texto: 'Controlo Antidopagem: Não ocorreu' }])
  })
})

describe('ordenarPorEstadoDebriefing', () => {
  it('mantém a ordem natural quando nenhum item tem `ordem` própria', () => {
    const itens = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(ordenarPorEstadoDebriefing(itens, (i) => i.id, [])).toEqual(itens)
  })

  it('ordena pela `ordem` persistida, deixando os sem `ordem` no fim, pela ordem natural entre si', () => {
    const itens = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    const estados: EstadoItemDebriefing[] = [
      { id: 'j1:c', jogoId: 'j1', itemId: 'c', ordem: 0 },
      { id: 'j1:a', jogoId: 'j1', itemId: 'a', ordem: 1 },
    ]
    expect(ordenarPorEstadoDebriefing(itens, (i) => i.id, estados)).toEqual([{ id: 'c' }, { id: 'a' }, { id: 'b' }, { id: 'd' }])
  })
})

describe('atribuirOrdemSequencialDebriefing', () => {
  it('atribui um índice sequencial a cada id, pela ordem recebida', () => {
    expect(atribuirOrdemSequencialDebriefing(['x', 'y', 'z'])).toEqual([
      { itemId: 'x', ordem: 0 },
      { itemId: 'y', ordem: 1 },
      { itemId: 'z', ordem: 2 },
    ])
  })
})
