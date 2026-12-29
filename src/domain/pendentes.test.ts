import { describe, expect, it } from 'vitest'
import { agruparCamposGuiaoPorSlide, agruparCamposPorMomento, calcularPendentes, type ParametrosPendentes } from './pendentes'
import type { Campo, ValorCampo } from './campo'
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

  it('campo condicionado a "sim": aparece sem bloquear o fecho enquanto indeterminado, desaparece em "não", bloqueia em "sim"', () => {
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
    expect(semCondicao).toHaveLength(1)
    expect(semCondicao[0]).toMatchObject({ categoria: 'campos-guiao', bloqueiaFecho: false })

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

  it('campo que herda de verificação em "anomalia" sem nota não fica satisfeito', () => {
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

    const pendentes = calcularPendentes(
      baseParams({
        guiao,
        bibliotecaCampos,
        verificacoes: [{ id: 'ver1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: '', fotos: [] }],
      }),
    )
    expect(pendentes).toHaveLength(1)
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

  it('item do catálogo de verificações com registo "ok"/"na" não é pendente', () => {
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

  it('item do catálogo de verificações em "anomalia" sem nota continua pendente; com nota deixa de o ser', () => {
    const catalogoVerificacoes = [{ id: 'relvado', etiqueta: 'Relvado' }]

    const semNota = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        catalogoVerificacoes,
        verificacoes: [{ id: 'ver1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: '', fotos: [] }],
      }),
    )
    expect(semNota).toHaveLength(1)

    const comNota = calcularPendentes(
      baseParams({
        guiao: { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] },
        catalogoVerificacoes,
        verificacoes: [{ id: 'ver1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar.', fotos: [] }],
      }),
    )
    expect(comNota).toHaveLength(0)
  })

  it('item do catálogo de verificações com condição: nunca esconde em indeterminado, esconde só em "não", aparece em "sim"', () => {
    const guiao: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] }
    const catalogoVerificacoes = [{ id: 'backdrop-flash', etiqueta: 'Backdrop da flash interview', condicao: { id: 'flash', quando: 'sim' as const } }]

    const semCondicaoRespondida = calcularPendentes(baseParams({ guiao, catalogoVerificacoes }))
    expect(semCondicaoRespondida).toHaveLength(1)

    const comFlashNao = calcularPendentes(
      baseParams({
        guiao,
        catalogoVerificacoes,
        condicoesJogo: [{ id: 'cj1', jogoId: 'j1', condicaoId: 'flash', estado: 'nao' }],
      }),
    )
    expect(comFlashNao).toHaveLength(0)

    const comFlashSim = calcularPendentes(
      baseParams({
        guiao,
        catalogoVerificacoes,
        condicoesJogo: [{ id: 'cj1', jogoId: 'j1', condicaoId: 'flash', estado: 'sim' }],
      }),
    )
    expect(comFlashSim).toHaveLength(1)
    expect(comFlashSim[0]!.itemVerificacao?.id).toBe('backdrop-flash')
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

  it('campo obrigatório da competição cujo base é universal (ex.: mvp) fica em campos-competicao, nunca em procedimentos', () => {
    // Mesma forma do `mvp` real em `seed/campos.json`: `universal: true` para a aparição como
    // Procedimento "Receber SMS do MVP" (durante o jogo), mas também referenciado como obrigatório
    // de competição para "MVP atribuído" no pós-jogo — as duas aparições não podem ser confundidas
    // (testado ao vivo: "MVP atribuído" aparecia em Procedimentos em vez de Campos da competição).
    const bibliotecaCampos: Campo[] = [
      {
        id: 'mvp',
        etiqueta: 'MVP atribuído',
        tipo: 'sim-nao',
        momento: 'jogo',
        universal: true,
        etiquetaUniversal: 'Receber SMS do MVP',
      },
    ]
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
        bibliotecaCampos,
      }),
    )
    // Duas aparições distintas do mesmo campoId: o Procedimento universal ("Receber SMS do MVP",
    // durante o jogo) e o obrigatório de competição ("MVP atribuído", pós-jogo) — nunca a mesma.
    const procedimento = pendentes.find((p) => p.categoria === 'procedimentos')
    const daCompeticao = pendentes.find((p) => p.categoria === 'campos-competicao')
    expect(procedimento).toMatchObject({ descricao: 'Receber SMS do MVP', momento: 'jogo' })
    expect(daCompeticao).toMatchObject({ descricao: 'MVP atribuído', momento: 'pos' })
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

  it('presença: Presente sem nome continua pendente, Ausente basta por si só (sem nome nenhum a pedir)', () => {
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
    expect(ausenteSemNome).toHaveLength(0)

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
              smsRecebido: null,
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
              smsRecebido: null,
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

  it('sim-nao-mal-usado: sim/não resolvem sozinhos, mal-usado só com descrição', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'marcador-eletrico' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'marcador-eletrico', etiqueta: 'Marcador eletrónico', tipo: 'sim-nao-mal-usado' }]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'marcador-eletrico', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'sim', descricao: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'nao', descricao: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'mal-usado', descricao: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'mal-usado', descricao: '' })).toHaveLength(1)
    expect(pendentesCom({ estado: 'mal-usado', descricao: 'Marcador avariado, não mostrava o tempo.' })).toHaveLength(0)
  })

  it('sim-nao-com-texto: não resolve sozinho, sim só com texto preenchido', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'transmissao' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao-com-texto' }]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'transmissao', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'nao', texto: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'sim', texto: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', texto: '' })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', texto: 'Internet' })).toHaveLength(0)
  })

  it('sim-nao-com-numero: não resolve sozinho, sim só com número preenchido', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Diretor de Campo', bullets: [], campos: [{ campoRef: 'apanha-bolas-min' }] }],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'apanha-bolas-min', etiqueta: 'N.º mínimo de apanha-bolas', tipo: 'sim-nao-com-numero' },
    ]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'apanha-bolas-min', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'nao', numero: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'sim', numero: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', numero: 6 })).toHaveLength(0)
  })

  it('sim-reuniao-com-numero: reunião resolve sozinho, sim só com número preenchido', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Countdown e arbitragem', bullets: [], campos: [{ campoRef: 'countdown-identificacao' }] }],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'countdown-identificacao', etiqueta: 'Minutos para identificação', tipo: 'sim-reuniao-com-numero' },
    ]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'countdown-identificacao', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'reuniao', numero: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'sim', numero: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', numero: 15 })).toHaveLength(0)
  })

  it('policiamento: não resolve sozinho, sim só com força policial e efetivos preenchidos', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Segurança', bullets: [], campos: [{ campoRef: 'policiamento-obrigatorio' }] }],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'policiamento-obrigatorio', etiqueta: 'Policiamento obrigatório', tipo: 'policiamento', opcoes: ['PSP', 'GNR'] },
    ]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'policiamento-obrigatorio', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'nao', forcaPolicial: null, numEfetivos: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'sim', forcaPolicial: null, numEfetivos: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', forcaPolicial: 'PSP', numEfetivos: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 })).toHaveLength(0)
  })

  it('media-local: não resolve sozinho, sim só com media e local preenchidos', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [{ ordem: 1, tema: 'Diretor de Comunicação', bullets: [], campos: [{ campoRef: 'flash-local' }] }],
    }
    const bibliotecaCampos: Campo[] = [{ id: 'flash-local', etiqueta: 'Media', tipo: 'media-local' }]

    function pendentesCom(valor: ValorCampo['valor']) {
      return calcularPendentes(
        baseParams({
          guiao,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'flash-local', valor, estado: 'preenchido' }],
        }),
      )
    }

    expect(pendentesCom({ estado: 'nao', media: null, local: null })).toHaveLength(0)
    expect(pendentesCom({ estado: 'sim', media: null, local: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', media: 'Flash Interview', local: null })).toHaveLength(1)
    expect(pendentesCom({ estado: 'sim', media: 'Flash Interview', local: 'Zona mista' })).toHaveLength(0)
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

  it('campos-guiao agrupam pelo slide de origem, competição fica de fora do agrupamento', () => {
    const guiao: Guiao = {
      id: 'g1',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        { ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'local' }, { campoRef: 'assistencia' }] },
        { ordem: 2, tema: 'Árbitro', bullets: [], campos: [{ campoRef: 'nome-arbitro' }] },
      ],
    }
    const competicao: Competicao = {
      id: 'c1',
      nome: 'Competição',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [{ campoRef: 'diretor-comunicacao' }],
    }
    const bibliotecaCampos: Campo[] = [
      { id: 'local', etiqueta: 'Local', tipo: 'texto' },
      { id: 'assistencia', etiqueta: 'Assistência', tipo: 'numero' },
      { id: 'nome-arbitro', etiqueta: 'Nome do árbitro', tipo: 'texto' },
      { id: 'diretor-comunicacao', etiqueta: 'Diretor de Comunicação', tipo: 'texto' },
    ]
    const pendentes = calcularPendentes(baseParams({ guiao, competicao, bibliotecaCampos }))

    const doGuiao = pendentes.filter((p) => p.categoria === 'campos-guiao')
    const porSlide = agruparCamposGuiaoPorSlide(doGuiao)
    expect(porSlide.map((g) => g.tema)).toEqual(['Dados do jogo', 'Árbitro'])
    expect(porSlide[0]!.itens.map((i) => i.campo!.id)).toEqual(['local', 'assistencia'])
    expect(porSlide[1]!.itens.map((i) => i.campo!.id)).toEqual(['nome-arbitro'])

    const daCompeticao = pendentes.filter((p) => p.categoria === 'campos-competicao')
    expect(daCompeticao.every((p) => p.slideTema === undefined)).toBe(true)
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

  describe('campo universal (procedimentos)', () => {
    const guiaoVazio: Guiao = { id: 'g1', nome: 'Guião', desportoId: 'futebol', slides: [] }
    const competicaoSemCampos: Competicao = {
      id: 'c1',
      nome: 'Competição',
      epoca: '',
      desportoId: 'futebol',
      permiteEmpate: true,
      permiteProlongamento: false,
      permitePenaltis: false,
      camposObrigatorios: [],
    }
    const bibliotecaCampos: Campo[] = [
      {
        id: 'controlo-antidopagem',
        etiqueta: 'Controlo Antidopagem',
        tipo: 'sim-nao-com-jogadores',
        momento: 'jogo',
        confirmacaoPos: true,
        universal: true,
      },
    ]

    it('aparece sozinho, sem estar referenciado por nenhum guião nem competição', () => {
      const pendentes = calcularPendentes(
        baseParams({ guiao: guiaoVazio, competicao: competicaoSemCampos, bibliotecaCampos }),
      )
      expect(pendentes).toHaveLength(1)
      expect(pendentes[0]).toMatchObject({ categoria: 'procedimentos', momento: 'jogo', bloqueiaFecho: true })
    })

    it('vários procedimentos: ordenados por campo.ordem, não pela ordem da biblioteca (que seria alfabética por id)', () => {
      const bibliotecaComOrdem: Campo[] = [
        { id: 'zebra', etiqueta: 'Zebra', tipo: 'sim-nao', momento: 'pre', universal: true, ordem: 2 },
        { id: 'abelha', etiqueta: 'Abelha', tipo: 'sim-nao', momento: 'pre', universal: true, ordem: 1 },
      ]
      const pendentes = calcularPendentes(
        baseParams({ guiao: guiaoVazio, competicao: competicaoSemCampos, bibliotecaCampos: bibliotecaComOrdem }),
      )
      expect(pendentes.map((p) => p.campo?.id)).toEqual(['abelha', 'zebra'])
    })

    it('procedimento sem ordem cai no fim, nunca à frente de um que a tem', () => {
      const bibliotecaSemOrdemNum: Campo[] = [
        { id: 'sem-ordem', etiqueta: 'Sem ordem', tipo: 'sim-nao', momento: 'pre', universal: true },
        { id: 'com-ordem', etiqueta: 'Com ordem', tipo: 'sim-nao', momento: 'pre', universal: true, ordem: 1 },
      ]
      const pendentes = calcularPendentes(
        baseParams({ guiao: guiaoVazio, competicao: competicaoSemCampos, bibliotecaCampos: bibliotecaSemOrdemNum }),
      )
      expect(pendentes.map((p) => p.campo?.id)).toEqual(['com-ordem', 'sem-ordem'])
    })

    it('procedimento restrito a uma competição (`competicoes`) só aparece nessa competição, continua Procedimento nunca Campo da competição', () => {
      const bibliotecaRestrita: Campo[] = [
        {
          id: 'recolha-ranking-puro-futebol',
          etiqueta: 'Recolha do ranking Puro Futebol',
          tipo: 'sim-nao',
          momento: 'pos',
          universal: true,
          competicoes: ['liga-3-placard'],
        },
      ]

      const outraCompeticao = calcularPendentes(
        baseParams({ guiao: guiaoVazio, competicao: competicaoSemCampos, bibliotecaCampos: bibliotecaRestrita }),
      )
      expect(outraCompeticao).toHaveLength(0)

      const liga3 = calcularPendentes(
        baseParams({
          guiao: guiaoVazio,
          competicao: { ...competicaoSemCampos, id: 'liga-3-placard' },
          bibliotecaCampos: bibliotecaRestrita,
        }),
      )
      expect(liga3).toHaveLength(1)
      expect(liga3[0]).toMatchObject({ categoria: 'procedimentos' })
    })

    function pendentesCom(valor: ValorCampo['valor'], extra: Partial<ValorCampo> = {}) {
      return calcularPendentes(
        baseParams({
          guiao: guiaoVazio,
          competicao: competicaoSemCampos,
          bibliotecaCampos,
          valoresCampos: [{ id: 'v1', jogoId: 'j1', campoId: 'controlo-antidopagem', valor, estado: 'preenchido', ...extra }],
        }),
      )
    }

    it('estado "não": resolve sozinho, sem pendente de confirmação pós-jogo', () => {
      const pendentes = pendentesCom({
        estado: 'nao',
        jogadorVisitada1: null,
        jogadorVisitada2: null,
        jogadorVisitante1: null,
        jogadorVisitante2: null,
      })
      expect(pendentes.filter((p) => !p.confirmacaoPos)).toHaveLength(0)
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(0)
    })

    it('estado "sim" sem os 4 nomes: continua pendente para declarar, ainda sem pendente de confirmação', () => {
      const pendentes = pendentesCom({
        estado: 'sim',
        jogadorVisitada1: 'Jogador A',
        jogadorVisitada2: null,
        jogadorVisitante1: null,
        jogadorVisitante2: null,
      })
      expect(pendentes.filter((p) => !p.confirmacaoPos)).toHaveLength(1)
      expect(pendentes.filter((p) => p.confirmacaoPos)).toHaveLength(0)
    })

    it('estado "sim" com os 4 nomes: pendente de declarar desaparece, surge o de confirmar como correu (pós-jogo)', () => {
      const pendentes = pendentesCom({
        estado: 'sim',
        jogadorVisitada1: 'Jogador A',
        jogadorVisitada2: 'Jogador B',
        jogadorVisitante1: 'Jogador C',
        jogadorVisitante2: 'Jogador D',
      })
      expect(pendentes.filter((p) => !p.confirmacaoPos)).toHaveLength(0)
      const confirmacoes = pendentes.filter((p) => p.confirmacaoPos)
      expect(confirmacoes).toHaveLength(1)
      expect(confirmacoes[0]).toMatchObject({ categoria: 'procedimentos', momento: 'pos' })
    })

    it('já confirmado como correu: pendente de confirmação desaparece também', () => {
      const pendentes = pendentesCom(
        {
          estado: 'sim',
          jogadorVisitada1: 'Jogador A',
          jogadorVisitada2: 'Jogador B',
          jogadorVisitante1: 'Jogador C',
          jogadorVisitante2: 'Jogador D',
        },
        { confirmacaoComposta: { estado: 'conforme' } },
      )
      expect(pendentes).toHaveLength(0)
    })
  })
})
