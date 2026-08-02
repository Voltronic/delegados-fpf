import { describe, expect, it } from 'vitest'
import { agruparCamposPorMomento, calcularPendentes, type ParametrosPendentes } from './pendentes'
import type { Campo } from './campo'
import type { Guiao } from './guiao'
import type { Competicao } from './competicao'

const bibliotecaBase: Campo[] = [{ id: 'arbitro', etiqueta: 'Árbitro', tipo: 'texto' }]

function baseParams(overrides: Partial<ParametrosPendentes> = {}): ParametrosPendentes {
  const guiao: Guiao = {
    id: 'g1',
    nome: 'Guião de teste',
    desportoId: 'futebol',
    slides: [
      {
        ordem: 1,
        tema: 'Dados do jogo',
        bullets: [],
        campos: [{ campoRef: 'arbitro', obrigatorio: true }],
      },
    ],
  }
  const competicao: Competicao = {
    id: 'c1',
    nome: 'Competição de teste',
    epoca: '',
    desportoId: 'futebol',
    permiteEmpate: true,
    permiteProlongamento: false,
    permitePenaltis: false,
    camposObrigatorios: [],
  }
  return {
    guiao,
    competicao,
    bibliotecaCampos: bibliotecaBase,
    valoresCampos: [],
    verificacoes: [],
    catalogoVerificacoes: [],
    pontosValidar: [],
    condicoesJogo: [],
    ...overrides,
  }
}

describe('calcularPendentes', () => {
  it('lista um campo obrigatório do guião por preencher', () => {
    const pendentes = calcularPendentes(baseParams())
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]).toMatchObject({ categoria: 'campos-guiao', bloqueiaFecho: true })
  })

  it('lista um campo NÃO obrigatório do guião por preencher, com o campo anexado', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'lotacao' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'lotacao', etiqueta: 'Lotação esgotada', tipo: 'sim-nao' }]
    const pendentes = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]).toMatchObject({ categoria: 'campos-guiao', bloqueiaFecho: true })
    expect(pendentes[0]!.campo).toMatchObject({ id: 'lotacao', etiqueta: 'Lotação esgotada' })
  })

  it('não lista um campo já preenchido', () => {
    const pendentes = calcularPendentes(
      baseParams({
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'arbitro', valor: 'Nome', estado: 'preenchido' }],
      }),
    )
    expect(pendentes).toHaveLength(0)
  })

  it('campoRef do guião sem correspondência na biblioteca não aparece como pendente nem rebenta', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'campo-inexistente', obrigatorio: true }] }],
    }
    const pendentes = calcularPendentes(baseParams({ guiao, bibliotecaCampos: [] }))
    expect(pendentes).toHaveLength(0)
  })

  it('o mesmo campo referenciado pelo guião e pela competição aparece dos dois lados, mas resolve-se em conjunto', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'diretor-comunicacao' }] }],
    }
    const competicao: Competicao = {
      id: 'c1',
      nome: 'Competição',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [{ campoRef: 'diretor-comunicacao', momento: 'pre' }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'diretor-comunicacao', etiqueta: 'Diretor de Comunicação', tipo: 'presenca' }]

    const semValor = calcularPendentes(baseParams({ guiao, competicao, bibliotecaCampos }))
    expect(semValor).toHaveLength(2)
    expect(semValor.map((p) => p.categoria).sort()).toEqual(['campos-competicao', 'campos-guiao'])

    const comValor = calcularPendentes(
      baseParams({
        guiao,
        competicao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-comunicacao', valor: true, nome: 'João', estado: 'preenchido' }],
      }),
    )
    expect(comValor).toHaveLength(0)
  })

  it('campo condicionado a "sim" só entra nos pendentes quando a condição está a sim', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'VAR',
          bullets: [],
          campos: [{ campoRef: 'var-nome', obrigatorio: true, condicao: { id: 'var', quando: 'sim' } }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'var-nome', etiqueta: 'VAR', tipo: 'texto' }]

    const semCondicao = calcularPendentes(baseParams({ guiao, bibliotecaCampos, condicoesJogo: [] }))
    expect(semCondicao[0]!.categoria).toBe('dependentes-confirmacao')
    expect(semCondicao[0]!.bloqueiaFecho).toBe(false)

    const condicaoNao = calcularPendentes(
      baseParams({ guiao, bibliotecaCampos, condicoesJogo: [{ id: 'cj1', jogoId: 'j1', condicaoId: 'var', estado: 'nao' }] }),
    )
    expect(condicaoNao).toHaveLength(0)

    const condicaoSim = calcularPendentes(
      baseParams({ guiao, bibliotecaCampos, condicoesJogo: [{ id: 'cj1', jogoId: 'j1', condicaoId: 'var', estado: 'sim' }] }),
    )
    expect(condicaoSim[0]!.categoria).toBe('campos-guiao')
    expect(condicaoSim[0]!.bloqueiaFecho).toBe(true)
  })

  it('campo por-equipa: cada equipa é um pendente independente, uma não espera pela outra', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Delegados',
          bullets: [],
          campos: [{ campoRef: 'delegado', obrigatorio: true, ambito: 'por-equipa' }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'delegado', etiqueta: 'Delegado', tipo: 'presenca' }]

    const nenhuma = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    expect(nenhuma).toHaveLength(2)
    expect(nenhuma.map((p) => p.equipa).sort()).toEqual(['visitada', 'visitante'])

    const soUmaEquipa = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'delegado', equipa: 'visitada', valor: true, nome: 'João', estado: 'preenchido' }],
      }),
    )
    expect(soUmaEquipa).toHaveLength(1)
    expect(soUmaEquipa[0]!.equipa).toBe('visitante')

    const asDuas = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [
          { id: 'v1', jogoId: 'j1', campoId: 'delegado', equipa: 'visitada', valor: true, nome: 'João', estado: 'preenchido' },
          { id: 'v2', jogoId: 'j1', campoId: 'delegado', equipa: 'visitante', valor: true, nome: 'Maria', estado: 'preenchido' },
        ],
      }),
    )
    expect(asDuas).toHaveLength(0)
  })

  it('campo que herda de verificação fica satisfeito quando a verificação existe', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Relvado',
          bullets: [],
          campos: [{ campoRef: 'relvado-boj', obrigatorio: true, herdaDeVerificacao: 'relvado' }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'relvado-boj', etiqueta: 'Relvado', tipo: 'texto' }]

    const semVerificacao = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    expect(semVerificacao).toHaveLength(1)

    const comVerificacao = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        verificacoes: [{ id: 'ver1', jogoId: 'j1', item: 'relvado', estado: 'ok', fotos: [] }],
      }),
    )
    expect(comVerificacao).toHaveLength(0)
  })

  it('campo que herda de verificação também fica satisfeito respondendo diretamente, sem verificação', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Publicidade',
          bullets: [],
          campos: [{ campoRef: 'publicidade', obrigatorio: true, herdaDeVerificacao: 'publicidade-1a-linha' }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'publicidade', etiqueta: '1.ª linha de publicidade', tipo: 'sim-nao' }]

    const respondido = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'publicidade', valor: true, estado: 'preenchido' }],
      }),
    )
    expect(respondido).toHaveLength(0)
  })

  it('ponto a validar sem desfecho bloqueia o fecho', () => {
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        pontosValidar: [{ id: 'p1', jogoId: 'j1', descricao: 'Relvado degradado', origem: 'jogo-anterior' }],
      }),
    )
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]).toMatchObject({ categoria: 'pontos-validar', bloqueiaFecho: true })
  })

  it('ponto a validar com desfecho não conta como pendente', () => {
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        pontosValidar: [
          { id: 'p1', jogoId: 'j1', descricao: 'Relvado degradado', origem: 'jogo-anterior', desfecho: 'resolvido' },
        ],
      }),
    )
    expect(pendentes).toHaveLength(0)
  })

  it('item do catálogo de verificações sem registo é pendente', () => {
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        catalogoVerificacoes: [
          { id: 'relvado', etiqueta: 'Relvado' },
          { id: 'balizas', etiqueta: 'Balizas' },
        ],
      }),
    )
    expect(pendentes).toHaveLength(2)
    expect(pendentes.every((p) => p.categoria === 'verificacoes' && p.bloqueiaFecho)).toBe(true)
    expect(pendentes.map((p) => p.itemVerificacao?.id).sort()).toEqual(['balizas', 'relvado'])
  })

  it('item do catálogo de verificações com registo (qualquer estado) não é pendente', () => {
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        catalogoVerificacoes: [
          { id: 'relvado', etiqueta: 'Relvado' },
          { id: 'balizas', etiqueta: 'Balizas' },
        ],
        verificacoes: [{ id: 'ver1', jogoId: 'j1', item: 'relvado', estado: 'na', fotos: [] }],
      }),
    )
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]!.itemVerificacao?.id).toBe('balizas')
  })

  it('campo obrigatório da competição resolve a etiqueta a partir da biblioteca', () => {
    const competicao: Competicao = {
      id: 'c1',
      nome: 'Competição de teste',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [{ campoRef: 'mvp', momento: 'pos', obrigatorio: true }],
    }
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        competicao,
        bibliotecaCampos: [{ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'sim-nao' }],
      }),
    )
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]).toMatchObject({ categoria: 'campos-competicao', descricao: 'MVP atribuído', bloqueiaFecho: true })
  })

  it('campoRef da competição sem correspondência na biblioteca não aparece como pendente nem rebenta', () => {
    const competicao: Competicao = {
      id: 'c1',
      nome: 'Competição de teste',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [{ campoRef: 'campo-inexistente', momento: 'pre', obrigatorio: true }],
    }
    const pendentes = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        competicao,
        bibliotecaCampos: [],
      }),
    )
    expect(pendentes).toHaveLength(0)
  })

  it('presença sem nome continua pendente, esteja presente ou ausente', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Dados do jogo',
          bullets: [],
          campos: [{ campoRef: 'diretor-imprensa' }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'diretor-imprensa', etiqueta: 'Diretor de Imprensa', tipo: 'presenca' }]

    const presenteSemNome = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', valor: true, estado: 'preenchido' }],
      }),
    )
    expect(presenteSemNome).toHaveLength(1)

    const ausenteSemNome = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', valor: false, estado: 'preenchido' }],
      }),
    )
    expect(ausenteSemNome).toHaveLength(1)

    const ausenteComNome = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', valor: false, nome: 'João', estado: 'preenchido' }],
      }),
    )
    expect(ausenteComNome).toHaveLength(0)

    const presenteComNome = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'diretor-imprensa', valor: true, nome: 'João', estado: 'preenchido' }],
      }),
    )
    expect(presenteComNome).toHaveLength(0)
  })

  it('assistência só fica satisfeita com o total preenchido — visitantes é opcional', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'assistencia', momento: 'jogo' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'assistencia', etiqueta: 'Assistência', tipo: 'assistencia' }]

    const semValor = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    expect(semValor).toHaveLength(1)

    const soVisitantes = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'assistencia', valor: { total: null, visitantes: 50 }, estado: 'preenchido' }],
      }),
    )
    expect(soVisitantes).toHaveLength(1)

    const soTotal = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'assistencia', valor: { total: 100, visitantes: null }, estado: 'preenchido' }],
      }),
    )
    expect(soTotal).toHaveLength(0)

    const totalEVisitantes = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'assistencia', valor: { total: 100, visitantes: 50 }, estado: 'preenchido' }],
      }),
    )
    expect(totalEVisitantes).toHaveLength(0)
  })

  it('mvp só fica satisfeito com os seis valores preenchidos', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Pós-jogo', bullets: [], campos: [{ campoRef: 'mvp' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'mvp', etiqueta: 'MVP atribuído', tipo: 'mvp' }]

    const incompleto = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [
          {
            id: 'v1',
            jogoId: 'j1',
            campoId: 'mvp',
            valor: {
              numeroJogador: '10',
              nomeJogador: 'João Silva',
              equipaJogador: 'visitada',
              minutoSms: '89',
              entregueA: null,
              cerimoniaConforme: null,
            },
            estado: 'preenchido',
          },
        ],
      }),
    )
    expect(incompleto).toHaveLength(1)

    const completo = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [
          {
            id: 'v1',
            jogoId: 'j1',
            campoId: 'mvp',
            valor: {
              numeroJogador: '10',
              nomeJogador: 'João Silva',
              equipaJogador: 'visitada',
              minutoSms: '89',
              entregueA: 'Presidente do clube',
              cerimoniaConforme: true,
            },
            estado: 'preenchido',
          },
        ],
      }),
    )
    expect(completo).toHaveLength(0)
  })

  it('lista marcada como não aplicável resolve-se sem entradas', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'acoes' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'acoes', etiqueta: 'Ações do clube', tipo: 'lista-repetivel' }]

    const semResposta = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    expect(semResposta).toHaveLength(1)

    const naoAplicavel = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'acoes', valor: [], estado: 'nao-aplicavel' }],
      }),
    )
    expect(naoAplicavel).toHaveLength(0)
  })

  it('lista com só uma entrada vazia continua pendente', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Pós-jogo',
          bullets: [],
          campos: [{ campoRef: 'ranking' }],
        },
      ],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'ranking', etiqueta: 'Ranking Puro Futebol', tipo: 'lista-numerica-com-soma' }]

    const soVazia = calcularPendentes(
      baseParams({ guiao, bibliotecaCampos, valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'ranking', valor: [''], estado: 'preenchido' }] }),
    )
    expect(soVazia).toHaveLength(1)

    const comEntrada = calcularPendentes(
      baseParams({ guiao, bibliotecaCampos, valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'ranking', valor: ['', '3'], estado: 'preenchido' }] }),
    )
    expect(comEntrada).toHaveLength(0)
  })

  it('momento do campo do guião: omisso assume "pre"', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        { ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'assistencia', momento: 'jogo' }] },
        { ordem: 2, tema: 'Outro', bullets: [], campos: [{ campoRef: 'local' }] },
      ],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'assistencia', etiqueta: 'Assistência', tipo: 'numero' },
      { id: 'local', etiqueta: 'Local', tipo: 'texto' },
    ]
    const pendentes = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
    const porMomento = agruparCamposPorMomento(pendentes)
    expect(porMomento.jogo.map((p) => p.campo!.id)).toEqual(['assistencia'])
    expect(porMomento.pre.map((p) => p.campo!.id)).toEqual(['local'])
    expect(porMomento.pos).toEqual([])
  })

  describe('confirmacaoPos', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'acoes-clube' }] }],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel', confirmacaoPos: true },
    ]

    it('nada declarado: sem pendente de confirmação', () => {
      const pendentes = calcularPendentes(baseParams({ guiao, bibliotecaCampos }))
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(0)
    })

    it('declarado como "Não" (nao-aplicavel): sem pendente de confirmação, nada para confirmar', () => {
      const pendentes = calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'acoes-clube', valor: [], estado: 'nao-aplicavel' }],
        }),
      )
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(0)
    })

    it('declarado com entradas, sem nenhuma confirmação: aparece um pendente, sempre no momento "pos"', () => {
      const pendentes = calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'acoes-clube', valor: ['Ação X', 'Ação Y'], estado: 'preenchido' }],
        }),
      )
      const confirmacoes = pendentes.filter((p) => p.confirmacaoPos)
      expect(confirmacoes).toHaveLength(1)
      expect(confirmacoes[0]!.momento).toBe('pos')
    })

    it('só algumas entradas confirmadas: continua pendente', () => {
      const pendentes = calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [
            {
              id: 'v1',
              jogoId: 'j1',
              campoId: 'acoes-clube',
              valor: ['Ação X', 'Ação Y'],
              estado: 'preenchido',
              confirmacoesAcoes: { 'Ação X': { estado: 'conforme' } },
            },
          ],
        }),
      )
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(1)
    })

    it('todas as entradas confirmadas: pendente desaparece', () => {
      const pendentes = calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [
            {
              id: 'v1',
              jogoId: 'j1',
              campoId: 'acoes-clube',
              valor: ['Ação X', 'Ação Y'],
              estado: 'preenchido',
              confirmacoesAcoes: { 'Ação X': { estado: 'conforme' }, 'Ação Y': { estado: 'problema', nota: 'Chuva' } },
            },
          ],
        }),
      )
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(0)
    })
  })
})
