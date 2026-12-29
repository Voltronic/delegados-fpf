import { describe, expect, it } from 'vitest'
import {
  resolverCampo,
  nomesCapturados,
  podeMarcarNaoAplicavel,
  resumoValorCampo,
  textosEditaveisApresentacao,
  textosEntradasLista,
  valoresIniciaisDoJogo,
  valoresSugeridosParaJogo,
  rotuloNaoAplicavel,
  valorComEstado,
  valorTemConteudo,
  valorVazio,
  type Campo,
  type ReferenciaCampo,
  type ValorCampo,
  type ValorMvp,
  type ValorPerfilEquipa,
} from './campo'
import type { Guiao } from './guiao'

const biblioteca: Campo[] = [
  { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao', descricao: 'Descrição base' },
]

describe('resolverCampo', () => {
  it('devolve null quando o campoRef não existe na biblioteca', () => {
    const ref: ReferenciaCampo = { campoRef: 'inexistente', momento: 'pre' }
    expect(resolverCampo(ref, biblioteca)).toBeNull()
  })

  it('usa os valores base quando não há override', () => {
    const ref: ReferenciaCampo = { campoRef: 'mvp', momento: 'pos' }
    const resolvido = resolverCampo(ref, biblioteca)
    expect(resolvido).toMatchObject({ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao', descricao: 'Descrição base', momento: 'pos' })
  })

  it('o override do sítio de utilização vence quando definido', () => {
    const ref: ReferenciaCampo = {
      campoRef: 'mvp',
      momento: 'pos',
      obrigatorio: true,
      descricao: 'Descrição específica deste sítio',
    }
    const resolvido = resolverCampo(ref, biblioteca)
    expect(resolvido).toMatchObject({
      etiqueta: 'MVP atribuído',
      obrigatorio: true,
      descricao: 'Descrição específica deste sítio',
    })
  })

  it('sem momento no override, mantém o momento da biblioteca', () => {
    const bibliotecaComMomento: Campo[] = [{ id: 'assistencia', etiqueta: 'Assistência', tipo: 'texto', momento: 'jogo' }]
    const ref: ReferenciaCampo = { campoRef: 'assistencia' }
    expect(resolverCampo(ref, bibliotecaComMomento)).toMatchObject({ momento: 'jogo' })
  })

  it('nunca herda universal do campo base, mesmo quando este é universal: true', () => {
    // O `mvp` real (`seed/campos.json`) é `universal: true` para a sua aparição como Procedimento
    // — mas quando resolvido aqui (referenciado por um guião ou por `camposObrigatorios` de
    // competição), é sempre uma aparição à parte, nunca a universal (essa vem só do ciclo próprio
    // de `calcularPendentes` sobre a biblioteca, nunca de `resolverCampo`). Sem isto, `pendentes.ts`
    // classificava "MVP atribuído" como Procedimento em vez de Campo da competição.
    const bibliotecaUniversal: Campo[] = [{ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao', universal: true }]
    const ref: ReferenciaCampo = { campoRef: 'mvp', momento: 'pos' }
    expect(resolverCampo(ref, bibliotecaUniversal)).toMatchObject({ universal: false })
  })
})

describe('nomesCapturados', () => {
  const campoUnico: Campo = { id: 'diretor-campo', etiqueta: 'Diretor de Campo', tipo: 'presenca' }
  const campoPorEquipa: Campo = { id: 'diretor-imprensa', etiqueta: 'Diretor de Imprensa', tipo: 'presenca', ambito: 'por-equipa' }

  it('campo sem ambito: devolve um único nome, sem equipa', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'João Silva', estado: 'preenchido' }]
    expect(nomesCapturados(campoUnico, valores)).toEqual([{ nome: 'João Silva' }])
  })

  it('campo sem ambito: sem nome gravado, devolve lista vazia', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, estado: 'preenchido' }]
    expect(nomesCapturados(campoUnico, valores)).toEqual([])
  })

  it('campo marcado como ausente não aparece, mesmo com nome gravado', () => {
    const valores: ValorCampo[] = [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-campo', valor: false, nome: 'João Silva', estado: 'preenchido' }]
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

  const bibliotecaDadosJogo: Campo[] = [
    { id: 'codigo', etiqueta: 'Código', tipo: 'texto', preenchimentoAutomatico: 'numero' },
    { id: 'data-hora', etiqueta: 'Data/Hora', tipo: 'texto', preenchimentoAutomatico: 'dataHora' },
    { id: 'local', etiqueta: 'Local', tipo: 'texto', preenchimentoAutomatico: 'estadio' },
    { id: 'competicao', etiqueta: 'Competição', tipo: 'texto', preenchimentoAutomatico: 'competicao' },
    { id: 'jornada', etiqueta: 'Jornada', tipo: 'texto', preenchimentoAutomatico: 'jornada' },
    { id: 'visitado', etiqueta: 'Visitado', tipo: 'texto', preenchimentoAutomatico: 'equipaVisitada' },
    { id: 'visitante', etiqueta: 'Visitante', tipo: 'texto', preenchimentoAutomatico: 'equipaVisitante' },
    { id: 'assistencia', etiqueta: 'Assistência', tipo: 'texto' },
  ]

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
            { campoRef: 'codigo' },
            { campoRef: 'data-hora' },
            { campoRef: 'local' },
            { campoRef: 'competicao' },
            { campoRef: 'jornada' },
            { campoRef: 'visitado' },
            { campoRef: 'visitante' },
            { campoRef: 'assistencia' },
          ],
        },
      ],
    }
    const valores = valoresIniciaisDoJogo(guiao, dados, bibliotecaDadosJogo)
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
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'assistencia' }] }],
    }
    expect(valoresIniciaisDoJogo(guiao, dados, bibliotecaDadosJogo)).toEqual([])
  })

  it('campoRef sem correspondência na biblioteca é ignorado, sem rebentar', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'inexistente' }] }],
    }
    expect(valoresIniciaisDoJogo(guiao, dados, bibliotecaDadosJogo)).toEqual([])
  })
})

describe('valorVazio', () => {
  const listaCampo: Campo = { id: 'acoes', etiqueta: 'Ações do clube', tipo: 'lista-repetivel' }
  const rankingCampo: Campo = { id: 'ranking', etiqueta: 'Ranking Puro Futebol', tipo: 'lista-numerica-com-soma' }
  const mvpCampo: Campo = { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp' }
  const mvpVazio: ValorMvp = {
    smsRecebido: null,
    numeroJogador: null,
    nomeJogador: null,
    equipaJogador: null,
    minutoSms: null,
    entregueA: null,
    cerimoniaConforme: null,
  }

  it('lista/lista-numerica: vazia (sem valor, ou array vazio) conta como vazia', () => {
    expect(valorVazio(listaCampo, undefined)).toBe(true)
    expect(valorVazio(listaCampo, [])).toBe(true)
    expect(valorVazio(rankingCampo, [])).toBe(true)
  })

  it('lista/lista-numerica: com pelo menos uma entrada não é vazia', () => {
    expect(valorVazio(listaCampo, ['Ação X'])).toBe(false)
    expect(valorVazio(rankingCampo, ['3'])).toBe(false)
  })

  it('mvp: sem valor ou com os seis campos a null conta como vazio', () => {
    expect(valorVazio(mvpCampo, undefined)).toBe(true)
    expect(valorVazio(mvpCampo, mvpVazio)).toBe(true)
  })

  it('mvp: com pelo menos um campo preenchido não é vazio', () => {
    expect(valorVazio(mvpCampo, { ...mvpVazio, nomeJogador: 'João' })).toBe(false)
  })

  it('outros tipos nunca contam como vazios para este efeito (não têm botão "Não")', () => {
    expect(valorVazio({ id: 'x', etiqueta: 'Texto', tipo: 'texto' }, null)).toBe(false)
  })
})

describe('valorTemConteudo', () => {
  it('presenca: ausente conta como respondido mesmo sem nome; presente exige nome', () => {
    const campo: Campo = { id: 'observador', etiqueta: 'Observador', tipo: 'presenca' }
    expect(valorTemConteudo(campo, { valor: false, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: true, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: true, nome: 'João', estado: 'preenchido' })).toBe(true)
  })

  it('sem valor nenhum, nunca tem conteúdo', () => {
    const campo: Campo = { id: 'x', etiqueta: 'Sim/Não', tipo: 'sim-nao' }
    expect(valorTemConteudo(campo, undefined)).toBe(false)
    expect(valorTemConteudo(campo, { estado: 'preenchido' })).toBe(false)
  })

  it('lista-repetivel-com-momento: conta com pelo menos um texto não vazio, momento nunca exigido', () => {
    const campo: Campo = { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel-com-momento' }
    expect(valorTemConteudo(campo, { valor: [], estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: [{ texto: '', momento: null }], estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: [{ texto: 'Sorteio de camisola', momento: null }], estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: [{ texto: 'Sorteio de camisola', momento: 'antes' }], estado: 'preenchido' })).toBe(true)
  })

  it('combinado-nao-combinado: qualquer uma das duas respostas conta como respondido (sem detalhe a exigir)', () => {
    const campo: Campo = { id: 'combinar-flash', etiqueta: 'Combinar Flash', tipo: 'combinado-nao-combinado' }
    expect(valorTemConteudo(campo, { valor: true, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: false, estado: 'preenchido' })).toBe(true)
  })

  it('sim-nao-com-texto: sim exige texto, não não exige nada', () => {
    const campo: Campo = { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao-com-texto' }
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', texto: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', texto: 'Internet' }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao', texto: null }, estado: 'preenchido' })).toBe(true)
  })

  it('sim-nao-com-numeros-por-parte: sim exige os dois números, não não exige nada', () => {
    const campo: Campo = { id: 'pausas-hidratacao', etiqueta: 'Pausas para hidratação', tipo: 'sim-nao-com-numeros-por-parte' }
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', numero1: null, numero2: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', numero1: 30, numero2: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', numero1: 30, numero2: 75 }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao', numero1: null, numero2: null }, estado: 'preenchido' })).toBe(true)
  })

  it('entregue-com-texto: não entregue exige motivo, entregue não exige nada', () => {
    const campo: Campo = { id: 'pedir-trofeu', etiqueta: 'Pedir troféu', tipo: 'entregue-com-texto' }
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-entregue', motivo: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-entregue', motivo: 'Clube não tinha' }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'entregue', motivo: null }, estado: 'preenchido' })).toBe(true)
  })

  it('sim-nao-com-texto-se-nao: não exige motivo, sim não exige nada', () => {
    const campo: Campo = { id: 'acompanhar-media', etiqueta: 'Acompanhar media', tipo: 'sim-nao-com-texto-se-nao' }
    expect(valorTemConteudo(campo, { valor: { estado: 'nao', motivo: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao', motivo: 'Sem media presente' }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'sim', motivo: null }, estado: 'preenchido' })).toBe(true)
  })

  it('ocorreu-com-texto: não ocorreu exige motivo, ocorreu não exige nada', () => {
    const campo: Campo = { id: 'controlo-disciplina-arbitragem', etiqueta: 'Controlo da disciplina', tipo: 'ocorreu-com-texto' }
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-ocorreu', motivo: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-ocorreu', motivo: 'Equipa de arbitragem indisponível' }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'ocorreu', motivo: null }, estado: 'preenchido' })).toBe(true)
  })

  it('correu-com-texto: com problemas exige motivo, bem não exige nada', () => {
    const campo: Campo = { id: 'como-correu-media', etiqueta: 'Como correu media?', tipo: 'correu-com-texto' }
    expect(valorTemConteudo(campo, { valor: { estado: 'com-problemas', motivo: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'com-problemas', motivo: 'Falta de espaço na zona mista' }, estado: 'preenchido' })).toBe(
      true,
    )
    expect(valorTemConteudo(campo, { valor: { estado: 'bem', motivo: null }, estado: 'preenchido' })).toBe(true)
  })

  it('enviado-com-texto: não enviado exige motivo, enviado não exige nada', () => {
    const campo: Campo = { id: 'enviar-mensagem-matchcenter-intervalo', etiqueta: 'Enviar mensagem', tipo: 'enviado-com-texto' }
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-enviado', motivo: null }, estado: 'preenchido' })).toBe(false)
    expect(valorTemConteudo(campo, { valor: { estado: 'nao-enviado', motivo: 'Falha no matchcenter' }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { estado: 'enviado', motivo: null }, estado: 'preenchido' })).toBe(true)
  })

  it('obtido-com-jogador-treinador: obtido exige os 4 nomes, não obtido não exige nada', () => {
    const campo: Campo = { id: 'flash-interview', etiqueta: 'Flash interview', tipo: 'obtido-com-jogador-treinador' }
    expect(
      valorTemConteudo(campo, {
        valor: { estado: 'obtido', jogadorVisitada: 'A', treinadorVisitada: null, jogadorVisitante: 'C', treinadorVisitante: 'D' },
        estado: 'preenchido',
      }),
    ).toBe(false)
    expect(
      valorTemConteudo(campo, {
        valor: { estado: 'obtido', jogadorVisitada: 'A', treinadorVisitada: 'B', jogadorVisitante: 'C', treinadorVisitante: 'D' },
        estado: 'preenchido',
      }),
    ).toBe(true)
    expect(
      valorTemConteudo(campo, {
        valor: { estado: 'nao-obtido', jogadorVisitada: null, treinadorVisitada: null, jogadorVisitante: null, treinadorVisitante: null },
        estado: 'preenchido',
      }),
    ).toBe(true)
  })

  it('mvp durante o jogo ("Receber SMS do MVP"): não recebido basta por si só; recebido exige os 4 campos, nunca cerimónia', () => {
    const campo: Campo = { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp', momento: 'jogo' }
    const vazio = { numeroJogador: null, nomeJogador: null, equipaJogador: null, minutoSms: null, entregueA: null, cerimoniaConforme: null }
    expect(valorTemConteudo(campo, { valor: { ...vazio, smsRecebido: false }, estado: 'preenchido' })).toBe(true)
    expect(valorTemConteudo(campo, { valor: { ...vazio, smsRecebido: null }, estado: 'preenchido' })).toBe(false)
    expect(
      valorTemConteudo(campo, {
        valor: { smsRecebido: true, numeroJogador: '10', nomeJogador: 'João', equipaJogador: 'visitada', minutoSms: '89', entregueA: null, cerimoniaConforme: null },
        estado: 'preenchido',
      }),
    ).toBe(false)
    expect(
      valorTemConteudo(campo, {
        valor: {
          smsRecebido: true,
          numeroJogador: '10',
          nomeJogador: 'João',
          equipaJogador: 'visitada',
          minutoSms: '89',
          entregueA: 'Presidente',
          cerimoniaConforme: null,
        },
        estado: 'preenchido',
      }),
    ).toBe(true)
  })

  it('mvp no pós-jogo ("MVP atribuído", momento diferente de "jogo"): exige os 4 campos partilhados, nunca a cerimónia — responder durante o jogo já chega para sair dos pendentes de pós-jogo', () => {
    const campo: Campo = { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp', momento: 'pos' }
    expect(
      valorTemConteudo(campo, {
        valor: {
          smsRecebido: true,
          numeroJogador: '10',
          nomeJogador: 'João',
          equipaJogador: 'visitada',
          minutoSms: '89',
          entregueA: 'Presidente',
          cerimoniaConforme: null,
        },
        estado: 'preenchido',
      }),
    ).toBe(true)
    expect(
      valorTemConteudo(campo, {
        valor: {
          smsRecebido: true,
          numeroJogador: '10',
          nomeJogador: null,
          equipaJogador: 'visitada',
          minutoSms: '89',
          entregueA: 'Presidente',
          cerimoniaConforme: true,
        },
        estado: 'preenchido',
      }),
    ).toBe(false)
  })
})

describe('podeMarcarNaoAplicavel', () => {
  it('mvp durante o jogo: nunca mostra — "Não recebido" já cobre esse caso', () => {
    const campo: Campo = { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp', momento: 'jogo' }
    expect(podeMarcarNaoAplicavel(campo, undefined)).toBe(false)
  })

  it('mvp no pós-jogo: mostra normalmente enquanto vazio', () => {
    const campo: Campo = { id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp', momento: 'pos' }
    expect(podeMarcarNaoAplicavel(campo, undefined)).toBe(true)
    expect(
      podeMarcarNaoAplicavel(campo, {
        smsRecebido: null,
        numeroJogador: '10',
        nomeJogador: null,
        equipaJogador: null,
        minutoSms: null,
        entregueA: null,
        cerimoniaConforme: null,
      }),
    ).toBe(false)
  })

  it('tipos fora de TIPOS_COM_NAO_APLICAVEL: nunca mostra', () => {
    const campo: Campo = { id: 'x', etiqueta: 'Sim/Não', tipo: 'sim-nao' }
    expect(podeMarcarNaoAplicavel(campo, undefined)).toBe(false)
  })

  it('sim-reuniao-com-numero: mostra enquanto vazio, deixa de mostrar depois de respondido', () => {
    const campo: Campo = { id: 'countdown-identificacao', etiqueta: 'Minutos para identificação', tipo: 'sim-reuniao-com-numero' }
    expect(podeMarcarNaoAplicavel(campo, undefined)).toBe(true)
    expect(podeMarcarNaoAplicavel(campo, { estado: 'reuniao', numero: null })).toBe(false)
  })
})

describe('resumoValorCampo', () => {
  it('bug real corrigido: tipos compostos (com `.estado`) nunca respondidos (`valor` undefined) mostram "—" em vez de rebentar — ecrã branco ao entrar em modo de apresentação com um destes campos ainda por responder', () => {
    const tipos: Campo['tipo'][] = [
      'sim-nao-mal-usado',
      'sim-nao-com-texto',
      'sim-nao-com-numero',
      'sim-nao-com-numeros-por-parte',
      'policiamento',
      'media-local',
      'sim-nao-com-jogadores',
      'entregue-com-texto',
      'sim-nao-com-texto-se-nao',
      'enviado-com-texto',
      'ocorreu-com-texto',
      'correu-com-texto',
      'obtido-com-jogador-treinador',
    ]
    for (const tipo of tipos) {
      const campo: Campo = { id: 'x', etiqueta: 'X', tipo }
      expect(() => resumoValorCampo(campo, undefined)).not.toThrow()
      expect(resumoValorCampo(campo, undefined)).toBe('—')
    }
  })

  it('sim-nao: "Sim" ou "Não"', () => {
    const campo: Campo = { id: 'x', etiqueta: 'Sim/Não', tipo: 'sim-nao' }
    expect(resumoValorCampo(campo, true)).toBe('Sim')
    expect(resumoValorCampo(campo, false)).toBe('Não')
  })

  it('limpo-sujo: "Limpo" ou "Sujo"', () => {
    const campo: Campo = { id: 'piso', etiqueta: 'Piso', tipo: 'limpo-sujo' }
    expect(resumoValorCampo(campo, true)).toBe('Limpo')
    expect(resumoValorCampo(campo, false)).toBe('Sujo')
  })

  it('presenca: "Presente — <nome>" ou "Ausente"', () => {
    const campo: Campo = { id: 'observador', etiqueta: 'Observador', tipo: 'presenca' }
    expect(resumoValorCampo(campo, true, 'João Silva')).toBe('Presente — João Silva')
    expect(resumoValorCampo(campo, false)).toBe('Ausente')
  })

  it('combinado-nao-combinado: "Combinado" ou "Não combinado"', () => {
    const campo: Campo = { id: 'combinar-flash', etiqueta: 'Combinar Flash', tipo: 'combinado-nao-combinado' }
    expect(resumoValorCampo(campo, true)).toBe('Combinado')
    expect(resumoValorCampo(campo, false)).toBe('Não combinado')
  })

  it('sim-nao-com-texto: "Sim — <texto>" ou "Não"', () => {
    const campo: Campo = { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao-com-texto' }
    expect(resumoValorCampo(campo, { estado: 'sim', texto: 'Internet' })).toBe('Sim — Internet')
    expect(resumoValorCampo(campo, { estado: 'nao', texto: null })).toBe('Não')
  })

  it('sim-reuniao-com-numero: "Sim — <número>" ou "Reunião", "N/A" quando nulo (nao-aplicavel)', () => {
    const campo: Campo = { id: 'countdown-identificacao', etiqueta: 'Minutos para identificação', tipo: 'sim-reuniao-com-numero' }
    expect(resumoValorCampo(campo, { estado: 'sim', numero: 5 })).toBe('Sim — 5')
    expect(resumoValorCampo(campo, { estado: 'reuniao', numero: null })).toBe('Reunião')
    // `null` só acontece com `estado: 'nao-aplicavel'` — bug real corrigido, este era o único tipo
    // de `TIPOS_COM_BOTOES` também em `TIPOS_COM_NAO_APLICAVEL`, sem guard rebentava aqui.
    expect(resumoValorCampo(campo, null)).toBe('N/A')
  })

  it('bug real corrigido: "N/A" (parâmetro `estado`) vence sempre, mesmo com um `valor` antigo não nulo já respondido antes de marcar N/A', () => {
    const campo: Campo = { id: 'countdown-identificacao', etiqueta: 'Minutos para identificação', tipo: 'sim-reuniao-com-numero' }
    // `definirValorCampo` nunca limpa o `valor` ao marcar N/A, só muda o `estado` — sem o parâmetro
    // `estado`, o resumo continuava a mostrar "Sim — 5"/"Reunião" em vez de "N/A" (reportado: "o
    // texto aparece no bullet, deveria desaparecer quando seleciono N/A").
    expect(resumoValorCampo(campo, { estado: 'sim', numero: 5 }, undefined, 'nao-aplicavel')).toBe('N/A')
    expect(resumoValorCampo(campo, { estado: 'reuniao', numero: null }, undefined, 'nao-aplicavel')).toBe('N/A')
  })

  it('sim-nao-com-numeros-por-parte: "Sim — <1.ª parte>/<2.ª parte>" ou "Não"', () => {
    const campo: Campo = { id: 'pausas-hidratacao', etiqueta: 'Pausas para hidratação', tipo: 'sim-nao-com-numeros-por-parte' }
    expect(resumoValorCampo(campo, { estado: 'sim', numero1: 30, numero2: 75 })).toBe('Sim — 30/75')
    expect(resumoValorCampo(campo, { estado: 'nao', numero1: null, numero2: null })).toBe('Não')
  })

  it('policiamento: "Sim — <força>, <n> efetivos" ou "Não"', () => {
    const campo: Campo = { id: 'policiamento-obrigatorio', etiqueta: 'Policiamento', tipo: 'policiamento' }
    expect(resumoValorCampo(campo, { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 })).toBe('Sim — PSP, 12 efetivos')
    expect(resumoValorCampo(campo, { estado: 'nao', forcaPolicial: null, numEfetivos: null })).toBe('Não')
  })

  it('sim-nao-com-jogadores: "Sim — <4 nomes>" ou "Não"', () => {
    const campo: Campo = { id: 'visitas-balneario', etiqueta: 'Visitas ao balneário', tipo: 'sim-nao-com-jogadores' }
    expect(
      resumoValorCampo(campo, {
        estado: 'sim',
        jogadorVisitada1: 'A',
        jogadorVisitada2: 'B',
        jogadorVisitante1: 'C',
        jogadorVisitante2: 'D',
      }),
    ).toBe('Sim — A, B, C, D')
    expect(
      resumoValorCampo(campo, {
        estado: 'nao',
        jogadorVisitada1: null,
        jogadorVisitada2: null,
        jogadorVisitante1: null,
        jogadorVisitante2: null,
      }),
    ).toBe('Não')
  })

  it('entregue-com-texto: "Entregue" ou "Não entregue — <motivo>"', () => {
    const campo: Campo = { id: 'pedir-trofeu', etiqueta: 'Pedir troféu', tipo: 'entregue-com-texto' }
    expect(resumoValorCampo(campo, { estado: 'entregue', motivo: null })).toBe('Entregue')
    expect(resumoValorCampo(campo, { estado: 'nao-entregue', motivo: 'Clube não tinha' })).toBe('Não entregue — Clube não tinha')
  })

  it('sim-nao-com-texto-se-nao: "Sim" ou "Não — <motivo>"', () => {
    const campo: Campo = { id: 'acompanhar-media', etiqueta: 'Acompanhar media', tipo: 'sim-nao-com-texto-se-nao' }
    expect(resumoValorCampo(campo, { estado: 'sim', motivo: null })).toBe('Sim')
    expect(resumoValorCampo(campo, { estado: 'nao', motivo: 'Sem media presente' })).toBe('Não — Sem media presente')
  })

  it('enviado-com-texto: "Enviado" ou "Não enviado — <motivo>"', () => {
    const campo: Campo = { id: 'enviar-mensagem-matchcenter-intervalo', etiqueta: 'Enviar mensagem', tipo: 'enviado-com-texto' }
    expect(resumoValorCampo(campo, { estado: 'enviado', motivo: null })).toBe('Enviado')
    expect(resumoValorCampo(campo, { estado: 'nao-enviado', motivo: 'Falha no matchcenter' })).toBe('Não enviado — Falha no matchcenter')
  })

  it('ocorreu-com-texto: "Ocorreu" ou "Não ocorreu — <motivo>"', () => {
    const campo: Campo = { id: 'controlo-disciplina-arbitragem', etiqueta: 'Controlo da disciplina', tipo: 'ocorreu-com-texto' }
    expect(resumoValorCampo(campo, { estado: 'ocorreu', motivo: null })).toBe('Ocorreu')
    expect(resumoValorCampo(campo, { estado: 'nao-ocorreu', motivo: 'Equipa de arbitragem indisponível' })).toBe(
      'Não ocorreu — Equipa de arbitragem indisponível',
    )
  })

  it('correu-com-texto: "Bem" ou "Com problemas — <motivo>"', () => {
    const campo: Campo = { id: 'como-correu-media', etiqueta: 'Como correu media?', tipo: 'correu-com-texto' }
    expect(resumoValorCampo(campo, { estado: 'bem', motivo: null })).toBe('Bem')
    expect(resumoValorCampo(campo, { estado: 'com-problemas', motivo: 'Falta de espaço na zona mista' })).toBe(
      'Com problemas — Falta de espaço na zona mista',
    )
  })

  it('obtido-com-jogador-treinador: "Obtido — <4 nomes>" ou "Não obtido"', () => {
    const campo: Campo = { id: 'flash-interview', etiqueta: 'Flash interview', tipo: 'obtido-com-jogador-treinador' }
    expect(
      resumoValorCampo(campo, {
        estado: 'obtido',
        jogadorVisitada: 'A',
        treinadorVisitada: 'B',
        jogadorVisitante: 'C',
        treinadorVisitante: 'D',
      }),
    ).toBe('Obtido — A, B, C, D')
    expect(
      resumoValorCampo(campo, {
        estado: 'nao-obtido',
        jogadorVisitada: null,
        treinadorVisitada: null,
        jogadorVisitante: null,
        treinadorVisitante: null,
      }),
    ).toBe('Não obtido')
  })
})

describe('rotuloNaoAplicavel', () => {
  it('mvp: "Não ocorreu"', () => {
    expect(rotuloNaoAplicavel({ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp' })).toBe('Não ocorreu')
  })

  it('lista-numerica-com-soma: "Sem ranking"', () => {
    expect(rotuloNaoAplicavel({ id: 'ranking', etiqueta: 'Ranking Puro Futebol', tipo: 'lista-numerica-com-soma' })).toBe('Sem ranking')
  })

  it('lista-repetivel (e qualquer outro tipo): "Não"', () => {
    expect(rotuloNaoAplicavel({ id: 'acoes', etiqueta: 'Ações do clube', tipo: 'lista-repetivel' })).toBe('Não')
  })

  it('sim-reuniao-com-numero: "N/A"', () => {
    expect(rotuloNaoAplicavel({ id: 'countdown-identificacao', etiqueta: 'Minutos para identificação', tipo: 'sim-reuniao-com-numero' })).toBe('N/A')
  })
})

describe('valorComEstado', () => {
  it('sim-nao e presenca: vira booleano puro', () => {
    const campo: Campo = { id: 'diretor-imprensa', etiqueta: 'Diretor de Comunicação', tipo: 'presenca' }
    expect(valorComEstado(campo, undefined, 'sim')).toBe(true)
    expect(valorComEstado(campo, true, 'nao')).toBe(false)
  })

  it('policiamento: preserva força policial e efetivos já preenchidos', () => {
    const campo: Campo = { id: 'policiamento-obrigatorio', etiqueta: 'Policiamento obrigatório', tipo: 'policiamento' }
    expect(valorComEstado(campo, undefined, 'sim')).toEqual({ estado: 'sim', forcaPolicial: null, numEfetivos: null })
    expect(valorComEstado(campo, { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 }, 'nao')).toEqual({
      estado: 'nao',
      forcaPolicial: 'PSP',
      numEfetivos: 12,
    })
  })

  it('sim-nao-com-texto: preserva o texto já escrito', () => {
    const campo: Campo = { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao-com-texto' }
    expect(valorComEstado(campo, { estado: 'sim', texto: 'Internet' }, 'nao')).toEqual({ estado: 'nao', texto: 'Internet' })
  })

  it('sim-nao-com-numero: preserva o número já escrito', () => {
    const campo: Campo = { id: 'apanha-bolas-min', etiqueta: 'N.º mínimo de apanha-bolas', tipo: 'sim-nao-com-numero' }
    expect(valorComEstado(campo, undefined, 'sim')).toEqual({ estado: 'sim', numero: null })
    expect(valorComEstado(campo, { estado: 'sim', numero: 6 }, 'nao')).toEqual({ estado: 'nao', numero: 6 })
  })

  it('media-local: preserva media e local já escritos', () => {
    const campo: Campo = { id: 'flash-local', etiqueta: 'Media', tipo: 'media-local' }
    expect(valorComEstado(campo, undefined, 'sim')).toEqual({ estado: 'sim', media: null, local: null })
    expect(valorComEstado(campo, { estado: 'sim', media: 'Super Flash', local: 'Sala de imprensa' }, 'nao')).toEqual({
      estado: 'nao',
      media: 'Super Flash',
      local: 'Sala de imprensa',
    })
  })

  it('sim-nao-com-numeros-por-parte: preserva os dois números já escritos — sem valor prévio, sem os 30/75 por omissão (só o widget de InputValorCampo os aplica)', () => {
    const campo: Campo = { id: 'pausas-hidratacao', etiqueta: 'Pausas para hidratação', tipo: 'sim-nao-com-numeros-por-parte' }
    expect(valorComEstado(campo, undefined, 'sim')).toEqual({ estado: 'sim', numero1: null, numero2: null })
    expect(valorComEstado(campo, { estado: 'sim', numero1: 30, numero2: 75 }, 'nao')).toEqual({ estado: 'nao', numero1: 30, numero2: 75 })
  })
})

describe('valoresSugeridosParaJogo', () => {
  const biblioteca: Campo[] = [
    { id: 'diretor-imprensa', etiqueta: 'Diretor de Comunicação', tipo: 'presenca', ambito: 'por-equipa' },
    { id: 'gestor-seguranca', etiqueta: 'Gestor de Segurança', tipo: 'presenca' },
    { id: 'policiamento-obrigatorio', etiqueta: 'Policiamento', tipo: 'policiamento' },
    { id: 'delegado', etiqueta: 'Delegado', tipo: 'presenca' },
    { id: 'num-ards', etiqueta: 'N.º de ARDs', tipo: 'sim-nao-com-numero' },
  ]

  it('campo ambito por-equipa: uma entrada por cada perfil que tiver valor, marcada com a equipa certa', () => {
    const perfilVisitada: ValorPerfilEquipa[] = [{ id: 'p1', equipaId: 'eq-casa', campoId: 'diretor-imprensa', valor: true, nome: 'Ana' }]
    const perfilVisitante: ValorPerfilEquipa[] = [{ id: 'p2', equipaId: 'eq-fora', campoId: 'diretor-imprensa', valor: true, nome: 'Bruno' }]
    const sugestoes = valoresSugeridosParaJogo(perfilVisitada, perfilVisitante, biblioteca)
    expect(sugestoes).toContainEqual({ campoId: 'diretor-imprensa', valor: true, nome: 'Ana', equipa: 'visitada' })
    expect(sugestoes).toContainEqual({ campoId: 'diretor-imprensa', valor: true, nome: 'Bruno', equipa: 'visitante' })
  })

  it('campo sem ambito por-equipa: só a partir do perfil da equipa visitada, nunca da visitante', () => {
    const perfilVisitada: ValorPerfilEquipa[] = [{ id: 'p1', equipaId: 'eq-casa', campoId: 'gestor-seguranca', valor: true, nome: 'Carlos' }]
    const perfilVisitante: ValorPerfilEquipa[] = [{ id: 'p2', equipaId: 'eq-fora', campoId: 'gestor-seguranca', valor: true, nome: 'Diana' }]
    const sugestoes = valoresSugeridosParaJogo(perfilVisitada, perfilVisitante, biblioteca)
    expect(sugestoes).toEqual([{ campoId: 'gestor-seguranca', valor: true, nome: 'Carlos' }])
  })

  it('policiamento: reutiliza a força policial, nunca o n.º de efetivos', () => {
    const perfilVisitada: ValorPerfilEquipa[] = [
      { id: 'p1', equipaId: 'eq-casa', campoId: 'policiamento-obrigatorio', valor: { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 20 } },
    ]
    const sugestoes = valoresSugeridosParaJogo(perfilVisitada, [], biblioteca)
    expect(sugestoes).toEqual([{ campoId: 'policiamento-obrigatorio', valor: { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: null } }])
  })

  it('campos fora da lista reutilizável (ex.: delegado, N.º de ARDs) nunca geram sugestão, mesmo com perfil gravado', () => {
    const perfilVisitada: ValorPerfilEquipa[] = [
      { id: 'p1', equipaId: 'eq-casa', campoId: 'delegado', valor: true, nome: 'Elsa' },
      { id: 'p2', equipaId: 'eq-casa', campoId: 'num-ards', valor: { estado: 'sim', numero: 4 } },
    ]
    expect(valoresSugeridosParaJogo(perfilVisitada, [], biblioteca)).toEqual([])
  })

  it('sem perfil nenhum gravado: sem sugestões', () => {
    expect(valoresSugeridosParaJogo([], [], biblioteca)).toEqual([])
  })
})

describe('textosEntradasLista', () => {
  it('lista-repetivel: devolve o texto de cada entrada não vazia', () => {
    const campo: Campo = { id: 'notas', etiqueta: 'Notas adicionais', tipo: 'lista-repetivel' }
    expect(textosEntradasLista(campo, ['Nota A', '', 'Nota B'])).toEqual(['Nota A', 'Nota B'])
  })

  it('lista-repetivel-com-momento: devolve só o texto de cada entrada, ignora o momento', () => {
    const campo: Campo = { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel-com-momento' }
    const valor = [
      { texto: 'Sorteio de camisola', momento: 'antes' as const },
      { texto: '', momento: null },
      { texto: 'Homenagem', momento: null },
    ]
    expect(textosEntradasLista(campo, valor)).toEqual(['Sorteio de camisola', 'Homenagem'])
  })

  it('sem valor ou tipo não lista: devolve sempre []', () => {
    const campo: Campo = { id: 'x', etiqueta: 'Sim/Não', tipo: 'sim-nao' }
    expect(textosEntradasLista(campo, undefined)).toEqual([])
    expect(textosEntradasLista(campo, true)).toEqual([])
  })
})

describe('textosEditaveisApresentacao', () => {
  it('sim-nao puro (sem parte de texto nenhuma): devolve [] — nada editável em modo de apresentação', () => {
    const campo: Campo = { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao' }
    expect(textosEditaveisApresentacao(campo, true)).toEqual([])
    expect(textosEditaveisApresentacao(campo, undefined)).toEqual([])
  })

  it('texto: o valor inteiro é a parte editável, sem etiqueta própria', () => {
    const campo: Campo = { id: 'local-aquecimento', etiqueta: 'Local de aquecimento', tipo: 'texto' }
    const [item] = textosEditaveisApresentacao(campo, 'Bancada norte')
    expect(item).toMatchObject({ id: 'valor', valor: 'Bancada norte' })
    expect(item!.etiqueta).toBeUndefined()
    expect(item!.aplicar('Bancada sul')).toBe('Bancada sul')
  })

  it('sim-nao-com-texto: só tem parte de texto quando estado é "sim", "aplicar" mantém o estado', () => {
    const campo: Campo = { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao-com-texto' }
    expect(textosEditaveisApresentacao(campo, { estado: 'nao', texto: null })).toEqual([])
    const [item] = textosEditaveisApresentacao(campo, { estado: 'sim', texto: 'Canal 11' })
    expect(item!.valor).toBe('Canal 11')
    expect(item!.aplicar('Canal 5')).toEqual({ estado: 'sim', texto: 'Canal 5' })
  })

  it('policiamento: "forcaPolicial" (escolha de Campo.opcoes) fica de fora, só "N.º de efetivos" é editável', () => {
    const campo: Campo = { id: 'policiamento', etiqueta: 'Policiamento', tipo: 'policiamento', opcoes: ['PSP', 'GNR'] }
    const itens = textosEditaveisApresentacao(campo, { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 })
    expect(itens.map((i) => i.id)).toEqual(['numEfetivos'])
    expect(itens[0]!.numerico).toBe(true)
    expect(itens[0]!.aplicar('20')).toEqual({ estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 20 })
    expect(itens[0]!.aplicar('')).toEqual({ estado: 'sim', forcaPolicial: 'PSP', numEfetivos: null })
  })

  it('sim-nao-com-numeros-por-parte: só quando "sim", os dois números com etiqueta própria', () => {
    const campo: Campo = { id: 'pausas-hidratacao', etiqueta: 'Pausas para hidratação', tipo: 'sim-nao-com-numeros-por-parte' }
    expect(textosEditaveisApresentacao(campo, { estado: 'nao', numero1: null, numero2: null })).toEqual([])
    const itens = textosEditaveisApresentacao(campo, { estado: 'sim', numero1: 30, numero2: 75 })
    expect(itens.map((i) => ({ id: i.id, etiqueta: i.etiqueta, valor: i.valor, numerico: i.numerico }))).toEqual([
      { id: 'numero1', etiqueta: 'Minutos da 1.ª parte', valor: '30', numerico: true },
      { id: 'numero2', etiqueta: 'Minutos da 2.ª parte', valor: '75', numerico: true },
    ])
    expect(itens[1]!.aplicar('80')).toEqual({ estado: 'sim', numero1: 30, numero2: 80 })
  })

  it('media-local: "media" e "local", os dois com etiqueta própria (mais do que uma parte)', () => {
    const campo: Campo = { id: 'flash-local', etiqueta: 'Media', tipo: 'media-local' }
    const itens = textosEditaveisApresentacao(campo, { estado: 'sim', media: 'Flash Interview', local: 'Zona mista' })
    expect(itens.map((i) => ({ id: i.id, etiqueta: i.etiqueta, valor: i.valor }))).toEqual([
      { id: 'media', etiqueta: 'Media', valor: 'Flash Interview' },
      { id: 'local', etiqueta: 'Local', valor: 'Zona mista' },
    ])
    expect(itens[1]!.aplicar('Túnel')).toEqual({ estado: 'sim', media: 'Flash Interview', local: 'Túnel' })
  })

  it('lista-repetivel-com-momento: pedido do utilizador ("caixas de texto separadas, ação a ação") — uma caixa por entrada, mais uma vazia no fim para acrescentar; editar uma existente mantém o momento, a vazia cria sempre sem momento', () => {
    const campo: Campo = { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel-com-momento' }
    const valor = [
      { texto: 'Sorteio de camisola', momento: 'antes' as const },
      { texto: 'Homenagem', momento: 'intervalo' as const },
    ]
    const itens = textosEditaveisApresentacao(campo, valor)
    expect(itens.map((i) => ({ id: i.id, valor: i.valor }))).toEqual([
      { id: 'entrada:0', valor: 'Sorteio de camisola' },
      { id: 'entrada:1', valor: 'Homenagem' },
      { id: 'entrada:2', valor: '' }, // caixa extra vazia, para acrescentar
    ])

    // Editar uma entrada já existente: mantém o momento.
    expect(itens[0]!.aplicar('Sorteio de camisola (2 equipas)')).toEqual([
      { texto: 'Sorteio de camisola (2 equipas)', momento: 'antes' },
      { texto: 'Homenagem', momento: 'intervalo' },
    ])

    // Limpar uma entrada já existente: remove-a.
    expect(itens[1]!.aplicar('')).toEqual([{ texto: 'Sorteio de camisola', momento: 'antes' }])

    // Escrever na caixa extra vazia: acrescenta uma entrada nova, sempre sem momento.
    expect(itens[2]!.aplicar('Nova ação')).toEqual([
      { texto: 'Sorteio de camisola', momento: 'antes' },
      { texto: 'Homenagem', momento: 'intervalo' },
      { texto: 'Nova ação', momento: null },
    ])
  })

  it('lista-repetivel: mesma ideia de lista-repetivel-com-momento (uma caixa por entrada, mais uma vazia), sem momento nenhum a preservar', () => {
    const campo: Campo = { id: 'notas', etiqueta: 'Notas adicionais', tipo: 'lista-repetivel' }
    const itens = textosEditaveisApresentacao(campo, ['Nota A', 'Nota B'])
    expect(itens.map((i) => i.valor)).toEqual(['Nota A', 'Nota B', ''])
    expect(itens[0]!.aplicar('Nota A editada')).toEqual(['Nota A editada', 'Nota B'])
    expect(itens[1]!.aplicar('')).toEqual(['Nota A'])
    expect(itens[2]!.aplicar('Nota C')).toEqual(['Nota A', 'Nota B', 'Nota C'])
  })

  it('lista-numerica-com-soma: mesma ideia, mas cada caixa é numérica', () => {
    const campo: Campo = { id: 'ranking', etiqueta: 'Ranking Puro Futebol', tipo: 'lista-numerica-com-soma' }
    const itens = textosEditaveisApresentacao(campo, ['10', '20'])
    expect(itens.every((i) => i.numerico)).toBe(true)
    expect(itens.map((i) => i.valor)).toEqual(['10', '20', ''])
  })

  it('mvp: sempre as 4 partes de texto (nunca dependem de estado/escolha nenhuma), sem tocar em equipaJogador/cerimoniaConforme', () => {
    const campo: Campo = { id: 'mvp', etiqueta: 'MVP', tipo: 'mvp' }
    const valor: ValorMvp = {
      smsRecebido: true,
      numeroJogador: '10',
      nomeJogador: 'João',
      equipaJogador: 'visitada',
      minutoSms: '75',
      entregueA: 'Capitão',
      cerimoniaConforme: true,
    }
    const itens = textosEditaveisApresentacao(campo, valor)
    expect(itens.map((i) => i.id)).toEqual(['nomeJogador', 'numeroJogador', 'entregueA', 'minutoSms'])
    const nome = itens.find((i) => i.id === 'nomeJogador')!
    expect(nome.aplicar('Pedro')).toEqual({ ...valor, nomeJogador: 'Pedro' })
  })
})
