import { describe, expect, it } from 'vitest'
import { candidatosInsercaoBoj, gerarBoj, gerarCabecalhoBoj, gerarOutrosComentarios, gerarSeccoesBoj, textoCompletoBoj, type ContextoGeracaoBoj } from './geracaoBoj'
import type { ConfiguracaoBoj } from './boletim'
import type { Campo, ValorCampo } from './campo'
import type { Verificacao, PontoValidar, RegistoBoj, CondicaoJogo, Evento } from './jogo'
import type { Desporto, ItemVerificacao } from './desporto'
import bojSeedBruto from '../../seed/boletim-organizacao-jogo.json'
import camposSeedBruto from '../../seed/campos.json'
import desportosSeedBruto from '../../seed/desportos.json'

const CAMPOS: Campo[] = [
  { id: 'lotacao-esgotada', etiqueta: 'Lotação esgotada', tipo: 'sim-nao' },
  { id: 'receita-bruta', etiqueta: 'Receita Bruta', tipo: 'texto' },
  { id: 'espectadores', etiqueta: 'Espectadores', tipo: 'numero' },
  { id: 'diretor-campo', etiqueta: 'Diretor de Campo', tipo: 'presenca' },
  { id: 'delegado', etiqueta: 'Delegado', tipo: 'presenca' },
  { id: 'diretor-imprensa', etiqueta: 'Diretor de Comunicação', tipo: 'presenca', ambito: 'por-equipa' },
  { id: 'rega', etiqueta: 'Rega', tipo: 'sim-nao-com-texto' },
  { id: 'apanha-bolas', etiqueta: 'N.º de apanha-bolas', tipo: 'sim-nao-com-numero' },
  { id: 'mvp', etiqueta: 'MVP', tipo: 'mvp' },
  { id: 'policiamento', etiqueta: 'Policiamento', tipo: 'policiamento' },
  { id: 'ranking-puro-futebol', etiqueta: 'Ranking Puro Futebol', tipo: 'lista-numerica-com-soma' },
  { id: 'como-correu-media', etiqueta: 'Como correu media?', tipo: 'correu-com-texto' },
  { id: 'acompanhar-media', etiqueta: 'Acompanhar media', tipo: 'ocorreu-com-texto' },
  { id: 'pedir-trofeu', etiqueta: 'Pedir troféu', tipo: 'entregue-com-texto' },
  { id: 'enviar-mensagem', etiqueta: 'Enviar mensagem', tipo: 'enviado-com-texto' },
  { id: 'curiosidade', etiqueta: 'Curiosidade', tipo: 'sim-nao-com-texto-se-nao' },
  { id: 'marcador-eletrico', etiqueta: 'Marcador elétrico', tipo: 'sim-nao-mal-usado' },
  { id: 'controlo-antidopagem', etiqueta: 'Controlo Antidopagem', tipo: 'sim-nao-com-jogadores' },
  { id: 'flash-interview', etiqueta: 'Quem vai à Flash interview', tipo: 'obtido-com-jogador-treinador' },
  { id: 'media', etiqueta: 'Media', tipo: 'media-local' },
  { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel' },
]

const ITEM_RELVADO: ItemVerificacao = { id: 'relvado', etiqueta: 'Relvado e marcações', papel: 'superficie-jogo' }
const ITEM_BALNEARIOS: ItemVerificacao = { id: 'balnearios', etiqueta: 'Balneários' }
const ITEM_MARCAS_TUNEL: ItemVerificacao = { id: 'marcas-tunel', etiqueta: 'Marcas concorrentes — Túnel' }

function contextoBase(overrides: Partial<ContextoGeracaoBoj> = {}): ContextoGeracaoBoj {
  return {
    jogo: { numero: '123', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
    competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
    desporto: { registaEventos: true, catalogoVerificacoes: [ITEM_RELVADO, ITEM_BALNEARIOS, ITEM_MARCAS_TUNEL] },
    bibliotecaCampos: CAMPOS,
    valoresCampos: [],
    condicoesJogo: [],
    verificacoes: [],
    pontosValidar: [],
    registosBoj: [],
    eventos: [],
    nomeEquipaVisitada: 'Casa FC',
    nomeEquipaVisitante: 'Visitante FC',
    ...overrides,
  }
}

const CONFIG: ConfiguracaoBoj = {
  id: 'boletim-organizacao-jogo',
  nome: 'BOJ',
  cabecalho: [
    { id: 'jogo', etiqueta: 'Jogo' },
    { id: 'numero-jogo', etiqueta: 'N.º do Jogo' },
    { id: 'estadio', etiqueta: 'Estádio/Pavilhão' },
    { id: 'delegados', etiqueta: 'Delegados' },
    { id: 'resultado', etiqueta: 'Resultado' },
  ],
  seccoes: [
    {
      tipo: 'texto-livre',
      id: 'informacoes-gerais',
      titulo: 'Informações Gerais',
      condicoesReferenciadas: [{ condicaoId: 'emergencia-externa', etiqueta: 'Requisitos médicos mínimos' }],
      camposReferenciados: ['lotacao-esgotada', 'receita-bruta', 'espectadores'],
    },
    {
      tipo: 'agregada',
      id: 'condicoes-relvado',
      titulo: 'Condições do Relvado/Piso',
      alimentadoPor: [{ tipo: 'verificacaoPorPapel', papel: 'superficie-jogo' }, { tipo: 'pontosValidar' }, { tipo: 'registosBoj' }],
    },
    {
      tipo: 'agregada',
      id: 'condicoes-estadio',
      titulo: 'Condições do Estádio/Pavilhão',
      alimentadoPor: [{ tipo: 'verificacoesRestantes' }],
    },
    {
      tipo: 'agregada',
      id: 'marcas-concorrentes',
      titulo: 'Presença de marcas concorrentes',
      alimentadoPor: [{ tipo: 'verificacoesPorItens', itens: ['marcas-tunel'] }],
    },
    {
      tipo: 'subseccoes',
      id: 'organizacao',
      titulo: 'Organização',
      subseccoes: [
        { tipo: 'texto-livre', id: 'preparacao-jogo', titulo: 'Preparação do jogo', comEscala: true, camposReferenciados: ['rega', 'apanha-bolas'] },
      ],
    },
  ],
  outrosComentarios: {
    blocos: [
      { id: 'sem-fonte', origem: { tipo: 'manual' }, modelo: '{{qualquer}}' },
      {
        id: 'diretor',
        origem: { tipo: 'camposNomeados', campos: { nome: { campoId: 'diretor-campo', subCampo: 'nome' } } },
        modelo: 'Diretor de Campo indicado: {{nome}};',
      },
    ],
    informacoesAdicionais: [
      {
        id: 'elementos-organizacao',
        titulo: 'Elementos de organização de jogo',
        origem: { tipo: 'camposNomeados', campos: { diretor_campo: { campoId: 'diretor-campo' }, diretor_comunicacao: { campoId: 'diretor-imprensa' } } },
        ambito: 'por-equipa',
        modelo: '- {{equipa}}:\n{{lista_elementos}}',
        subFrase: '   - {{funcao}} - {{nome}}{{presente}}',
        funcoes: ['Diretor de Campo', 'Diretor de Comunicação'],
      },
      {
        id: 'ranking-puro-futebol',
        titulo: 'Ranking Puro Futebol',
        origem: { tipo: 'camposNomeados', campos: { ranking: { campoId: 'ranking-puro-futebol' } } },
        competicoes: ['liga-3-placard'],
        ambito: 'por-equipa',
        modelo: '- {{equipa}}: {{parcelas}} = {{total}}',
      },
      {
        id: 'mvp',
        titulo: 'MVP',
        origem: {
          tipo: 'camposNomeados',
          campos: { nome: { campoId: 'mvp', subCampo: 'nomeJogador' }, equipa: { campoId: 'mvp', subCampo: 'equipaJogador' } },
        },
        condicao: { id: 'mvp', quando: 'sim' },
        modelo: '- MVP: {{nome}} ({{equipa}});',
      },
      {
        id: 'so-liga-bpi',
        titulo: 'Só Liga BPI',
        origem: { tipo: 'camposNomeados', campos: { texto: { campoId: 'receita-bruta' } } },
        competicoes: ['liga-bpi'],
        modelo: 'Só Liga BPI: {{texto}};',
      },
    ],
  },
}

describe('gerarCabecalhoBoj', () => {
  it('resolve jogo/equipas, número, estádio', () => {
    const cabecalho = gerarCabecalhoBoj(CONFIG, contextoBase())
    const valores = Object.fromEntries(cabecalho.map((c) => [c.id, c.valor]))
    expect(valores.jogo).toBe('Casa FC - Visitante FC')
    expect(valores['numero-jogo']).toBe('123')
    expect(valores.estadio).toBe('Estádio Municipal')
  })

  it('delegados: junta os nomes de quem está presente no campo "delegado"', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'delegado', valor: true, nome: 'Ana Silva', estado: 'preenchido' },
    ]
    const cabecalho = gerarCabecalhoBoj(CONFIG, contextoBase({ valoresCampos }))
    expect(cabecalho.find((c) => c.id === 'delegados')?.valor).toBe('Ana Silva')
  })

  it('resultado: calculado a partir dos golos quando o desporto regista eventos', () => {
    const eventos: Evento[] = [
      { id: 'e1', jogoId: 'j1', tempo: '10:00', periodo: '1parte', tipo: 'golo', equipa: 'visitada', criadoEm: '' },
      { id: 'e2', jogoId: 'j1', tempo: '20:00', periodo: '1parte', tipo: 'golo', equipa: 'visitada', criadoEm: '' },
      { id: 'e3', jogoId: 'j1', tempo: '30:00', periodo: '2parte', tipo: 'golo', equipa: 'visitante', criadoEm: '' },
      { id: 'e4', jogoId: 'j1', tempo: '05:00', periodo: '1parte', tipo: 'cartao-amarelo', equipa: 'visitada', criadoEm: '' },
    ]
    const cabecalho = gerarCabecalhoBoj(CONFIG, contextoBase({ eventos }))
    expect(cabecalho.find((c) => c.id === 'resultado')?.valor).toBe('2 - 1')
  })

  it('resultado: fica em branco quando o desporto não regista eventos (futsal/praia)', () => {
    const cabecalho = gerarCabecalhoBoj(CONFIG, contextoBase({ desporto: { registaEventos: false, catalogoVerificacoes: [] } }))
    expect(cabecalho.find((c) => c.id === 'resultado')?.valor).toBe('')
  })

  it('resultado: fica em branco quando não há golos nenhuns registados, mesmo com registaEventos', () => {
    const cabecalho = gerarCabecalhoBoj(CONFIG, contextoBase({ eventos: [] }))
    expect(cabecalho.find((c) => c.id === 'resultado')?.valor).toBe('')
  })
})

describe('gerarSeccoesBoj — secção "texto-livre" sem Campo/pendente próprio (decisão 1, revista)', () => {
  it('uma linha "etiqueta: valor" só para os campos referenciados já preenchidos — nunca "Por preencher" (não são pendentes)', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'lotacao-esgotada', valor: true, estado: 'preenchido' }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ valoresCampos }))
    const informacoesGerais = seccoes.find((s) => s.id === 'informacoes-gerais')!
    expect(informacoesGerais.texto).toContain('Lotação esgotada: Sim')
    expect(informacoesGerais.texto).not.toContain('Por preencher')
    expect(informacoesGerais.texto).not.toContain('Receita Bruta')
  })

  it('campo tipo texto/numero: usa o valor tal como está, sem formatação extra', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'receita-bruta', valor: '1500€', estado: 'preenchido' },
      { id: '2', jogoId: 'j1', campoId: 'espectadores', valor: 2340, estado: 'preenchido' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ valoresCampos }))
    const texto = seccoes.find((s) => s.id === 'informacoes-gerais')!.texto
    expect(texto).toContain('Receita Bruta: 1500€')
    expect(texto).toContain('Espectadores: 2340')
  })
})

describe('gerarSeccoesBoj — secção "agregada" (decisão 2)', () => {
  it('sem nada de anómalo: escala "excelente", texto vazio', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'ok', fotos: [] }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    const relvado = seccoes.find((s) => s.id === 'condicoes-relvado')!
    expect(relvado.escala).toBe('excelente')
    expect(relvado.texto).toBe('')
  })

  it('verificação com anomalia: escala cai para "insatisfatorio" e a nota entra no texto', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar', fotos: [] }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    const relvado = seccoes.find((s) => s.id === 'condicoes-relvado')!
    expect(relvado.escala).toBe('insatisfatorio')
    expect(relvado.texto).toContain('Relva por cortar')
  })

  it('desporto-agnóstico: encontra a verificação pelo papel "superficie-jogo", nunca por um id fixo', () => {
    // Neste fixture o item com papel é "relvado", mas o motor nunca refere esse id diretamente.
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Buracos', fotos: [] }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toContain('Buracos')
  })

  it('"verificacoesRestantes": inclui tudo o que não tiver o papel superficie-jogo', () => {
    const verificacoes: Verificacao[] = [
      { id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva', fotos: [] },
      { id: 'v2', jogoId: 'j1', item: 'balnearios', estado: 'anomalia', nota: 'Sem água quente', fotos: [] },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).toContain('Sem água quente')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).not.toContain('Relva')
  })

  it('"verificacoesPorItens": agrega só os itens listados, com anomalia a entrar no texto', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'marcas-tunel', estado: 'anomalia', nota: 'Marca da Coca-Cola no túnel', fotos: [] }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    const marcas = seccoes.find((s) => s.id === 'marcas-concorrentes')!
    expect(marcas.escala).toBe('insatisfatorio')
    expect(marcas.texto).toContain('Marca da Coca-Cola no túnel')
  })

  it('"verificacoesPorItens": um item reclamado por esta secção nunca duplica em "verificacoesRestantes"', () => {
    const verificacoes: Verificacao[] = [
      { id: 'v1', jogoId: 'j1', item: 'marcas-tunel', estado: 'anomalia', nota: 'Marca concorrente', fotos: [] },
      { id: 'v2', jogoId: 'j1', item: 'balnearios', estado: 'anomalia', nota: 'Sem água quente', fotos: [] },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    expect(seccoes.find((s) => s.id === 'marcas-concorrentes')!.texto).toContain('Marca concorrente')
    const estadio = seccoes.find((s) => s.id === 'condicoes-estadio')!.texto
    expect(estadio).toContain('Sem água quente')
    expect(estadio).not.toContain('Marca concorrente')
  })

  it('pontosValidar por resolver entram na secção do relvado, com o desfecho', () => {
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Buraco junto à baliza', origem: 'jogo-anterior', desfecho: 'agravou-se' },
      { id: 'p2', jogoId: 'j1', descricao: 'Já resolvido', origem: 'jogo-anterior', desfecho: 'resolvido' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ pontosValidar }))
    const texto = seccoes.find((s) => s.id === 'condicoes-relvado')!.texto
    expect(texto).toContain('Buraco junto à baliza (agravou-se)')
    expect(texto).not.toContain('Já resolvido')
  })

  it('registosBoj com anomalia entram na secção do relvado; informações (não-anomalia) ficam de fora', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'jogo', fotos: [] },
      { id: 'r2', jogoId: 'j1', descricao: 'Nota neutra', anomalia: false, momento: 'jogo', fotos: [] },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ registosBoj }))
    const texto = seccoes.find((s) => s.id === 'condicoes-relvado')!.texto
    expect(texto).toContain('Relva encharcada')
    expect(texto).not.toContain('Nota neutra')
  })

  it('verificacao "na" (não aplicável) não conta para escala nem texto', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'na', fotos: [] }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ verificacoes }))
    const relvado = seccoes.find((s) => s.id === 'condicoes-relvado')!
    expect(relvado.escala).toBe('excelente')
    expect(relvado.texto).toBe('')
  })
})

describe('gerarSeccoesBoj — secção "texto-livre" (decisão 3)', () => {
  it('sem Campo/pendente próprio: compõe a partir de camposReferenciados, mostra escala quando comEscala', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'rega', valor: { estado: 'sim', texto: 'Antes do jogo' }, estado: 'preenchido' }]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ valoresCampos }))
    const preparacao = seccoes.find((s) => s.id === 'preparacao-jogo')!
    expect(preparacao.escala).toBe('excelente')
    expect(preparacao.texto).toContain('Rega: Sim — Antes do jogo')
  })

  it('sem nenhum campoReferenciado preenchido: texto vazio, mas a secção continua a existir (editável)', () => {
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase())
    const preparacao = seccoes.find((s) => s.id === 'preparacao-jogo')!
    expect(preparacao.texto).toBe('')
  })

  it('condicoesReferenciadas: "Sim"/"Não" derivados diretamente da condição, nunca uma pergunta própria', () => {
    const condicaoSim: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'sim' }]
    const seccoesSim = gerarSeccoesBoj(CONFIG, contextoBase({ condicoesJogo: condicaoSim }))
    expect(seccoesSim.find((s) => s.id === 'informacoes-gerais')!.texto).toContain('Requisitos médicos mínimos: Sim')

    const condicaoNao: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'nao' }]
    const seccoesNao = gerarSeccoesBoj(CONFIG, contextoBase({ condicoesJogo: condicaoNao }))
    expect(seccoesNao.find((s) => s.id === 'informacoes-gerais')!.texto).toContain('Requisitos médicos mínimos: Não')
  })

  it('condicoesReferenciadas: condição ainda não respondida — omitida, nunca "Sim"/"Não" adivinhado', () => {
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ condicoesJogo: [] }))
    expect(seccoes.find((s) => s.id === 'informacoes-gerais')!.texto).not.toContain('Requisitos médicos mínimos')
  })
})

describe('gerarOutrosComentarios', () => {
  it('bloco "manual" nunca entra no texto gerado automaticamente', () => {
    const texto = gerarOutrosComentarios(CONFIG, contextoBase())
    expect(texto).not.toContain('{{qualquer}}')
  })

  it('bloco camposNomeados sem valor nenhum: omitido (nunca uma linha vazia)', () => {
    const texto = gerarOutrosComentarios(CONFIG, contextoBase())
    expect(texto).not.toContain('Diretor de Campo indicado')
  })

  it('bloco camposNomeados com valor: {{placeholder}} substituído', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'João Costa', estado: 'preenchido' }]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ valoresCampos }))
    expect(texto).toContain('Diretor de Campo indicado: João Costa;')
  })

  it('informação adicional com competicoes: só entra na competição certa', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'receita-bruta', valor: '2000€', estado: 'preenchido' }]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ competicao: { id: 'liga-bpi', nome: 'Liga BPI', camposObrigatorios: [] }, valoresCampos }))
    expect(texto).toContain('Só Liga BPI: 2000€;')
  })

  it('informação adicional com competicoes: fora dessa competição, fica de fora mesmo com dados preenchidos', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'receita-bruta', valor: '2000€', estado: 'preenchido' }]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] }, valoresCampos }))
    expect(texto).not.toContain('Só Liga BPI')
  })

  it('informação adicional com condicao: só entra quando a condição resolve "sim"', () => {
    const semCondicao = gerarOutrosComentarios(CONFIG, contextoBase({ condicoesJogo: [] }))
    expect(semCondicao).not.toContain('MVP:')

    const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'mvp', estado: 'sim' }]
    const valoresCampos: ValorCampo[] = [
      {
        id: '1',
        jogoId: 'j1',
        campoId: 'mvp',
        estado: 'preenchido',
        valor: { smsRecebido: true, numeroJogador: '9', nomeJogador: 'Rui Costa', equipaJogador: 'visitada', minutoSms: '90', entregueA: 'Capitão', cerimoniaConforme: true },
      },
    ]
    const comCondicao = gerarOutrosComentarios(CONFIG, contextoBase({ condicoesJogo, valoresCampos }))
    expect(comCondicao).toContain('MVP: Rui Costa (Casa FC);')
  })

  it('ranking-puro-futebol: soma as parcelas por equipa, só quando há parcelas', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'ranking-puro-futebol', equipa: 'visitada', valor: ['10', '5', '3'], estado: 'preenchido' }]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ valoresCampos }))
    expect(texto).toContain('- Casa FC: 10 + 5 + 3 = 18')
    expect(texto).not.toContain('Visitante FC:')
  })

  it('elementos-organizacao: uma linha por função presente, agrupada por equipa', () => {
    const valoresCampos: ValorCampo[] = [
      // `diretor-campo` não é `ambito: 'por-equipa'` (tal como no seed real) — o mesmo valor
      // jogo-inteiro entra nas duas equipas.
      { id: '1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'Mário Alves', estado: 'preenchido' },
      // `diretor-imprensa` é `ambito: 'por-equipa'` — só a visitada tem nome respondido.
      { id: '2', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
      { id: '3', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitante', valor: false, estado: 'preenchido' },
    ]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ valoresCampos }))
    expect(texto).toContain('- Casa FC:')
    expect(texto).toContain('- Visitante FC:')
    expect(texto).toContain('Diretor de Campo - Mário Alves')
    expect(texto).toContain('Diretor de Comunicação - Ana Torres')
    // A equipa visitante (bloco final) só tem o "Diretor de Campo" (jogo-inteiro) — sem nome de comunicação (ausente).
    const blocoVisitante = texto.split('- Visitante FC:')[1]!
    expect(blocoVisitante).toContain('Diretor de Campo - Mário Alves')
    expect(blocoVisitante).not.toContain('Diretor de Comunicação')
  })

  it('inclui o marcador "INFORMAÇÕES ADICIONAIS" só quando há pelo menos uma informação adicional gerada', () => {
    const semNada = gerarOutrosComentarios(CONFIG, contextoBase({ competicao: { id: 'nenhuma-competicao-configurada', nome: 'Sem competição', camposObrigatorios: [] } }))
    expect(semNada).not.toContain('INFORMAÇÕES ADICIONAIS')
  })
})

describe('gerarBoj / textoCompletoBoj', () => {
  it('gerarBoj inclui sempre uma secção final "Outros comentários"', () => {
    const seccoes = gerarBoj(CONFIG, contextoBase())
    expect(seccoes.at(-1)?.id).toBe('outros-comentarios')
  })

  it('textoCompletoBoj junta cabeçalho e secções num texto só, com a escala no título quando existir', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar', fotos: [] }]
    const contexto = contextoBase({ verificacoes })
    const texto = textoCompletoBoj(gerarCabecalhoBoj(CONFIG, contexto), gerarBoj(CONFIG, contexto))
    expect(texto).toContain('Jogo: Casa FC - Visitante FC')
    expect(texto).toContain('Condições do Relvado/Piso — Insatisfatório')
    expect(texto).toContain('Relva por cortar')
  })
})

describe('integração com o seed real (seed/boletim-organizacao-jogo.json + seed/campos.json + seed/desportos.json)', () => {
  const configReal = bojSeedBruto as ConfiguracaoBoj
  const camposReal = camposSeedBruto.campos as Campo[]
  const desportosReal = desportosSeedBruto.desportos as Desporto[]
  const futebol = desportosReal.find((d) => d.id === 'futebol')!

  it('todos os campoId referenciados (secções, camposReferenciados, blocos, informações adicionais) existem na biblioteca', () => {
    const idsBiblioteca = new Set(camposReal.map((c) => c.id))
    const idsReferenciados = new Set<string>()

    for (const seccao of configReal.seccoes) {
      if (seccao.tipo === 'texto-livre') (seccao.camposReferenciados ?? []).forEach((id) => idsReferenciados.add(id))
      if (seccao.tipo === 'subseccoes') {
        for (const sub of seccao.subseccoes) {
          if (sub.tipo === 'texto-livre') (sub.camposReferenciados ?? []).forEach((id) => idsReferenciados.add(id))
        }
      }
    }
    for (const bloco of [...configReal.outrosComentarios.blocos, ...configReal.outrosComentarios.informacoesAdicionais]) {
      if (bloco.origem.tipo === 'camposNomeados') Object.values(bloco.origem.campos).forEach((ref) => idsReferenciados.add(ref.campoId))
    }

    const emFalta = [...idsReferenciados].filter((id) => !idsBiblioteca.has(id))
    expect(emFalta).toEqual([])
  })

  it('todos os ids de verificacoesPorItens existem no catálogo de verificações de cada desporto', () => {
    const idsReferenciados = new Set<string>()
    function coletar(seccoes: typeof configReal.seccoes) {
      for (const seccao of seccoes) {
        if (seccao.tipo === 'subseccoes') coletar(seccao.subseccoes as typeof configReal.seccoes)
        if (seccao.tipo === 'agregada') {
          for (const origem of seccao.alimentadoPor) {
            if (origem.tipo === 'verificacoesPorItens') origem.itens.forEach((id) => idsReferenciados.add(id))
          }
        }
      }
    }
    coletar(configReal.seccoes)

    for (const desporto of desportosReal) {
      const idsCatalogo = new Set(desporto.catalogoVerificacoes.map((i) => i.id))
      const emFalta = [...idsReferenciados].filter((id) => !idsCatalogo.has(id))
      expect(emFalta, `desporto "${desporto.id}"`).toEqual([])
    }
  })

  it('gera o BOJ completo, sem rebentar, a partir de um jogo vazio (nada preenchido)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const cabecalho = gerarCabecalhoBoj(configReal, contexto)
    const seccoes = gerarBoj(configReal, contexto)
    const texto = textoCompletoBoj(cabecalho, seccoes)

    expect(cabecalho.length).toBe(configReal.cabecalho.length)
    expect(seccoes.at(-1)?.id).toBe('outros-comentarios')
    expect(texto).toContain('Jogo: Casa FC - Visitante FC')
  })

  it('encontra a verificação da superfície de jogo do futebol pelo papel, sem id fixo', () => {
    const itemSuperficie = futebol.catalogoVerificacoes.find((i) => i.papel === 'superficie-jogo')
    expect(itemSuperficie?.id).toBe('relvado')
  })

  it('cabeçalho inclui "Competição", com o nome da própria competição', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const cabecalho = gerarCabecalhoBoj(configReal, contexto)
    expect(cabecalho.find((c) => c.id === 'competicao')?.valor).toBe('Liga 3 Placard')
  })

  it('"Organização da imprensa" (equipa visitada): mostra o Diretor de Comunicação da equipa visitada, mesmo sendo campo "por-equipa"', () => {
    // Bug real corrigido: `gerarSeccaoTextoLivre` procurava o valor sem indicar a equipa, nunca
    // encontrava nada num campo `ambito: 'por-equipa'` como `diretor-imprensa` (a linha gravada
    // tem sempre `equipa` definida).
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
      { id: '2', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitante', valor: true, nome: 'Nome Que Nunca Deve Aparecer', estado: 'preenchido' },
    ]
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos,
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const secImprensa = seccoes.find((s) => s.id === 'organizacao-imprensa')
    expect(secImprensa?.texto).toContain('Ana Torres')
    expect(secImprensa?.texto).not.toContain('Nome Que Nunca Deve Aparecer')
  })

  it('Equipa de Arbitragem: só entram as funções com valor — nem todos os desportos têm todas (AA1/AA2/VAR só em futebol)', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'arbitro-nome-associacao', valor: true, nome: 'Rui Oliveira / AF Porto', estado: 'preenchido' },
      { id: '2', jogoId: 'j1', campoId: 'aa1', valor: true, nome: 'Nuno Costa', estado: 'preenchido' },
      { id: '3', jogoId: 'j1', campoId: 'var', valor: 'Paulo Sousa', estado: 'preenchido' },
      { id: '4', jogoId: 'j1', campoId: 'cronometrista', valor: true, nome: 'Marta Lima', estado: 'preenchido' },
      // 2.º/3.º árbitro são de futsal/futebol de praia — nunca preenchidos num jogo de futebol, não podem aparecer.
    ]
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos,
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarOutrosComentarios(configReal, contexto)

    expect(texto).toContain('Equipa de Arbitragem')
    expect(texto).toContain('Árbitro: Rui Oliveira / AF Porto')
    expect(texto).toContain('1.º Assistente: Nuno Costa')
    expect(texto).toContain('VAR: Paulo Sousa')
    expect(texto).toContain('Cronometrista: Marta Lima')
    expect(texto).not.toContain('2.º Árbitro')
    expect(texto).not.toContain('{{')
  })

  it('sem nenhum elemento da equipa de arbitragem preenchido: bloco fica de fora, nunca um "{{lista_elementos}}" vazio', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarOutrosComentarios(configReal, contexto)
    expect(texto).not.toContain('Equipa de Arbitragem')
  })
})

describe('candidatosInsercaoBoj', () => {
  it('inclui todos os registos do BOJ, com o prefixo "Anomalia:" só quando marcado como anomalia', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'jogo', fotos: [] },
      { id: 'r2', jogoId: 'j1', descricao: 'Nota neutra', anomalia: false, momento: 'jogo', fotos: [] },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ registosBoj }))
    const textos = candidatos.map((c) => c.texto)
    expect(textos).toContain('Anomalia: Relva encharcada')
    expect(textos).toContain('Nota neutra')
  })

  it('regista as fotos de um RegistoBoj no candidato', () => {
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', descricao: 'Danos na bancada', anomalia: true, momento: 'jogo', fotos: ['foto1', 'foto2'] }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ registosBoj }))
    expect(candidatos.find((c) => c.id === 'r1')?.fotos).toEqual(['foto1', 'foto2'])
  })

  it('pontos a validar: só os que ainda não estão "resolvido"', () => {
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se' },
      { id: 'p2', jogoId: 'j1', descricao: 'Já resolvido', origem: 'jogo-anterior', desfecho: 'resolvido' },
      { id: 'p3', jogoId: 'j1', descricao: 'Sem desfecho ainda', origem: 'cloud-fpf' },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ pontosValidar }))
    const ids = candidatos.map((c) => c.id)
    expect(ids).toContain('p1')
    expect(ids).toContain('p3')
    expect(ids).not.toContain('p2')
  })

  it('verificações com anomalia entram como candidatos, com as fotos', () => {
    const verificacoes: Verificacao[] = [
      { id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar', fotos: ['fotoRelvado'] },
      { id: 'v2', jogoId: 'j1', item: 'balnearios', estado: 'ok', fotos: [] },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ verificacoes }))
    const candidatoRelvado = candidatos.find((c) => c.id === 'v1')
    expect(candidatoRelvado?.texto).toContain('Relva por cortar')
    expect(candidatoRelvado?.fotos).toEqual(['fotoRelvado'])
    expect(candidatos.some((c) => c.id === 'v2')).toBe(false)
  })

  it('campos obrigatórios da competição: um candidato por equipa quando ambito por-equipa, com o nome da equipa na etiqueta', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
    ]
    const contexto = contextoBase({
      valoresCampos,
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [{ campoRef: 'diretor-imprensa', momento: 'pos' }] },
    })
    const candidatos = candidatosInsercaoBoj(contexto).filter((c) => c.origem === 'campoCompeticao')
    expect(candidatos).toHaveLength(2)
    expect(candidatos.find((c) => c.texto.includes('Casa FC'))?.texto).toContain('Ana Torres')
    // Campo tipo "presenca" sem `ValorCampo` nenhum lê "Ausente" (mesmo comportamento de sempre
    // de `subValoresCampo` para este tipo) — "Por preencher" é só para os outros tipos (ver teste
    // seguinte), presença nunca teve um terceiro estado "por responder".
    expect(candidatos.find((c) => c.texto.includes('Visitante FC'))?.texto).toContain('Ausente')
  })

  it('campos obrigatórios da competição: aparecem sempre na lista, mesmo sem valor nenhum ainda ("Por preencher")', () => {
    const contexto = contextoBase({
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [{ campoRef: 'lotacao-esgotada', momento: 'pos' }] },
    })
    const candidatos = candidatosInsercaoBoj(contexto).filter((c) => c.origem === 'campoCompeticao')
    expect(candidatos).toHaveLength(1)
    expect(candidatos[0]?.texto).toBe('Lotação esgotada: Por preencher')
  })

  it('campo tipo "feedback" (correu-com-texto): sempre candidato quando preenchido, mesmo com resposta positiva', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'como-correu-media', valor: { estado: 'bem', motivo: null }, estado: 'preenchido' }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    expect(candidatos.some((c) => c.texto.includes('Como correu media?'))).toBe(true)
  })

  it('campo "ocorreu-com-texto": só candidato quando "não ocorreu", nunca quando ocorreu normalmente', () => {
    const ocorreu: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'acompanhar-media', valor: { estado: 'ocorreu', motivo: null }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: ocorreu })).some((c) => c.texto.includes('Acompanhar media'))).toBe(false)

    const naoOcorreu: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'acompanhar-media', valor: { estado: 'nao-ocorreu', motivo: 'Sem media presente' }, estado: 'preenchido' },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos: naoOcorreu }))
    expect(candidatos.some((c) => c.texto.includes('Acompanhar media'))).toBe(true)
  })

  it('campo "entregue-com-texto": só candidato quando "não entregue"', () => {
    const entregue: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'pedir-trofeu', valor: { estado: 'entregue', motivo: null }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: entregue })).some((c) => c.texto.includes('Pedir troféu'))).toBe(false)

    const naoEntregue: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'pedir-trofeu', valor: { estado: 'nao-entregue', motivo: 'Sem troféu' }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: naoEntregue })).some((c) => c.texto.includes('Pedir troféu'))).toBe(true)
  })

  it('campo "enviado-com-texto": só candidato quando "não enviado"', () => {
    const enviado: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'enviar-mensagem', valor: { estado: 'enviado', motivo: null }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: enviado })).some((c) => c.texto.includes('Enviar mensagem'))).toBe(false)

    const naoEnviado: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'enviar-mensagem', valor: { estado: 'nao-enviado', motivo: 'Sem rede' }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: naoEnviado })).some((c) => c.texto.includes('Enviar mensagem'))).toBe(true)
  })

  it('campo "sim-nao-com-texto-se-nao": só candidato quando "não"', () => {
    const sim: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'curiosidade', valor: { estado: 'sim', motivo: null }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: sim })).some((c) => c.texto.includes('Curiosidade'))).toBe(false)

    const nao: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'curiosidade', valor: { estado: 'nao', motivo: 'Sem curiosidade' }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: nao })).some((c) => c.texto.includes('Curiosidade'))).toBe(true)
  })

  it('campo "sim-nao-mal-usado": só candidato quando "mal-usado"', () => {
    const sim: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'marcador-eletrico', valor: { estado: 'sim', descricao: null }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: sim })).some((c) => c.texto.includes('Marcador elétrico'))).toBe(false)

    const malUsado: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'marcador-eletrico', valor: { estado: 'mal-usado', descricao: 'Números trocados' }, estado: 'preenchido' }]
    expect(candidatosInsercaoBoj(contextoBase({ valoresCampos: malUsado })).some((c) => c.texto.includes('Marcador elétrico'))).toBe(true)
  })

  it('campo "sim-nao-com-jogadores" (ex.: seleção para o controlo antidopagem): sempre candidato quando preenchido, com os nomes', () => {
    const valoresCampos: ValorCampo[] = [
      {
        id: '1',
        jogoId: 'j1',
        campoId: 'controlo-antidopagem',
        estado: 'preenchido',
        valor: { estado: 'sim', jogadorVisitada1: 'Jogador A', jogadorVisitada2: 'Jogador B', jogadorVisitante1: 'Jogador C', jogadorVisitante2: 'Jogador D' },
      },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    const candidato = candidatos.find((c) => c.texto.includes('Controlo Antidopagem'))
    expect(candidato?.texto).toContain('Jogador A')
    expect(candidato?.origem).toBe('feedback')
  })

  it('campo "obtido-com-jogador-treinador" (quem foi à flash interview): sempre candidato quando preenchido, com os nomes', () => {
    const valoresCampos: ValorCampo[] = [
      {
        id: '1',
        jogoId: 'j1',
        campoId: 'flash-interview',
        estado: 'preenchido',
        valor: { estado: 'obtido', jogadorVisitada: 'Jogador A', treinadorVisitada: 'Treinador A', jogadorVisitante: 'Jogador B', treinadorVisitante: 'Treinador B' },
      },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    const candidato = candidatos.find((c) => c.texto.includes('Quem vai à Flash interview'))
    expect(candidato?.texto).toContain('Jogador A')
  })

  it('campo "media-local": sempre candidato quando preenchido, com tipo e local', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'media', estado: 'preenchido', valor: { estado: 'sim', media: 'Flash Interview', local: 'Zona mista' } },
    ]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    const candidato = candidatos.find((c) => c.texto.includes('Media'))
    expect(candidato?.texto).toContain('Flash Interview')
  })

  it('campo "sim-nao-com-texto" (ex.: Rega): sempre candidato quando preenchido, mesmo sem ser "problema"', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'rega', estado: 'preenchido', valor: { estado: 'sim', texto: 'Antes do jogo' } }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    expect(candidatos.some((c) => c.texto === 'Rega: Sim — Antes do jogo')).toBe(true)
  })

  it('campo "sim-nao-com-numero" (ex.: N.º de apanha-bolas): sempre candidato quando preenchido', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 6 } }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    expect(candidatos.some((c) => c.texto.includes('N.º de apanha-bolas') && c.texto.includes('6'))).toBe(true)
  })

  it('campos puramente binários (sim-nao) nunca entram como candidatos "feedback" — nada a acrescentar além do próprio sim/não', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'lotacao-esgotada', valor: true, estado: 'preenchido' }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos })).filter((c) => c.origem === 'feedback')
    expect(candidatos).toHaveLength(0)
  })

  it('campo "lista-repetivel" (ex.: Ações do clube): candidato quando há pelo menos uma entrada, juntando-as', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'acoes-clube', estado: 'preenchido', valor: ['Sorteio de camisolas', 'Coreografia de boas-vindas'] }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    const candidato = candidatos.find((c) => c.texto.startsWith('Ações do clube'))
    expect(candidato?.texto).toBe('Ações do clube: Sorteio de camisolas; Coreografia de boas-vindas')
    expect(candidato?.origem).toBe('feedback')
  })

  it('campo "lista-repetivel" sem nenhuma entrada preenchida: nunca candidato', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'acoes-clube', estado: 'preenchido', valor: [] }]
    const candidatos = candidatosInsercaoBoj(contextoBase({ valoresCampos }))
    expect(candidatos.some((c) => c.texto.startsWith('Ações do clube'))).toBe(false)
  })

  it('nunca inclui ocorrências nem eventos — só do RO/cabeçalho (decisão 2.1)', () => {
    // candidatosInsercaoBoj nem recebe ocorrencias/eventos no ContextoGeracaoBoj — este teste
    // documenta a garantia estrutural: nenhuma origem de candidato pode ser 'ocorrencia'/'evento'.
    const candidatos = candidatosInsercaoBoj(contextoBase())
    const origens = new Set(candidatos.map((c) => c.origem))
    for (const origem of origens) {
      expect(['registoBoj', 'pontoValidar', 'verificacao', 'campoCompeticao', 'feedback']).toContain(origem)
    }
  })
})
