import { describe, expect, it } from 'vitest'
import {
  anexosPontosValidarAutoColocados,
  candidatosInsercaoBoj,
  fotosRegistosAutoColocados,
  gerarBoj,
  gerarCabecalhoBoj,
  gerarOutrosComentarios,
  gerarSeccoesBoj,
  textoCompletoBoj,
  type ContextoGeracaoBoj,
} from './geracaoBoj'
import type { ConfiguracaoBoj, SeccaoTextoLivre } from './boletim'
import type { Campo, ValorCampo } from './campo'
import type { Verificacao, PontoValidar, RegistoBoj, CondicaoJogo, Evento, SeccaoTextoRelatorio, Anexo } from './jogo'
import type { Desporto, ItemVerificacao } from './desporto'
import type { TemaDebriefing, EstadoItemDebriefing } from './debriefing'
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
  { id: 'marcador-eletrico', etiqueta: 'Marcador eletrónico', tipo: 'sim-nao-mal-usado' },
  { id: 'controlo-antidopagem', etiqueta: 'Controlo Antidopagem', tipo: 'sim-nao-com-jogadores' },
  { id: 'flash-interview', etiqueta: 'Quem vai à Flash interview', tipo: 'obtido-com-jogador-treinador' },
  { id: 'media', etiqueta: 'Media', tipo: 'media-local' },
  { id: 'acoes-clube', etiqueta: 'Ações do clube', tipo: 'lista-repetivel' },
  { id: 'acoes-fpf', etiqueta: 'Ações da FPF', tipo: 'lista-repetivel-com-momento' },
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
  outrosComentarios: {},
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
    expect(texto).toContain('Buraco junto à baliza (Agravou-se)')
    expect(texto).not.toContain('Já resolvido')
  })

  it('pontosValidar com "seccaoId" escolhido entram só nesse bloco, sem duplicar no mecanismo genérico', () => {
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se', seccaoId: 'marcas-concorrentes' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ pontosValidar }))
    expect(seccoes.find((s) => s.id === 'marcas-concorrentes')!.texto).toBe('Buraco (Agravou-se)')
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toBe('')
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

  it('registosBoj com "seccaoId" escolhido entram só nesse bloco, mesmo sem ser anomalia', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Bandeira em falta', anomalia: false, momento: 'jogo', fotos: [], seccaoId: 'marcas-concorrentes' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ registosBoj }))
    expect(seccoes.find((s) => s.id === 'marcas-concorrentes')!.texto).toBe('Bandeira em falta')
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toBe('')
  })

  it('registosBoj com "seccaoId" e anomalia: prefixo "Anomalia:" e agrava a escala do bloco escolhido', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Falta rede', anomalia: true, momento: 'jogo', fotos: [], seccaoId: 'marcas-concorrentes' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ registosBoj }))
    const marcas = seccoes.find((s) => s.id === 'marcas-concorrentes')!
    expect(marcas.texto).toBe('Anomalia: Falta rede')
    expect(marcas.escala).toBe('insatisfatorio')
  })

  it('registosBoj com "seccaoId" apontado para um bloco de Condições não entra também no outro pelo mecanismo genérico de anomalia', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Anomalia rara', anomalia: true, momento: 'jogo', fotos: [], seccaoId: 'condicoes-estadio' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ registosBoj }))
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toBe('')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).toBe('Anomalia: Anomalia rara')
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

  it('registosBoj com "seccaoId" também entram numa secção "texto-livre", a seguir aos campos referenciados', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'rega', valor: { estado: 'sim', texto: '' }, estado: 'preenchido' }]
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Combinado atraso na rega', anomalia: false, momento: 'pre', fotos: [], seccaoId: 'preparacao-jogo' },
    ]
    const seccoes = gerarSeccoesBoj(CONFIG, contextoBase({ valoresCampos, registosBoj }))
    expect(seccoes.find((s) => s.id === 'preparacao-jogo')!.texto).toContain('Combinado atraso na rega')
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
  it('sem template numerado para a competição: sem nenhum Registo do BOJ, fica vazio (pedido do utilizador: só anotações do BOJ e futuros campos fixos)', () => {
    const texto = gerarOutrosComentarios(CONFIG, contextoBase())
    expect(texto).toBe('')
  })

  it('sem template numerado: registosBoj com seccaoId "outros-comentarios" ou "danos" entram, com o prefixo "Anomalia:" só quando marcados como tal', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Nota final combinada com o clube', anomalia: false, momento: 'pos', fotos: [], seccaoId: 'outros-comentarios' },
      { id: 'r2', jogoId: 'j1', descricao: 'Rede rasgada', anomalia: true, momento: 'pos', fotos: [], seccaoId: 'danos' },
    ]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ registosBoj }))
    expect(texto).toContain('Nota final combinada com o clube')
    expect(texto).toContain('Anomalia: Rede rasgada')
  })

  it('sem template numerado: um registo sem seccaoId, ou atribuído a outro bloco, nunca aparece aqui', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Sem bloco escolhido', anomalia: false, momento: 'pos', fotos: [] },
      { id: 'r2', jogoId: 'j1', descricao: 'Atribuído a outra secção', anomalia: false, momento: 'pos', fotos: [], seccaoId: 'condicoes-relvado' },
    ]
    const texto = gerarOutrosComentarios(CONFIG, contextoBase({ registosBoj }))
    expect(texto).toBe('')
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

  it('textoCompletoBoj numera cada bloco a recomeçar em 1, incluindo "Outros comentários" (mesmo tratamento em todo o lado)', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Primeira nota', anomalia: false, momento: 'jogo', fotos: [], seccaoId: 'condicoes-relvado' },
      { id: 'r2', jogoId: 'j1', descricao: 'Segunda nota', anomalia: false, momento: 'jogo', fotos: [], seccaoId: 'condicoes-relvado' },
      { id: 'r3', jogoId: 'j1', descricao: 'Nota livre', anomalia: false, momento: 'jogo', fotos: [], seccaoId: 'outros-comentarios' },
    ]
    const contexto = contextoBase({ registosBoj })
    const texto = textoCompletoBoj(gerarCabecalhoBoj(CONFIG, contexto), gerarBoj(CONFIG, contexto))
    expect(texto).toContain('1. Primeira nota\n2. Segunda nota')
    const blocoOutros = texto.split('Outros comentários\n')[1]!
    expect(blocoOutros).toMatch(/^1\. /)
  })
})

describe('integração com o seed real (seed/boletim-organizacao-jogo.json + seed/campos.json + seed/desportos.json)', () => {
  const configReal = bojSeedBruto as ConfiguracaoBoj
  const camposReal = camposSeedBruto.campos as Campo[]
  const desportosReal = desportosSeedBruto.desportos as Desporto[]
  const futebol = desportosReal.find((d) => d.id === 'futebol')!

  it('"Informações Gerais": campos exatos e pela ordem pedida pelo utilizador — assistência (2 bullets: total e adeptos visitantes), receita bruta, lotação esgotada, televisionado, ecrã gigante, internet', () => {
    const informacoesGerais = configReal.seccoes.find((s) => s.id === 'informacoes-gerais')
    expect(informacoesGerais?.tipo).toBe('texto-livre')
    expect(informacoesGerais?.tipo === 'texto-livre' && informacoesGerais.camposReferenciados).toEqual([
      { campoId: 'assistencia', subCampo: 'total', etiqueta: 'Assistência' },
      { campoId: 'assistencia', subCampo: 'visitantes', etiqueta: 'Assistência de Adeptos Visitantes' },
      'receita-bruta',
      'lotacao-esgotada',
      { campoId: 'transmissao', apenasSeSim: true },
      'ecra-gigante',
      'internet',
    ])
  })

  it('"Ecrã Gigante" e "Internet" são "sim-nao-naoutilizado" (Sim/Não/Não utilizado) — pedido do utilizador para ambos', () => {
    expect(camposReal.find((c) => c.id === 'ecra-gigante')?.tipo).toBe('sim-nao-naoutilizado')
    expect(camposReal.find((c) => c.id === 'internet')?.tipo).toBe('sim-nao-naoutilizado')
  })

  it('"Informações Gerais": só entram os campos respondidos neste jogo — os não respondidos nunca aparecem (não eram aplicáveis)', () => {
    const informacoesGerais = configReal.seccoes.find((s) => s.id === 'informacoes-gerais')
    if (informacoesGerais?.tipo !== 'texto-livre') throw new Error('esperava-se texto-livre')
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'lotacao-esgotada', valor: true, estado: 'preenchido' },
      { id: '2', jogoId: 'j1', campoId: 'internet', valor: 'nao-utilizado', estado: 'preenchido' },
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
    const texto = seccoes.find((s) => s.id === 'informacoes-gerais')!.texto
    expect(texto).toContain('Lotação esgotada: Sim')
    expect(texto).toContain('Ligação à Internet — Sala de Delegado: Não utilizado')
    expect(texto).not.toContain('Assistência')
    expect(texto).not.toContain('Receita Bruta')
    expect(texto).not.toContain('Transmissão')
    expect(texto).not.toContain('Ecrã Gigante')
  })

  it('"Informações Gerais": Assistência entra sempre como 2 bullets separados — total e adeptos visitantes, pedido do utilizador ("apenas para o BOJ")', () => {
    const contextoComVisitantes: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'assistencia', valor: { total: 8000, visitantes: 350 }, estado: 'preenchido' }],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const textoComVisitantes = gerarSeccoesBoj(configReal, contextoComVisitantes).find((s) => s.id === 'informacoes-gerais')!.texto
    expect(textoComVisitantes).toContain('Assistência: 8000')
    expect(textoComVisitantes).toContain('Assistência de Adeptos Visitantes: 350')

    // Sem distinção de adeptos visitantes (competição/desporto que não a regista) — só o 1.º bullet.
    const contextoSemVisitantes: ContextoGeracaoBoj = {
      ...contextoComVisitantes,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'assistencia', valor: { total: 8000, visitantes: null }, estado: 'preenchido' }],
    }
    const textoSemVisitantes = gerarSeccoesBoj(configReal, contextoSemVisitantes).find((s) => s.id === 'informacoes-gerais')!.texto
    expect(textoSemVisitantes).toContain('Assistência: 8000')
    expect(textoSemVisitantes).not.toContain('Assistência de Adeptos Visitantes')
  })

  it('"Condições do Relvado/Piso": superfície de jogo e zona de aquecimento aparecem sempre (OK ou anomalia), nunca só quando há anomalia', () => {
    const contextoOk: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-placard-futsal', nome: 'Liga Placard (Futsal)', camposObrigatorios: [] },
      desporto: desportosReal.find((d) => d.id === 'futsal')!,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'pavimento', estado: 'ok', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'zona-aquecimento', estado: 'ok', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const textoOk = gerarSeccoesBoj(configReal, contextoOk).find((s) => s.id === 'condicoes-relvado')!.texto
    expect(textoOk).toContain('Pavimento e marcações: Excelente')
    expect(textoOk).toContain('Zona de aquecimento demarcada: Excelente')

    const contextoAnomalia: ContextoGeracaoBoj = {
      ...contextoOk,
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'pavimento', estado: 'anomalia', nota: 'Piso escorregadio', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'zona-aquecimento', estado: 'anomalia', nota: 'Sem marcação', fotos: [] },
      ],
    }
    const textoAnomalia = gerarSeccoesBoj(configReal, contextoAnomalia).find((s) => s.id === 'condicoes-relvado')!.texto
    expect(textoAnomalia).toContain('Pavimento e marcações: Piso escorregadio')
    expect(textoAnomalia).toContain('Zona de aquecimento demarcada: Sem marcação')
  })

  it('"Condições do Relvado/Piso": zona de aquecimento não aparece em futebol (nem no catálogo, nunca respondida) nem quando "na" — sem duplicar em nenhum outro bloco', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'ok', fotos: [] }],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toContain('Relvado e marcações: Excelente')
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).not.toContain('Zona de aquecimento')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).not.toContain('Zona de aquecimento')
  })

  it('"Condições do Relvado/Piso": campos diretos só entram se respondidos — Relvado Nível 1 (só futebol), Piso limpo/Piso FPF (só futsal), Rega (futebol/praia)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'relvado-nivel-1', valor: 'Bom', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'rega', valor: { estado: 'sim', texto: 'Antes do jogo' }, estado: 'preenchido' },
      ],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'condicoes-relvado')!.texto
    expect(texto).toContain('Relvado — Nível 1: Bom')
    expect(texto).toContain('Rega: Sim — Antes do jogo')
    expect(texto).not.toContain('Piso estava limpo')
    expect(texto).not.toContain('Estado do Piso FPF')
  })

  it('"Condições do Relvado/Piso": "Redes das balizas" só entra se houver anomalia, e nunca também em "Condições do Estádio/Pavilhão"', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'redes-balizas', estado: 'anomalia', nota: 'Rede rasgada', fotos: [] }],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toContain('Redes das balizas: Rede rasgada')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).not.toContain('Redes das balizas')

    // Sem anomalia: não aparece em lado nenhum.
    const contextoOk: ContextoGeracaoBoj = {
      ...contexto,
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'redes-balizas', estado: 'ok', fotos: [] }],
    }
    const seccoesOk = gerarSeccoesBoj(configReal, contextoOk)
    expect(seccoesOk.find((s) => s.id === 'condicoes-relvado')!.texto).not.toContain('Redes das balizas')
    expect(seccoesOk.find((s) => s.id === 'condicoes-estadio')!.texto).not.toContain('Redes das balizas')
  })

  it('"Condições do Estádio/Pavilhão": verificações continuam só se anomalia (via verificacoesRestantes), inclusive "Placa de substituição" (só existe no catálogo de futebol) e "Cabine do 4.º árbitro" (nos três desportos)', () => {
    const contextoFutebol: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'placa-substituicao', estado: 'anomalia', nota: 'Placa partida', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'cabine-4-arbitro-cronometrista', estado: 'anomalia', nota: 'Sem energia', fotos: [] },
        { id: 'v3', jogoId: 'j1', item: 'zona-estacionamento', estado: 'ok', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const textoFutebol = gerarSeccoesBoj(configReal, contextoFutebol).find((s) => s.id === 'condicoes-estadio')!.texto
    expect(textoFutebol).toContain('Placa de substituição: Placa partida')
    expect(textoFutebol).toContain('Cabine do 4.º árbitro/mesa do cronometrista/comando do placard: Sem energia')
    expect(textoFutebol).not.toContain('Zona de estacionamento')

    const praia = desportosReal.find((d) => d.id === 'futebol-praia')!
    const contextoPraia: ContextoGeracaoBoj = {
      ...contextoFutebol,
      desporto: praia,
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'cabine-4-arbitro-cronometrista', estado: 'anomalia', nota: 'Tenda em falta', fotos: [] }],
    }
    const textoPraia = gerarSeccoesBoj(configReal, contextoPraia).find((s) => s.id === 'condicoes-estadio')!.texto
    expect(textoPraia).toContain('Cabine do 4.º árbitro/mesa do cronometrista/comando do placard: Tenda em falta')
  })

  it('"Condições do Estádio/Pavilhão": Iluminação só entra quando a resposta foi "Sim" (nunca "Não"), com a descrição', () => {
    const contextoBase2: ContextoGeracaoBoj = {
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
    const contextoSim: ContextoGeracaoBoj = {
      ...contextoBase2,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'iluminacao', valor: { estado: 'sim', texto: 'Refletores ligados às 20h' }, estado: 'preenchido' }],
    }
    const textoSim = gerarSeccoesBoj(configReal, contextoSim).find((s) => s.id === 'condicoes-estadio')!.texto
    expect(textoSim).toContain('Iluminação: Sim — Refletores ligados às 20h')

    const contextoNao: ContextoGeracaoBoj = {
      ...contextoBase2,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'iluminacao', valor: { estado: 'nao', texto: '' }, estado: 'preenchido' }],
    }
    const textoNao = gerarSeccoesBoj(configReal, contextoNao).find((s) => s.id === 'condicoes-estadio')!.texto
    expect(textoNao).not.toContain('Iluminação')

    const textoSemResposta = gerarSeccoesBoj(configReal, contextoBase2).find((s) => s.id === 'condicoes-estadio')!.texto
    expect(textoSemResposta).not.toContain('Iluminação')
  })

  it('"Apoio Médico": já automático — Requisitos médicos mínimos (da condição), Entidade e N.º de elementos (campos), só se respondidos', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'em-entidade', valor: 'Cruz Vermelha', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'em-num-elementos', valor: 4, estado: 'preenchido' },
      ],
      condicoesJogo: [{ id: 'c1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'sim' }],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'apoio-medico')!.texto
    expect(texto).toContain('Requisitos médicos mínimos: Sim')
    expect(texto).toContain('Entidade: Cruz Vermelha')
    expect(texto).toContain('N.º de elementos: 4')

    // Nada respondido: secção vazia, nunca "Por preencher" nem "Sim"/"Não" adivinhado.
    const textoVazio = gerarSeccoesBoj(configReal, {
      ...contexto,
      valoresCampos: [],
      condicoesJogo: [],
    }).find((s) => s.id === 'apoio-medico')!.texto
    expect(textoVazio).toBe('')
  })

  it('"Organização de Segurança": Gestor de Segurança presente/ausente com o nome (campo `ambito: \'por-equipa\'` no guião, mesmo sem `ambito` declarado no `Campo` — bug real corrigido: sem `equipa: \'visitada\'` na referência, a secção gerava sempre vazia)', () => {
    const contextoPresente: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'gestor-seguranca', equipa: 'visitada', valor: true, nome: 'Carlos Mendes', estado: 'preenchido' }],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const textoPresente = gerarSeccoesBoj(configReal, contextoPresente).find((s) => s.id === 'organizacao-seguranca')!.texto
    expect(textoPresente).toContain('Gestor de Segurança: Presente — Carlos Mendes')

    const textoAusente = gerarSeccoesBoj(configReal, {
      ...contextoPresente,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'gestor-seguranca', equipa: 'visitada', valor: false, estado: 'preenchido' }],
    }).find((s) => s.id === 'organizacao-seguranca')!.texto
    expect(textoAusente).toContain('Gestor de Segurança: Ausente')

    const textoSemResposta = gerarSeccoesBoj(configReal, { ...contextoPresente, valoresCampos: [] }).find((s) => s.id === 'organizacao-seguranca')!.texto
    expect(textoSemResposta).toBe('')
  })

  it('"Organização de Segurança": N.º de ARDs (só se Sim) e N.º de elementos da polícia entram também aqui, mantidos nos outros locais onde já aparecem (pedido do utilizador)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 3 } },
        { id: '2', jogoId: 'j1', campoId: 'policiamento-obrigatorio', estado: 'preenchido', valor: { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 } },
      ],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'organizacao-seguranca')!.texto
    expect(texto).toContain('N.º de ARDs: Sim — 3')
    expect(texto).toContain('N.º de elementos da polícia: 12')

    // "N.º de ARDs: Não" não vale a pena aparecer — pedido explícito do utilizador.
    const semArds: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'nao', numero: null } }]
    const textoSemArds = gerarSeccoesBoj(configReal, { ...contexto, valoresCampos: semArds }).find((s) => s.id === 'organizacao-seguranca')!.texto
    expect(textoSemArds).not.toContain('ARDs')
  })

  it('"Preparação do jogo — Equipa Visitada": N.º de apanha-bolas e comportamento dos apanha-bolas aparecem sempre, com ou sem problemas, e "Protocolo multibolas" só se respondido (só existe em futebol)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'apanha-bolas', valor: { estado: 'sim', numero: 12 }, estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'comportamento-apanha-bolas', valor: { estado: 'com-problemas', motivo: 'Confusão numa recolha' }, estado: 'preenchido' },
      ],
      condicoesJogo: [{ id: 'c1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(texto).toContain('N.º de apanha-bolas: Sim — 12')
    expect(texto).toContain('Como foi o comportamento dos apanha-bolas (e protocolo multibolas, caso tenha sido adotado): Com problemas — Confusão numa recolha')
    expect(texto).toContain('Protocolo multibolas: Sim')

    // Comportamento "correu bem" também aparece (nunca só quando há problema).
    const textoBem = gerarSeccoesBoj(configReal, {
      ...contexto,
      valoresCampos: [{ id: '2', jogoId: 'j1', campoId: 'comportamento-apanha-bolas', valor: { estado: 'bem', motivo: null }, estado: 'preenchido' }],
    }).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(textoBem).toContain('Como foi o comportamento dos apanha-bolas (e protocolo multibolas, caso tenha sido adotado): Bem')

    // Sem condição respondida (ex.: futsal/praia, nunca a perguntam): nunca aparece "Protocolo multibolas".
    const semCondicao = gerarSeccoesBoj(configReal, { ...contexto, condicoesJogo: [] }).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(semCondicao).not.toContain('Protocolo multibolas')
  })

  it('"Preparação do jogo — Equipa Visitada": "Rega"/"Local de aquecimento"/"Cor dos coletes dos apanha-bolas" nunca aparecem aqui — bug real corrigido, "Rega" duplicava com "Condições do Relvado/Piso" (única fonte correta), os outros dois retirados a pedido do utilizador', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'rega', estado: 'preenchido', valor: { estado: 'sim', texto: 'Regado ao almoço' } },
        { id: '2', jogoId: 'j1', campoId: 'rega-sim-nao', valor: true, estado: 'preenchido' },
        { id: '3', jogoId: 'j1', campoId: 'local-aquecimento', valor: 'Bancada norte', estado: 'preenchido' },
        { id: '4', jogoId: 'j1', campoId: 'coletes-apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', texto: 'Amarelo' } },
      ],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(texto).not.toContain('Rega')
    expect(texto).not.toContain('Local de aquecimento')
    expect(texto).not.toContain('Cor dos coletes dos apanha-bolas')

    // "Rega" continua a aparecer normalmente em "Condições do Relvado/Piso" — só saiu de "Preparação do jogo".
    const textoRelvado = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'condicoes-relvado')!.texto
    expect(textoRelvado).toContain('Rega: Sim — Regado ao almoço')
  })

  it('"Preparação do jogo — Equipa Visitada": peanha/bandeirolas/portirredes só se anomalia, e nunca duplicam em "Condições do Estádio/Pavilhão"', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'peanha', estado: 'anomalia', nota: 'Peanha partida', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'bandeirolas-competicao', estado: 'ok', fotos: [] },
        { id: 'v3', jogoId: 'j1', item: 'porta-redes', estado: 'anomalia', nota: 'Rede solta', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const textoPreparacao = seccoes.find((s) => s.id === 'preparacao-jogo')!.texto
    expect(textoPreparacao).toContain('Existência de peanha: Peanha partida')
    expect(textoPreparacao).not.toContain('Existência das bandeirolas da competição')
    expect(textoPreparacao).toContain('Portiredes presentes e bem colocados: Rede solta')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).toBe('')
  })

  it('"Preparação do jogo — Equipa Visitada": "Portiredes" só existe no catálogo da Liga 3 Placard, nunca noutra competição de futebol', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-bpi', nome: 'Liga BPI', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'porta-redes', estado: 'anomalia', nota: 'Rede solta', fotos: [] }],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const desportosReal2 = desportosReal.find((d) => d.id === 'futebol')!
    const itemPortaRedes = desportosReal2.catalogoVerificacoes.find((i) => i.id === 'porta-redes')
    expect(itemPortaRedes?.competicoes).toEqual(['liga-3-placard'])
    // Nota: a exclusão real por competição acontece no checklist de Pré-jogo (nunca chega a existir
    // Verificacao para outra competição) — aqui simulamos o caso "excecional" de já existir uma
    // (dispositivo com dados antigos, por exemplo) só para confirmar que o BOJ não rebenta.
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(texto).toContain('Portiredes presentes e bem colocados: Rede solta')
  })

  it('"Preparação do jogo — Equipa Visitada": "Pedir troféu" só entra quando NÃO foi entregue, e só em Liga 3 Placard/Liga BPI', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'pedir-trofeu', valor: { estado: 'nao-entregue', motivo: 'Troféu não chegou a tempo' }, estado: 'preenchido' }],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(texto).toContain('Pedir troféu: Não entregue — Troféu não chegou a tempo')

    // Entregue: nunca aparece.
    const textoEntregue = gerarSeccoesBoj(configReal, {
      ...contexto,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'pedir-trofeu', valor: { estado: 'entregue', motivo: null }, estado: 'preenchido' }],
    }).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(textoEntregue).not.toContain('Pedir troféu')

    // Fora de Liga 3/BPI (ex.: Campeonato de Portugal): nunca aparece, mesmo não entregue.
    const textoOutraCompeticao = gerarSeccoesBoj(configReal, {
      ...contexto,
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
    }).find((s) => s.id === 'preparacao-jogo')!.texto
    expect(textoOutraCompeticao).not.toContain('Pedir troféu')
  })

  it('todos os campoId referenciados (secções, camposReferenciados, templates numerados) existem na biblioteca', () => {
    const idsBiblioteca = new Set(camposReal.map((c) => c.id))
    const idsReferenciados = new Set<string>()

    function coletarCamposReferenciados(refs: SeccaoTextoLivre['camposReferenciados']) {
      ;(refs ?? []).forEach((r) => idsReferenciados.add(typeof r === 'string' ? r : r.campoId))
    }
    for (const seccao of configReal.seccoes) {
      if (seccao.tipo === 'texto-livre' || seccao.tipo === 'agregada') coletarCamposReferenciados(seccao.camposReferenciados)
      if (seccao.tipo === 'subseccoes') {
        for (const sub of seccao.subseccoes) {
          if (sub.tipo === 'texto-livre' || sub.tipo === 'agregada') coletarCamposReferenciados(sub.camposReferenciados)
        }
      }
    }
    for (const template of configReal.outrosComentarios.templateNumerado ?? []) {
      for (const item of template.itens) coletarCamposReferenciados(item.campos)
    }

    const emFalta = [...idsReferenciados].filter((id) => !idsBiblioteca.has(id))
    expect(emFalta).toEqual([])
  })

  it('todos os ids de verificacoesPorItens existem no catálogo de verificações de PELO MENOS UM desporto (nunca um id inventado/erro de escrita) — nem todos têm de existir em TODOS os desportos, ex.: "zona-aquecimento" só em futsal/praia, nunca em futebol', () => {
    const idsReferenciados = new Set<string>()
    function coletar(seccoes: typeof configReal.seccoes) {
      for (const seccao of seccoes) {
        if (seccao.tipo === 'subseccoes') coletar(seccao.subseccoes as typeof configReal.seccoes)
        if (seccao.tipo === 'agregada') {
          for (const origem of seccao.alimentadoPor) {
            if (origem.tipo === 'verificacoesPorItens') origem.itens.forEach((id) => idsReferenciados.add(id))
          }
        }
        if (seccao.tipo === 'texto-livre') {
          ;(seccao.verificacoesReferenciadas ?? []).forEach((id) => idsReferenciados.add(id))
        }
      }
    }
    coletar(configReal.seccoes)

    const idsCatalogoQualquerDesporto = new Set(desportosReal.flatMap((d) => d.catalogoVerificacoes.map((i) => i.id)))
    const emFalta = [...idsReferenciados].filter((id) => !idsCatalogoQualquerDesporto.has(id))
    expect(emFalta).toEqual([])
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

  it('"Organização da imprensa": "Diretor de Comunicação" aponta sempre "Ver Outros comentários" (agora um campo fixo universal de "Outros comentários", qualquer competição — nunca duplicado aqui)', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
    ]
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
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
    expect(secImprensa?.texto).toContain('Diretor de Comunicação: Ver Outros comentários')
    expect(secImprensa?.texto).not.toContain('Ana Torres')
  })

  it('"Organização da imprensa": para a Liga 3 Placard, "Diretor de Comunicação"/"Ações do clube" apontam para "Ver Outros comentários" em vez de duplicar o valor (já repetidos no template numerado)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
        {
          id: '2',
          jogoId: 'j1',
          campoId: 'acoes-clube',
          estado: 'preenchido',
          valor: [{ texto: 'Sorteio de camisolas', momento: 'antes' }],
        },
      ],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(texto).toContain('Diretor de Comunicação: Ver Outros comentários')
    expect(texto).toContain('Ações do clube: Ver Outros comentários')
    expect(texto).not.toContain('Ana Torres')
    expect(texto).not.toContain('Sorteio de camisolas')
  })

  it('"Diretor de Comunicação Visitado" (campo fixo, "Outros comentários"): nunca aparece como "Ausente" só por nunca ter sido respondido (bug real corrigido em subValoresCampo, tipo "presenca")', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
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
    expect(texto).not.toContain('Diretor de Comunicação')

    // Explicitamente marcado como ausente (ao contrário de nunca respondido): aí sim aparece "Ausente".
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: false, estado: 'preenchido' }]
    const textoAusente = gerarOutrosComentarios(configReal, { ...contexto, valoresCampos })
    expect(textoAusente).toContain('Diretor de Comunicação Visitado: Ausente')
  })

  it('"Organização da imprensa — Equipa Visitada": existência de ações promocionais e Ações do clube/FPF aparecem sempre, com ou sem problemas (futebol: "acoes-clube" com momento por entrada)', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'acoes-clube',
          estado: 'preenchido',
          valor: [
            { texto: 'Sorteio de camisolas', momento: 'antes' },
            { texto: 'Coreografia', momento: 'intervalo' },
            { texto: 'Ativação de patrocinador', momento: 'decorrer' },
          ],
        },
        { id: '2', jogoId: 'j1', campoId: 'acoes-fpf', estado: 'preenchido', valor: [{ texto: 'Painel Puro Futebol', momento: 'intervalo' }] },
      ],
      condicoesJogo: [{ id: 'c1', jogoId: 'j1', condicaoId: 'acoes-promocionais', estado: 'sim' }],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(texto).toContain('Existência de ações promocionais: Sim')
    expect(texto).toContain(
      'Ações do clube: Sorteio de camisolas (Antes do jogo); Coreografia (Durante o intervalo); Ativação de patrocinador (No decorrer de todo o jogo)',
    )
    expect(texto).toContain('Ações da FPF: Painel Puro Futebol (Durante o intervalo)')
  })

  it('"Organização da imprensa — Equipa Visitada": futsal/futebol de praia usam "Ações do clube — antes"/"— ao intervalo" (dois campos separados), nunca "acoes-clube" (só futebol)', () => {
    const futsal = desportosReal.find((d) => d.id === 'futsal')!
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      // Liga Feminina Placard, não Liga Placard (Futsal) — nesta última "Ações do clube — antes"/
      // "— ao intervalo" apontam "Ver Outros comentários" (repetidos no template numerado, ver
      // teste próprio mais abaixo), nunca duplicados aqui.
      competicao: { id: 'liga-feminina-placard', nome: 'Liga Feminina Placard (Futsal)', camposObrigatorios: [] },
      desporto: futsal,
      bibliotecaCampos: camposReal,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'acoes-clube-antes', estado: 'preenchido', valor: ['Sorteio de camisolas'] },
        { id: '2', jogoId: 'j1', campoId: 'acoes-clube-final', estado: 'preenchido', valor: ['Coreografia'] },
      ],
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(texto).toContain('Ações promocionais do clube — antes do jogo: Sorteio de camisolas')
    expect(texto).toContain('Ações promocionais do clube — ao intervalo: Coreografia')
    expect(texto).not.toContain('Ações do clube:')

    // Confirma a correção da etiqueta na própria biblioteca (não só neste teste).
    expect(camposReal.find((c) => c.id === 'acoes-clube-final')?.etiqueta).toBe('Ações promocionais do clube — ao intervalo')
  })

  it('"Organização da imprensa — Equipa Visitada": Ações do clube/FPF nunca aparecem se não houver nenhuma ação (já era o comportamento, confirmado pelo utilizador)', () => {
    const contextoBase2: ContextoGeracaoBoj = {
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

    // Campo nunca tocado: nem chega a existir ValorCampo.
    const textoSemNada = gerarSeccoesBoj(configReal, contextoBase2).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(textoSemNada).not.toContain('Ações do clube')
    expect(textoSemNada).not.toContain('Ações da FPF')

    // Lista vazia (delegado abriu o campo mas nunca adicionou nada).
    const textoListaVazia = gerarSeccoesBoj(configReal, {
      ...contextoBase2,
      valoresCampos: [
        { id: '1', jogoId: 'j1', campoId: 'acoes-clube', estado: 'preenchido', valor: [] },
        { id: '2', jogoId: 'j1', campoId: 'acoes-fpf', estado: 'preenchido', valor: [] },
      ],
    }).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(textoListaVazia).not.toContain('Ações do clube')
    expect(textoListaVazia).not.toContain('Ações da FPF')

    // Entrada "+ Adicionar" tocada mas nunca escrita (texto em branco).
    const textoEntradaVazia = gerarSeccoesBoj(configReal, {
      ...contextoBase2,
      valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'acoes-clube', estado: 'preenchido', valor: [{ texto: '', momento: null }] }],
    }).find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(textoEntradaVazia).not.toContain('Ações do clube')
  })

  it('"Organização da imprensa — Equipa Visitada": backdrop da flash interview e fotógrafos/repórteres/TV só entram se houver anomalia, nunca também em "Condições do Estádio/Pavilhão"', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'backdrop-flash', estado: 'anomalia', nota: 'Backdrop rasgado', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'fotografos-reporteres-tv', estado: 'anomalia', nota: 'Sem coletes', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const textoImprensa = seccoes.find((s) => s.id === 'organizacao-imprensa')!.texto
    expect(textoImprensa).toContain('Existência de backdrop da flash interview: Backdrop rasgado')
    expect(textoImprensa).toContain('Fotógrafos/Repórteres/Operadores de TV credenciados, com coletes e bem posicionados: Sem coletes')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).toBe('')

    // Sem anomalia: não aparece em lado nenhum.
    const seccoesOk = gerarSeccoesBoj(configReal, {
      ...contexto,
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'backdrop-flash', estado: 'ok', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'fotografos-reporteres-tv', estado: 'ok', fotos: [] },
      ],
    })
    expect(seccoesOk.find((s) => s.id === 'organizacao-imprensa')!.texto).not.toContain('backdrop')
    expect(seccoesOk.find((s) => s.id === 'organizacao-imprensa')!.texto).not.toContain('Fotógrafos')
  })

  it('"Presença de marcas concorrentes com as marcas dos patrocinadores": os 4 itens aparecem sempre — "Não" quando OK (não "Excelente"), com a descrição quando há marcas concorrentes', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'marcas-tunel', estado: 'ok', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'marcas-bancos-suplentes', estado: 'anomalia', nota: 'Marca da Pepsi no banco', fotos: [] },
        { id: 'v3', jogoId: 'j1', item: 'marcas-1a-linha-bancadas', estado: 'ok', fotos: [] },
        { id: 'v4', jogoId: 'j1', item: 'marcas-2a-linha-bancadas', estado: 'anomalia', nota: 'Cartaz de patrocinador rival', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'marcas-concorrentes')!.texto
    expect(texto).toContain('Marcas concorrentes — Túnel: Não')
    expect(texto).toContain('Marcas concorrentes — Bancos de suplentes: Marca da Pepsi no banco')
    expect(texto).toContain('Marcas concorrentes — 1.ª linha ou muro de bancadas: Não')
    expect(texto).toContain('Marcas concorrentes — 2.ª linha ou muro de bancadas: Cartaz de patrocinador rival')
    expect(texto).not.toContain('Excelente')
  })

  it('"Publicidade das competições": os 4 itens aparecem sempre — "Sim" quando OK (não "Excelente"), com a descrição quando há anomalia, nunca quando "N/A"', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [
        { id: 'v1', jogoId: 'j1', item: 'publicidade-1a-linha', estado: 'ok', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'publicidade-flash', estado: 'anomalia', nota: 'Painel caído', fotos: [] },
        { id: 'v3', jogoId: 'j1', item: 'publicidade-conferencia-imprensa', estado: 'na', fotos: [] },
        { id: 'v4', jogoId: 'j1', item: 'publicidade-zona-mista', estado: 'ok', fotos: [] },
      ],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'publicidade-competicoes')!.texto
    expect(texto).toContain('1.ª linha de publicidade: Sim')
    expect(texto).toContain('Publicidade das competições — Flash: Painel caído')
    expect(texto).not.toContain('Conferência de Imprensa')
    expect(texto).toContain('Publicidade das competições — Zona mista: Sim')
    expect(texto).not.toContain('Excelente')
  })

  it('"Publicidade das competições": uma nota associada a um item "OK" (hoje o checklist não permite, mas o motor já suporta) substitui "Sim"', () => {
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'publicidade-1a-linha', estado: 'ok', nota: 'Instalada com o logótipo novo da época', fotos: [] }],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'publicidade-competicoes')!.texto
    expect(texto).toContain('1.ª linha de publicidade: Instalada com o logótipo novo da época')
    expect(texto).not.toContain(': Sim')
  })

  it('"Outros comentários" numa competição sem template numerado (ex.: Campeonato de Portugal): fica com os campos fixos (ex.: Diretor de Campo) e os Registos do BOJ, nunca o conteúdo do antigo mecanismo (Equipa de Arbitragem, Elementos de organização, etc. — retirado a pedido do utilizador: "este bloco vai ter o que vier das anotações do BOJ e dos campos fixos que ainda vou definir")', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'arbitro-nome-associacao', valor: true, nome: 'Rui Oliveira / AF Porto', estado: 'preenchido' },
      { id: '2', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'Mário Alves', estado: 'preenchido' },
    ]
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Nota livre qualquer', anomalia: false, fotos: [], seccaoId: 'outros-comentarios' }]
    const contexto: ContextoGeracaoBoj = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos,
      condicoesJogo: [],
      verificacoes: [],
      pontosValidar: [],
      registosBoj,
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const texto = gerarOutrosComentarios(configReal, contexto)
    expect(texto).toBe('Diretor de Campo: Presente — Mário Alves\nNota livre qualquer')
    expect(texto).not.toContain('Equipa de Arbitragem')
    expect(texto).not.toContain('Rui Oliveira')
    expect(texto).not.toContain('Elementos de organização')
  })

  describe('"Outros comentários": campos fixos (não específicos de competição) — pedido do utilizador: "campos que não são da competição... devem estar sempre... na raiz do bloco quando não há template/campos da competição"', () => {
    function contextoCampeonatoPortugal(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
        jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
        competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] },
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
        ...parcial,
      }
    }

    it('controlo antidopagem: "se houve" só aparece quando Sim, "como correu" só aparece quando houve', () => {
      const semNada = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({}))
      expect(semNada).not.toContain('Controlo Antidopagem')
      expect(semNada).not.toContain('controlo antidopagem')

      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'controlo-antidopagem',
          estado: 'preenchido',
          valor: { estado: 'sim', jogadorVisitada1: 'João Silva', jogadorVisitada2: 'Pedro Alves', jogadorVisitante1: 'Rui Marques', jogadorVisitante2: 'Carlos Nunes' },
        },
        { id: '2', jogoId: 'j1', campoId: 'como-correu-controlo-antidopagem', estado: 'preenchido', valor: { estado: 'bem', motivo: null } },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Controlo Antidopagem: Sim — João Silva, Pedro Alves, Rui Marques, Carlos Nunes')
      expect(texto).toContain('Como correu o controlo antidopagem: Bem')
    })

    it('flash interview: jogadores/treinadores participantes, e como correu media — todos só se respondidos', () => {
      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'saber-quem-vai-flash-interview',
          estado: 'preenchido',
          valor: { estado: 'obtido', jogadorVisitada: 'João Silva', treinadorVisitada: 'Carlos Nunes', jogadorVisitante: 'Pedro Alves', treinadorVisitante: 'Rui Marques' },
        },
        { id: '2', jogoId: 'j1', campoId: 'como-correu-media', estado: 'preenchido', valor: { estado: 'bem', motivo: null } },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Jogadores na Flash interview: João Silva, Pedro Alves')
      expect(texto).toContain('Treinadores na Flash interview: Carlos Nunes, Rui Marques')
      expect(texto).toContain('Como correu media: Bem')
    })

    it('MVP e Ranking Puro Futebol NUNCA são campos fixos — só se aplicam à Liga 3/BPI, que já os têm no próprio template (evita duplicar)', () => {
      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'mvp',
          estado: 'preenchido',
          valor: { smsRecebido: true, nomeJogador: 'Rui Costa', numeroJogador: '9', equipaJogador: 'visitada', minutoSms: '90', entregueA: 'Capitão', cerimoniaConforme: true },
        },
        { id: '2', jogoId: 'j1', campoId: 'ranking-puro-futebol', equipa: 'visitada', estado: 'preenchido', valor: ['1', '2'] },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).not.toContain('MVP')
      expect(texto).not.toContain('Ranking Puro Futebol')
      expect(texto).not.toContain('Rui Costa')
    })

    it('Diretor de Campo: presença e nome', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'Mário Alves', estado: 'preenchido' }]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Diretor de Campo: Presente — Mário Alves')
    })

    it('Diretores de Comunicação visitado/visitante (nomes distintos, por equipa)', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitante', valor: true, nome: 'Bruno Sousa', estado: 'preenchido' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Diretor de Comunicação Visitado: Presente — Ana Torres')
      expect(texto).toContain('Diretor de Comunicação Visitante: Presente — Bruno Sousa')
    })

    it('Delegados de cada equipa (por-equipa, diferente do(s) delegado(s) FPF do cabeçalho)', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'delegado', equipa: 'visitada', valor: true, nome: 'Carla Reis', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'delegado', equipa: 'visitante', valor: true, nome: 'Diogo Pinto', estado: 'preenchido' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Delegado da Equipa Visitada: Presente — Carla Reis')
      expect(texto).toContain('Delegado da Equipa Visitante: Presente — Diogo Pinto')
    })

    it('Comandante da Força Policial e n.º de elementos (só se existir policiamento — não respondido, não aparece)', () => {
      const semPoliciamento = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({}))
      expect(semPoliciamento).not.toContain('Comandante')
      expect(semPoliciamento).not.toContain('elementos da polícia')

      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'comandante-forca-policial', valor: true, nome: 'Insp. Ferreira', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'policiamento-obrigatorio', estado: 'preenchido', valor: { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 } },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Comandante da Força Policial: Presente — Insp. Ferreira')
      expect(texto).toContain('N.º de elementos da polícia: 12')
    })

    it('Responsável da Emergência Médica', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'responsavel-emergencia-medica', valor: true, nome: 'Dra. Marta Lima', estado: 'preenchido' }]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('Responsável da Emergência Médica: Presente — Dra. Marta Lima')
    })

    it('N.º de ARDs e N.º de PCSs: só aparecem se a resposta for Sim — "Não" não vale a pena aparecer (pedido do utilizador, exemplo real: "N.º de PCSs: Não")', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 3 } },
        { id: '2', jogoId: 'j1', campoId: 'num-pcss', estado: 'preenchido', valor: { estado: 'sim', numero: 4 } },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))
      expect(texto).toContain('N.º de ARDs: Sim — 3')
      expect(texto).toContain('N.º de PCSs: Sim — 4')

      const valoresNao: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'nao', numero: null } },
        { id: '2', jogoId: 'j1', campoId: 'num-pcss', estado: 'preenchido', valor: { estado: 'nao', numero: null } },
      ]
      const textoNao = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos: valoresNao }))
      expect(textoNao).not.toContain('ARDs')
      expect(textoNao).not.toContain('PCSs')
    })

    it('num-ards fica de fora dos campos fixos na Liga 3 Placard e na Liga Next Gen — já têm "Segurança" no próprio template', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 3 } }]
      const textoLiga3 = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ competicao: { id: 'liga-next-gen', nome: 'Liga Next Gen', camposObrigatorios: [] }, valoresCampos }))
      // "Segurança" (item 2 do template da Liga Next Gen) mostra o ARD, mas não deve haver DUPLICAÇÃO em "Outros comentários".
      const partesOutros = textoLiga3.split(/\d+\. Outros comentários/)[1] ?? ''
      expect(partesOutros).not.toContain('N.º de ARDs')
    })

    it('Transmissão de TV: apenasSeSim tanto em "Informações Gerais" como em "Outros comentários" (duplicado de propósito, pedido do utilizador)', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'transmissao', estado: 'preenchido', valor: { estado: 'sim', texto: 'TV aberta' } }]
      const contexto = contextoCampeonatoPortugal({ valoresCampos })
      const textoInformacoesGerais = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'informacoes-gerais')!.texto
      const textoOutros = gerarOutrosComentarios(configReal, contexto)
      expect(textoInformacoesGerais).toContain('Transmissão: Sim — TV aberta')
      expect(textoOutros).toContain('Transmissão: Sim — TV aberta')

      const valoresNao: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'transmissao', estado: 'preenchido', valor: { estado: 'nao', texto: null } }]
      const contextoNao = contextoCampeonatoPortugal({ valoresCampos: valoresNao })
      expect(gerarSeccoesBoj(configReal, contextoNao).find((s) => s.id === 'informacoes-gerais')!.texto).not.toContain('Transmissão')
      expect(gerarOutrosComentarios(configReal, contextoNao)).not.toContain('Transmissão')
    })

    it('Presenças relevantes (coordenador, avaliador, presidente): mostra os nomes capturados na condição, nunca "Sim"/"Não"', () => {
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'presenca-relevante', estado: 'sim', nomes: ['Eng. Costa', 'Dra. Silva'] }]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ condicoesJogo }))
      expect(texto).toContain('Presenças relevantes: Eng. Costa, Dra. Silva')

      const semNomes: CondicaoJogo[] = [{ id: 'c2', jogoId: 'j1', condicaoId: 'presenca-relevante', estado: 'nao' }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ condicoesJogo: semNomes }))).not.toContain('Presenças relevantes')
    })

    it('temas do Debriefing final: campos negativos + confirmações com problema + temas manuais, sem os "oculto" — mas NUNCA Registos do BOJ/verificações/pontos a validar (já entram no BOJ pelos seus próprios mecanismos, duplicava)', () => {
      const valoresCampos: ValorCampo[] = [
        // `lotacao-esgotada` sim-nao: "Sim" é o estado negativo (lotação esgotada é um problema a reportar no debrief).
        { id: '1', jogoId: 'j1', campoId: 'lotacao-esgotada', valor: true, estado: 'preenchido' },
      ]
      const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', momento: 'jogo', descricao: 'Já no BOJ, não deve duplicar no debrief', anomalia: true, fotos: [] }]
      const temasDebriefing: TemaDebriefing[] = [
        { id: 't1', jogoId: 'j1', texto: 'Tema manual a discutir', criadoEm: '2026-08-15T10:00:00.000Z' },
        { id: 't2', jogoId: 'j1', texto: 'Tema manual removido', criadoEm: '2026-08-15T10:00:00.000Z' },
      ]
      const estadosItemDebriefing: EstadoItemDebriefing[] = [{ id: 'j1:tema:t2', jogoId: 'j1', itemId: 'tema:t2', oculto: true }]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos, registosBoj, temasDebriefing, estadosItemDebriefing }))
      expect(texto).toContain('Tema manual a discutir')
      expect(texto).not.toContain('Tema manual removido')
      expect(texto).not.toContain('Já no BOJ, não deve duplicar no debrief')
    })

    it('num template numerado (ex.: Liga Next Gen), os campos fixos entram como sub-linhas do item "Outros comentários" — nunca de "Danos" nem de outro cabeçalho', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'diretor-campo', valor: true, nome: 'Mário Alves', estado: 'preenchido' }]
      const contexto = contextoCampeonatoPortugal({ competicao: { id: 'liga-next-gen', nome: 'Liga Next Gen', camposObrigatorios: [] }, valoresCampos })
      const texto = gerarOutrosComentarios(configReal, contexto)
      const indiceOutros = texto.indexOf('Outros comentários')
      const indiceDiretor = texto.indexOf('Diretor de Campo')
      expect(indiceDiretor).toBeGreaterThan(indiceOutros)
      expect(texto).toMatch(/\d+\.\d+\. Diretor de Campo: Presente — Mário Alves/)
    })

    it('VAR (futebol)/VR (futsal): verificações, só em caso de anomalia — nunca quando OK', () => {
      const verificacoesOk: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'verificacao-var', estado: 'ok', fotos: [] }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ verificacoes: verificacoesOk }))).not.toContain('VAR')

      const verificacoesAnomalia: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'verificacao-var', estado: 'anomalia', nota: 'Falha de imagem', fotos: [] }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ verificacoes: verificacoesAnomalia }))).toContain('VAR: Falha de imagem')

      const futsal = desportosReal.find((d) => d.id === 'futsal')!
      const vrAnomalia: Verificacao[] = [{ id: 'v2', jogoId: 'j1', item: 'verificacao-vr', estado: 'anomalia', nota: 'Câmara desalinhada', fotos: [] }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ desporto: futsal, verificacoes: vrAnomalia }))).toContain('VR: Câmara desalinhada')
    })

    it('Procedimentos de segurança / Venda de bebidas alcoólicas: verificações partilhadas pelos 3 desportos, só em caso de anomalia', () => {
      const verificacoes: Verificacao[] = [
        { id: 'v1', jogoId: 'j1', item: 'procedimentos-seguranca', estado: 'anomalia', nota: 'Fila sem controlo', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'venda-bebidas-alcoolicas', estado: 'ok', fotos: [] },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ verificacoes }))
      expect(texto).toContain('Procedimentos de segurança (controlo de ingressos e segregação de adeptos): Fila sem controlo')
      expect(texto).not.toContain('Venda de bebidas alcoólicas')
    })

    it('dedup: VAR/VR/Procedimentos de segurança/Venda de bebidas alcoólicas nunca duplicam em "Condições do Estádio/Pavilhão" (verificacoesRestantes)', () => {
      const verificacoes: Verificacao[] = [
        { id: 'v1', jogoId: 'j1', item: 'verificacao-var', estado: 'anomalia', nota: 'Falha de imagem', fotos: [] },
        { id: 'v2', jogoId: 'j1', item: 'venda-bebidas-alcoolicas', estado: 'anomalia', nota: 'Venda sem licença', fotos: [] },
      ]
      const contexto = contextoCampeonatoPortugal({ verificacoes })
      const textoEstadio = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'condicoes-estadio')!.texto
      expect(textoEstadio).not.toContain('VAR')
      expect(textoEstadio).not.toContain('bebidas alcoólicas')
      expect(gerarOutrosComentarios(configReal, contexto)).toContain('VAR: Falha de imagem')
      expect(gerarOutrosComentarios(configReal, contexto)).toContain('Venda sem licença')
    })

    it('Acompanhar media / Acompanhar controlo antidopagem / Controlo da disciplina com a equipa de arbitragem / Fazer e enviar lineup final: só aparecem quando algo correu mal (nunca quando "Ocorreu"/"Entregue")', () => {
      const valoresBem: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'acompanhar-media', estado: 'preenchido', valor: { estado: 'ocorreu', motivo: null } },
        { id: '2', jogoId: 'j1', campoId: 'acompanhar-controlo-antidopagem', estado: 'preenchido', valor: { estado: 'ocorreu', motivo: null } },
        { id: '3', jogoId: 'j1', campoId: 'controlo-disciplina-arbitragem', estado: 'preenchido', valor: { estado: 'ocorreu', motivo: null } },
        { id: '4', jogoId: 'j1', campoId: 'fazer-enviar-lineup-final', estado: 'preenchido', valor: { estado: 'entregue', motivo: null } },
      ]
      const textoBem = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos: valoresBem }))
      expect(textoBem).toBe('')

      const valoresMal: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'acompanhar-media', estado: 'preenchido', valor: { estado: 'nao-ocorreu', motivo: 'Sem acesso à zona mista' } },
        { id: '2', jogoId: 'j1', campoId: 'acompanhar-controlo-antidopagem', estado: 'preenchido', valor: { estado: 'nao-ocorreu', motivo: 'Delegado impedido' } },
        { id: '3', jogoId: 'j1', campoId: 'controlo-disciplina-arbitragem', estado: 'preenchido', valor: { estado: 'nao-ocorreu', motivo: 'Sem resposta da equipa' } },
        { id: '4', jogoId: 'j1', campoId: 'fazer-enviar-lineup-final', estado: 'preenchido', valor: { estado: 'nao-entregue', motivo: 'Atraso do clube' } },
      ]
      const textoMal = gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos: valoresMal }))
      expect(textoMal).toContain('Acompanhar media: Não ocorreu — Sem acesso à zona mista')
      expect(textoMal).toContain('Acompanhar controlo antidopagem: Não ocorreu — Delegado impedido')
      expect(textoMal).toContain('Controlo da disciplina com equipa de arbitragem: Não ocorreu — Sem resposta da equipa')
      expect(textoMal).toContain('Fazer e enviar lineup final: Não entregue — Atraso do clube')
    })

    it('VAR — Problemas de operação: só aparece quando houve problemas, e fica de fora dos campos fixos na Liga BPI (já tem isto no próprio template "5. VAR")', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'var-problemas-operacao', estado: 'preenchido', valor: { estado: 'sim', texto: 'Falha de ligação' } }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))).toContain('VAR — Problemas de operação: Sim — Falha de ligação')

      const semProblemas: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'var-problemas-operacao', estado: 'preenchido', valor: { estado: 'nao', texto: null } }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos: semProblemas }))).not.toContain('VAR')

      const textoLigaBpi = gerarOutrosComentarios(
        configReal,
        contextoCampeonatoPortugal({ competicao: { id: 'liga-bpi', nome: 'Liga BPI', camposObrigatorios: [] }, valoresCampos }),
      )
      const partesOutros = textoLigaBpi.split(/\d+\. Outros comentários/)[1] ?? ''
      expect(partesOutros).not.toContain('Problemas de operação')
    })

    it('Alteração da maquete: só aparece se ocorreu (Sim), com a descrição', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'alteracao-maquete', estado: 'preenchido', valor: { estado: 'sim', texto: 'Trocada a publicidade de fundo' } }]
      expect(gerarOutrosComentarios(configReal, contextoCampeonatoPortugal({ valoresCampos }))).toContain('Alteração em relação à maquete: Sim — Trocada a publicidade de fundo')
    })
  })

  describe('"Outros comentários" da Liga 3 Placard: template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" (2 fotos do documento da FPF) — 8 cabeçalhos fixos, sub-linhas X.Y, nunca mais bullet points de topo', () => {
    function contextoLiga3(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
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
        ...parcial,
      }
    }

    it('sem nada preenchido: nenhum cabeçalho aparece (nada por preencher)', () => {
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({}))
      expect(texto).toBe('')
    })

    it('cabeçalhos mantêm o número FIXO do template mesmo quando um cabeçalho anterior fica de fora (sem MVP, "Ranking Puro Futebol" continua "3.", nunca recua para "2.")', () => {
      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'ranking-puro-futebol',
          equipa: 'visitada',
          estado: 'preenchido',
          valor: ['1', '2'],
        },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).not.toContain('2. MVP')
      expect(texto).toContain('3. Ranking Puro Futebol')
      expect(texto).toContain('3.1. Casa FC: 1 + 2 = 3')
    })

    it('"1. Presenças": Diretor de Comunicação visitado/visitante, cada um com a sua etiqueta', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitante', valor: false, estado: 'preenchido' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).toContain('1. Presenças')
      expect(texto).toContain('1.1. Diretor de Comunicação Visitado: Presente — Ana Torres')
      expect(texto).toContain('1.2. Diretor de Comunicação Visitante: Ausente')
    })

    it('"2. MVP": Jogador (Clube), prémio entregue a, timing da SMS e conformidade da cerimónia', () => {
      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'mvp',
          estado: 'preenchido',
          valor: {
            smsRecebido: true,
            nomeJogador: 'João Silva',
            numeroJogador: '10',
            equipaJogador: 'visitada',
            minutoSms: '87',
            entregueA: 'Capitão',
            cerimoniaConforme: true,
          },
        },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).toContain('2. MVP')
      expect(texto).toContain('2.1. Jogador (Clube): João Silva (Casa FC)')
      expect(texto).toContain('2.2. Prémio entregue a: Capitão')
      expect(texto).toContain('2.3. Timing de receção da mensagem: 87')
      expect(texto).toContain('2.4. Cerimónia decorreu de acordo com o estabelecido: Sim')
    })

    it('"3. Ranking Puro Futebol": uma linha por equipa, só as que têm parcelas', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'ranking-puro-futebol', equipa: 'visitada', estado: 'preenchido', valor: ['3', '4'] },
        { id: '2', jogoId: 'j1', campoId: 'ranking-puro-futebol', equipa: 'visitante', estado: 'preenchido', valor: ['5'] },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).toContain('3. Ranking Puro Futebol')
      expect(texto).toContain('3.1. Casa FC: 3 + 4 = 7')
      expect(texto).toContain('3.2. Visitante FC: 5 = 5')
    })

    it('"4. Segurança": ARDs presentes, só quando "Sim" — "Não" não vale a pena aparecer (cabeçalho inteiro fica de fora, é o único conteúdo)', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 2 } }]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).toContain('4. Segurança')
      expect(texto).toContain('4.1. ARDs presentes: Sim — 2')

      const valoresNao: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'nao', numero: null } }]
      const textoNao = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos: valoresNao }))
      expect(textoNao).not.toContain('Segurança')
    })

    it('"5. Ações": Jogo com Flash?, ações do clube (pré-jogo/intervalo) e, com flash, jogadores/treinadores participantes', () => {
      const valoresCampos: ValorCampo[] = [
        {
          id: '1',
          jogoId: 'j1',
          campoId: 'acoes-clube',
          estado: 'preenchido',
          valor: [
            { texto: 'Sorteio de camisolas', momento: 'antes' },
            { texto: 'Coreografia', momento: 'intervalo' },
          ],
        },
        {
          id: '2',
          jogoId: 'j1',
          campoId: 'saber-quem-vai-flash-interview',
          estado: 'preenchido',
          valor: {
            estado: 'obtido',
            jogadorVisitada: 'João Silva',
            treinadorVisitada: 'Carlos Nunes',
            jogadorVisitante: 'Pedro Alves',
            treinadorVisitante: 'Rui Marques',
          },
        },
      ]
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'flash', estado: 'sim' }]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos, condicoesJogo }))
      expect(texto).toContain('5. Ações')
      expect(texto).toContain('5.1. Jogo com Flash?: Sim')
      expect(texto).toContain('5.2. Ação/ativação pré-jogo: Sorteio de camisolas')
      expect(texto).toContain('5.3. Ação/ativação intervalo: Coreografia')
      expect(texto).toContain('5.4. Jogadores participantes: João Silva, Pedro Alves')
      expect(texto).toContain('5.5. Treinadores participantes: Carlos Nunes, Rui Marques')
    })

    it('"6. Match Day Experience": speaker, mascote, sistema de som — só os respondidos', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'speaker', estado: 'preenchido', valor: true },
        { id: '2', jogoId: 'j1', campoId: 'sistema-som', estado: 'preenchido', valor: false },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ valoresCampos }))
      expect(texto).toContain('6. Match Day Experience')
      expect(texto).toContain('6.1. O clube teve speaker no jogo: Sim')
      expect(texto).toContain('6.2. O sistema de som esteve em funcionamento durante o jogo: Não')
      expect(texto).not.toContain('mascote')
    })

    it('"7. Danos" e "8. Outros comentários": só entram via Registos do BOJ atribuídos a esse bloco (aceitaExtras), numerados X.Y na ordem em que foram atribuídos', () => {
      const registosBoj: RegistoBoj[] = [
        { id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Rede da baliza rasgada', anomalia: true, fotos: [], seccaoId: 'danos' },
        { id: 'r2', jogoId: 'j1', momento: 'pos', descricao: 'Vidro partido na bancada', anomalia: false, fotos: [], seccaoId: 'danos' },
        { id: 'r3', jogoId: 'j1', momento: 'pos', descricao: 'Nota livre qualquer', anomalia: false, fotos: [], seccaoId: 'outros-comentarios' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLiga3({ registosBoj }))
      expect(texto).toContain('7. Danos')
      expect(texto).toContain('7.1. Anomalia: Rede da baliza rasgada')
      expect(texto).toContain('7.2. Vidro partido na bancada')
      expect(texto).toContain('8. Outros comentários')
      expect(texto).toContain('8.1. Nota livre qualquer')
    })

    it('a competição repete "Diretor de Comunicação"/"Ações do clube" em "Organização da imprensa" e no template numerado — só o template mostra o valor, o outro aponta "Ver Outros comentários" (pedido do utilizador: "dá-se primazia aos campos da competição")', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
      ]
      const contexto = contextoLiga3({ valoresCampos })
      const seccoes = gerarSeccoesBoj(configReal, contexto)
      const secImprensa = seccoes.find((s) => s.id === 'organizacao-imprensa')
      expect(secImprensa?.texto).toContain('Diretor de Comunicação: Ver Outros comentários')
      expect(secImprensa?.texto).not.toContain('Ana Torres')
      expect(gerarOutrosComentarios(configReal, contexto)).toContain('1.1. Diretor de Comunicação Visitado: Presente — Ana Torres')
    })

    it('gerarBoj marca a secção "outros-comentarios" com numeracaoPropria — textoCompletoBoj não lhe aplica numerarBloco por cima (senão duplicava o número em cada linha)', () => {
      const contexto = contextoLiga3({
        valoresCampos: [{ id: '1', jogoId: 'j1', campoId: 'speaker', estado: 'preenchido', valor: true }],
      })
      const seccoes = gerarBoj(configReal, contexto)
      const secOutros = seccoes.find((s) => s.id === 'outros-comentarios')
      expect(secOutros?.numeracaoPropria).toBe(true)

      const texto = textoCompletoBoj(gerarCabecalhoBoj(configReal, contexto), seccoes)
      expect(texto).toContain('6. Match Day Experience')
      expect(texto).toContain('6.1. O clube teve speaker no jogo: Sim')
      // Nunca duplicado — "6.1." não pode voltar a ganhar um número de bloco à frente.
      expect(texto).not.toMatch(/\d+\.\s*6\.\s*Match Day Experience/)
      expect(texto).not.toMatch(/\d+\.\s*6\.1\./)
    })

    it('numa competição sem template numerado, um Registo do BOJ atribuído a "danos" não desaparece — entra em "Outros comentários" na mesma, nunca perdido em silêncio', () => {
      const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Vidro partido', anomalia: false, fotos: [], seccaoId: 'danos' }]
      const contexto = contextoLiga3({ competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] }, registosBoj })
      const texto = gerarOutrosComentarios(configReal, contexto)
      expect(texto).toContain('Vidro partido')
    })
  })

  describe('"Outros comentários" da Liga BPI: template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" (2 fotos do documento da FPF) — 7 cabeçalhos comuns à Liga 3 mais "VAR"/"Multibolas" (sem Ranking Puro Futebol nem Segurança/ARDs, que são só da Liga 3)', () => {
    function contextoLigaBpi(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
        jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
        competicao: { id: 'liga-bpi', nome: 'Liga BPI', camposObrigatorios: [] },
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
        ...parcial,
      }
    }

    it('cabeçalhos fixos, pela ordem oficial: Presenças, MVP, Ações, Match Day Experience, VAR, Multibolas, Danos, Outros comentários — nunca "Ranking Puro Futebol" nem "Segurança" (só existem no template da Liga 3)', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'diretor-imprensa', equipa: 'visitada', valor: true, nome: 'Ana Torres', estado: 'preenchido' },
        { id: '2', jogoId: 'j1', campoId: 'acoes-clube', estado: 'preenchido', valor: [{ texto: 'Sorteio de camisolas', momento: 'antes' }] },
        { id: '3', jogoId: 'j1', campoId: 'speaker', estado: 'preenchido', valor: true },
        { id: '4', jogoId: 'j1', campoId: 'var-problemas-operacao', estado: 'preenchido', valor: { estado: 'nao', texto: null } },
        { id: '5', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 6 } },
        // Respondidos mas não fazem parte do template da Liga BPI — não podem fazer nenhum cabeçalho aparecer.
        { id: '6', jogoId: 'j1', campoId: 'ranking-puro-futebol', equipa: 'visitada', estado: 'preenchido', valor: ['1'] },
        { id: '7', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 2 } },
      ]
      const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Rede rasgada', anomalia: true, fotos: [], seccaoId: 'danos' }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaBpi({ valoresCampos, registosBoj }))
      expect(texto).toContain('1. Presenças')
      expect(texto).toContain('1.1. Diretor de Comunicação Visitado: Presente — Ana Torres')
      // Sem dados de MVP: "2. MVP" fica de fora — o cabeçalho seguinte com dados mantém o número fixo "3.".
      expect(texto).not.toContain('MVP')
      expect(texto).toContain('3. Ações')
      expect(texto).toContain('3.1. Ação/ativação pré-jogo: Sorteio de camisolas')
      expect(texto).toContain('4. Match Day Experience')
      expect(texto).toContain('4.1. O clube teve speaker no jogo: Sim')
      expect(texto).toContain('5. VAR')
      expect(texto).toContain('5.1. Houve problemas de operação: Não')
      expect(texto).toContain('6. Multibolas')
      expect(texto).toContain('6.1. Quantos apanha bolas estiveram presentes: Sim — 6')
      expect(texto).toContain('7. Danos')
      expect(texto).toContain('7.1. Anomalia: Rede rasgada')
      // "ranking-puro-futebol" respondido mas não faz parte do template da Liga BPI, e fica de fora
      // dos campos fixos (só se aplica a Liga 3/BPI, ambas já com "MVP"/"Ranking" no seu template) —
      // nunca aparece. "num-ards" TAMBÉM respondido, mas a Liga BPI não tem cabeçalho "Segurança"
      // (só a Liga 3/Next Gen têm) — por isso É um campo fixo válido aqui, entra em "8. Outros comentários".
      expect(texto).toContain('8. Outros comentários')
      expect(texto).toContain('8.1. N.º de ARDs: Sim — 2')
      expect(texto).not.toContain('Ranking Puro Futebol')
      expect(texto).not.toContain('Segurança')
    })

    it('"5. VAR": "Houve problemas de operação", "Sim — descrição" ou "Não"', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'var-problemas-operacao', estado: 'preenchido', valor: { estado: 'sim', texto: 'Falha de ligação aos 34\'' } },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLigaBpi({ valoresCampos }))
      expect(texto).toContain('5.1. Houve problemas de operação: Sim — Falha de ligação aos 34\'')
    })

    it('"6. Multibolas": protocolo do clube (condição) e quantos apanha-bolas estiveram presentes (campo)', () => {
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }]
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 6 } }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaBpi({ condicoesJogo, valoresCampos }))
      expect(texto).toContain('6.1. O clube implementou o protocolo multibolas: Sim')
      expect(texto).toContain('6.2. Quantos apanha bolas estiveram presentes: Sim — 6')
    })

    it('dedup: "Protocolo multibolas" e "N.º de apanha-bolas", já referenciados em "Preparação do jogo", apontam para "Ver Outros comentários" na Liga BPI (repetidos no template numerado)', () => {
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }]
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 6 } }]
      const contexto = contextoLigaBpi({ condicoesJogo, valoresCampos })
      const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
      expect(texto).toContain('Protocolo multibolas: Ver Outros comentários')
      expect(texto).toContain('N.º de apanha-bolas: Ver Outros comentários')
      expect(texto).not.toContain('Sim — 6')
    })
  })

  describe('"Outros comentários" da Liga Next Gen: template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" (foto do documento da FPF) — só 5 cabeçalhos: Relvado, Segurança, Multibolas, Danos, Outros comentários', () => {
    function contextoLigaNextGen(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
        jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
        competicao: { id: 'liga-next-gen', nome: 'Liga Next Gen', camposObrigatorios: [] },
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
        ...parcial,
      }
    }

    it('"1. Relvado": a verificação "Relvado e marcações" (papel superficie-jogo), sempre mostrada — Excelente quando OK, a nota quando anomalia', () => {
      const verificacoesOk: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'ok', fotos: [] }]
      const textoOk = gerarOutrosComentarios(configReal, contextoLigaNextGen({ verificacoes: verificacoesOk }))
      expect(textoOk).toContain('1. Relvado')
      expect(textoOk).toContain('1.1. Relvado e marcações: Excelente')

      const verificacoesAnomalia: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Piso irregular', fotos: [] }]
      const textoAnomalia = gerarOutrosComentarios(configReal, contextoLigaNextGen({ verificacoes: verificacoesAnomalia }))
      expect(textoAnomalia).toContain('1.1. Relvado e marcações: Piso irregular')
    })

    it('dedup: "Relvado e marcações", já mostrada em "Condições do Relvado/Piso", aponta para "Ver Outros comentários" na Liga Next Gen', () => {
      const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'ok', fotos: [] }]
      const contexto = contextoLigaNextGen({ verificacoes })
      const textoCondicoes = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'condicoes-relvado')!.texto
      expect(textoCondicoes).toContain('Relvado e marcações: Ver Outros comentários')
      expect(textoCondicoes).not.toContain('Excelente')

      // Fora da Liga Next Gen, continua a mostrar o valor tal como sempre.
      const textoOutraCompeticao = gerarSeccoesBoj(configReal, { ...contexto, competicao: { id: 'campeonato-portugal', nome: 'Campeonato de Portugal', camposObrigatorios: [] } }).find(
        (s) => s.id === 'condicoes-relvado',
      )!.texto
      expect(textoOutraCompeticao).toContain('Relvado e marcações: Excelente')
    })

    it('"2. Segurança"/"3. Multibolas": ARD presentes, protocolo do clube e quantos apanha-bolas — mesmos campos da Liga BPI', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 3 } },
        { id: '2', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 4 } },
      ]
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'nao' }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaNextGen({ valoresCampos, condicoesJogo }))
      expect(texto).toContain('2. Segurança')
      expect(texto).toContain('2.1. ARD presentes: Sim — 3')
      expect(texto).toContain('3. Multibolas')
      expect(texto).toContain('3.1. O clube implementou o protocolo multibolas: Não')
      expect(texto).toContain('3.2. Quantos apanha bolas estiveram presentes: Sim — 4')
    })

    it('dedup: "Protocolo multibolas"/"N.º de apanha-bolas" também apontam "Ver Outros comentários" na Liga Next Gen (não só na Liga BPI)', () => {
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'protocolo-multibolas', estado: 'sim' }]
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'apanha-bolas', estado: 'preenchido', valor: { estado: 'sim', numero: 4 } }]
      const contexto = contextoLigaNextGen({ condicoesJogo, valoresCampos })
      const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'preparacao-jogo')!.texto
      expect(texto).toContain('Protocolo multibolas: Ver Outros comentários')
      expect(texto).toContain('N.º de apanha-bolas: Ver Outros comentários')
    })

    it('"4. Danos"/"5. Outros comentários": só via Registos do BOJ (aceitaExtras) — sem MVP/Ações/Match Day Experience/VAR/Presenças/Ranking, que não existem neste template', () => {
      const registosBoj: RegistoBoj[] = [
        { id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Baliza danificada', anomalia: true, fotos: [], seccaoId: 'danos' },
        { id: 'r2', jogoId: 'j1', momento: 'pos', descricao: 'Nota qualquer', anomalia: false, fotos: [], seccaoId: 'outros-comentarios' },
      ]
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'mvp', estado: 'preenchido', valor: { smsRecebido: true, nomeJogador: 'X', numeroJogador: '9', equipaJogador: 'visitada', minutoSms: '10', entregueA: 'Y', cerimoniaConforme: true } }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaNextGen({ registosBoj, valoresCampos }))
      expect(texto).toContain('4. Danos')
      expect(texto).toContain('4.1. Anomalia: Baliza danificada')
      expect(texto).toContain('5. Outros comentários')
      expect(texto).toContain('5.1. Nota qualquer')
      expect(texto).not.toContain('MVP')
      expect(texto).not.toContain('Presenças')
      expect(texto).not.toContain('Ranking')
      expect(texto).not.toContain('Match Day Experience')
      expect(texto).not.toContain('VAR')
      expect(texto).not.toContain('Ações')
    })
  })

  describe('"Outros comentários" da Liga Placard (Futsal): template numerado oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" (2 fotos do documento da FPF) — 5 cabeçalhos: Ações, Convites, Match Day Experience, Danos, Outros comentários', () => {
    const futsal = desportosReal.find((d) => d.id === 'futsal')!

    function contextoLigaPlacardFutsal(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
        jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
        competicao: { id: 'liga-placard-futsal', nome: 'Liga Placard (Futsal)', camposObrigatorios: [] },
        desporto: futsal,
        bibliotecaCampos: camposReal,
        valoresCampos: [],
        condicoesJogo: [],
        verificacoes: [],
        pontosValidar: [],
        registosBoj: [],
        eventos: [],
        nomeEquipaVisitada: 'Casa FC',
        nomeEquipaVisitante: 'Visitante FC',
        ...parcial,
      }
    }

    it('"1. Ações": Jogo com Flash?, ações do clube — antes/ao intervalo (dois campos separados do futsal, não "acoes-clube") e, com flash, jogadores/treinadores participantes', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'acoes-clube-antes', estado: 'preenchido', valor: ['Sorteio de camisolas'] },
        { id: '2', jogoId: 'j1', campoId: 'acoes-clube-final', estado: 'preenchido', valor: ['Coreografia'] },
        {
          id: '3',
          jogoId: 'j1',
          campoId: 'saber-quem-vai-flash-interview',
          estado: 'preenchido',
          valor: { estado: 'obtido', jogadorVisitada: 'João Silva', treinadorVisitada: 'Carlos Nunes', jogadorVisitante: 'Pedro Alves', treinadorVisitante: 'Rui Marques' },
        },
      ]
      const condicoesJogo: CondicaoJogo[] = [{ id: 'c1', jogoId: 'j1', condicaoId: 'flash', estado: 'sim' }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaPlacardFutsal({ valoresCampos, condicoesJogo }))
      expect(texto).toContain('1. Ações')
      expect(texto).toContain('1.1. Jogo com Flash?: Sim')
      expect(texto).toContain('1.2. Ação/ativação pré-jogo: Sorteio de camisolas')
      expect(texto).toContain('1.3. Ação/ativação intervalo: Coreografia')
      expect(texto).toContain('1.4. Jogadores participantes: João Silva, Pedro Alves')
      expect(texto).toContain('1.5. Treinadores participantes: Carlos Nunes, Rui Marques')
    })

    it('"2. Convites": zona reservada a convites, "Sim — {instituição}" ou "Não"', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'zona-reservada-bilhetes', estado: 'preenchido', valor: { estado: 'sim', texto: 'Escola Secundária de Alvalade' } }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaPlacardFutsal({ valoresCampos }))
      expect(texto).toContain('2. Convites')
      expect(texto).toContain('2.1. Zona reservada a convites: Sim — Escola Secundária de Alvalade')
    })

    it('dedup: "Ações do clube — antes"/"— ao intervalo", já referenciadas em "Organização da imprensa", apontam "Ver Outros comentários" na Liga Placard (Futsal)', () => {
      const valoresCampos: ValorCampo[] = [
        { id: '1', jogoId: 'j1', campoId: 'acoes-clube-antes', estado: 'preenchido', valor: ['Sorteio de camisolas'] },
        { id: '2', jogoId: 'j1', campoId: 'acoes-clube-final', estado: 'preenchido', valor: ['Coreografia'] },
      ]
      const contexto = contextoLigaPlacardFutsal({ valoresCampos })
      const texto = gerarSeccoesBoj(configReal, contexto).find((s) => s.id === 'organizacao-imprensa')!.texto
      expect(texto).toContain('Ações promocionais do clube — antes do jogo: Ver Outros comentários')
      expect(texto).toContain('Ações promocionais do clube — ao intervalo: Ver Outros comentários')
      expect(texto).not.toContain('Sorteio de camisolas')
    })

    it('"3. Match Day Experience", "4. Danos", "5. Outros comentários" — sem MVP/Presenças/VAR/Multibolas/Segurança/Relvado, que não existem neste template', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'mascote', estado: 'preenchido', valor: true }]
      const registosBoj: RegistoBoj[] = [
        { id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Rede rasgada', anomalia: true, fotos: [], seccaoId: 'danos' },
        { id: 'r2', jogoId: 'j1', momento: 'pos', descricao: 'Nota qualquer', anomalia: false, fotos: [], seccaoId: 'outros-comentarios' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLigaPlacardFutsal({ valoresCampos, registosBoj }))
      expect(texto).toContain('3. Match Day Experience')
      expect(texto).toContain('3.1. O clube teve mascote no jogo: Sim')
      expect(texto).toContain('4. Danos')
      expect(texto).toContain('4.1. Anomalia: Rede rasgada')
      expect(texto).toContain('5. Outros comentários')
      expect(texto).toContain('5.1. Nota qualquer')
      expect(texto).not.toContain('MVP')
      expect(texto).not.toContain('Presenças')
      expect(texto).not.toContain('VAR')
      expect(texto).not.toContain('Multibolas')
      expect(texto).not.toContain('Segurança')
      expect(texto).not.toContain('Relvado')
    })
  })

  describe('"Outros comentários" da Liga Feminina Placard: sem foto do documento oficial (o utilizador descreveu de viva voz) — só 3 cabeçalhos: Ambulância, Danos, Outros comentários', () => {
    const futsal = desportosReal.find((d) => d.id === 'futsal')!

    function contextoLigaFemininaPlacard(parcial: Partial<ContextoGeracaoBoj>): ContextoGeracaoBoj {
      return {
        jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
        competicao: { id: 'liga-feminina-placard', nome: 'Liga Feminina Placard (Futsal)', camposObrigatorios: [] },
        desporto: futsal,
        bibliotecaCampos: camposReal,
        valoresCampos: [],
        condicoesJogo: [],
        verificacoes: [],
        pontosValidar: [],
        registosBoj: [],
        eventos: [],
        nomeEquipaVisitada: 'Casa FC',
        nomeEquipaVisitante: 'Visitante FC',
        ...parcial,
      }
    }

    it('"1. Ambulância": presença de ambulância, Sim ou Não', () => {
      const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'presenca-ambulancia', estado: 'preenchido', valor: true }]
      const texto = gerarOutrosComentarios(configReal, contextoLigaFemininaPlacard({ valoresCampos }))
      expect(texto).toContain('1. Ambulância')
      expect(texto).toContain('1.1. Presença de ambulância: Sim')
    })

    it('"2. Danos"/"3. Outros comentários" só via Registos do BOJ — sem Ações/Convites/Match Day Experience/qualquer outro cabeçalho das outras competições', () => {
      const registosBoj: RegistoBoj[] = [
        { id: 'r1', jogoId: 'j1', momento: 'pos', descricao: 'Rede rasgada', anomalia: true, fotos: [], seccaoId: 'danos' },
        { id: 'r2', jogoId: 'j1', momento: 'pos', descricao: 'Nota qualquer', anomalia: false, fotos: [], seccaoId: 'outros-comentarios' },
      ]
      const texto = gerarOutrosComentarios(configReal, contextoLigaFemininaPlacard({ registosBoj }))
      expect(texto).toContain('2. Danos')
      expect(texto).toContain('2.1. Anomalia: Rede rasgada')
      expect(texto).toContain('3. Outros comentários')
      expect(texto).toContain('3.1. Nota qualquer')
      expect(texto).not.toContain('Ações')
      expect(texto).not.toContain('Convites')
      expect(texto).not.toContain('Match Day Experience')
    })
  })
})

describe('candidatosInsercaoBoj', () => {
  it('inclui todos os registos do BOJ, com o prefixo "Anomalia:" só quando marcado como anomalia', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'jogo', fotos: [] },
      { id: 'r2', jogoId: 'j1', descricao: 'Nota neutra', anomalia: false, momento: 'jogo', fotos: [] },
    ]
    const contexto = contextoBase({ registosBoj })
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    const textos = candidatos.map((c) => c.texto)
    expect(textos).toContain('Anomalia: Relva encharcada')
    expect(textos).toContain('Nota neutra')
  })

  it('exclui registos com "seccaoId" já escolhido — esses entram sozinhos no bloco certo, nunca como candidato para inserir à mão', () => {
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Já tem bloco', anomalia: false, momento: 'jogo', fotos: [], seccaoId: 'condicoes-relvado' },
      { id: 'r2', jogoId: 'j1', descricao: 'Ainda sem bloco', anomalia: false, momento: 'jogo', fotos: [] },
    ]
    const contexto = contextoBase({ registosBoj })
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    const textos = candidatos.map((c) => c.texto)
    expect(textos).not.toContain('Já tem bloco')
    expect(textos).toContain('Ainda sem bloco')
  })

  it('regista as fotos de um RegistoBoj no candidato', () => {
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', descricao: 'Danos na bancada', anomalia: true, momento: 'jogo', fotos: ['foto1', 'foto2'] }]
    const contexto = contextoBase({ registosBoj })
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    expect(candidatos.find((c) => c.id === 'r1')?.fotos).toEqual(['foto1', 'foto2'])
  })

  it('nunca inclui verificações, campos da competição nem feedback — só Registos do BOJ/pontos a validar (pedido do utilizador: "só devem aparecer os Registos do BOJ com possibilidade de ser inseridos")', () => {
    const verificacoes: Verificacao[] = [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar', fotos: [] }]
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'como-correu-media', valor: { estado: 'com-problemas', motivo: 'Sem sinal' }, estado: 'preenchido' },
    ]
    const contexto = contextoBase({
      verificacoes,
      valoresCampos,
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [{ campoRef: 'lotacao-esgotada', momento: 'pos' }] },
    })
    // Estado logo após gerar — a verificação "relvado" com anomalia já entrou sozinha em
    // "Condições do Relvado/Piso" (`verificacaoPorPapel`); campos obrigatórios da competição/feedback
    // nunca tiveram bloco nenhum ligado no `CONFIG` de teste, por isso nunca aparecem, mesmo preenchidos.
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    expect(candidatos).toEqual([])
  })

  it('ponto a validar já colocado automaticamente por uma secção com `{"tipo":"pontosValidar"}` ativo (mecanismo ainda suportado, configurável) não entra também como candidato — nunca duplicar a oferta', () => {
    // `CONFIG` de teste tem `{ tipo: 'pontosValidar' }` ativo em "Condições do Relvado/Piso" (linha 90) — mesmo mecanismo genérico que o seed real deixou de ativar por omissão nas duas secções fixas de Condições (ponto 307/308 do `docs/ESTADO.md`).
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se' }]
    const contexto = contextoBase({ pontosValidar })
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    expect(candidatos.some((c) => c.origem === 'pontoValidar')).toBe(false)
  })

  it('bug real corrigido — ponto a validar sem bloco escolhido e sem nenhuma secção a agregá-lo automaticamente entra como candidato "pontoValidar", com os anexos (fotos/PDF, `Anexo.pontoValidarId`)', () => {
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se' }]
    const anexos: Anexo[] = [anexo('a1', 'p1'), anexo('a2', 'p1'), anexo('a3', 'outro-ponto')]
    // Config sem nenhuma secção "agregada" com `{"tipo":"pontosValidar"}" ativo — mesma forma do seed real depois do ponto 307/308.
    const configSemPontosValidarGenerico: ConfiguracaoBoj = {
      ...CONFIG,
      seccoes: CONFIG.seccoes.map((s) => (s.tipo === 'agregada' ? { ...s, alimentadoPor: s.alimentadoPor.filter((o) => o.tipo !== 'pontosValidar') } : s)),
    }
    const contexto = contextoBase({ pontosValidar, anexos })
    const seccoes = gerarSeccoesBoj(configSemPontosValidarGenerico, contexto)
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toBe('')

    const candidatos = candidatosInsercaoBoj(contexto, configSemPontosValidarGenerico, seccoes)
    const candidato = candidatos.find((c) => c.origem === 'pontoValidar')
    expect(candidato?.texto).toBe('Buraco (Agravou-se)')
    expect(candidato?.anexos).toEqual(['a1', 'a2'])
  })

  it('pontos a validar resolvidos, ou já com "seccaoId" escolhido, nunca entram como candidato', () => {
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Resolvido', origem: 'jogo-anterior', desfecho: 'resolvido' },
      { id: 'p2', jogoId: 'j1', descricao: 'Já tem bloco', origem: 'jogo-anterior', desfecho: 'agravou-se', seccaoId: 'marcas-concorrentes' },
    ]
    const contexto = contextoBase({ pontosValidar })
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    expect(candidatos.some((c) => c.origem === 'pontoValidar')).toBe(false)
  })

  it('nunca inclui ocorrências nem eventos — só do RO/cabeçalho (decisão 2.1) — e as únicas origens possíveis são "registoBoj"/"campoAutomatico"/"pontoValidar"', () => {
    const contexto = contextoBase()
    const candidatos = candidatosInsercaoBoj(contexto, CONFIG, gerarSeccoesBoj(CONFIG, contexto))
    const origens = new Set(candidatos.map((c) => c.origem))
    for (const origem of origens) {
      expect(['registoBoj', 'campoAutomatico', 'pontoValidar']).toContain(origem)
    }
  })
})

describe('candidatosInsercaoBoj — "campos automáticos removidos do texto" (seed real, pedido do utilizador: "se remover do texto um campo específico, deve ir para os dados a inserir")', () => {
  const configReal = bojSeedBruto as ConfiguracaoBoj
  const camposReal = camposSeedBruto.campos as Campo[]
  const desportosReal = desportosSeedBruto.desportos as Desporto[]
  const futebol = desportosReal.find((d) => d.id === 'futebol')!

  function contextoComRelvadoOk(): ContextoGeracaoBoj {
    return {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard', camposObrigatorios: [] },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      condicoesJogo: [],
      verificacoes: [{ id: 'v1', jogoId: 'j1', item: 'relvado', estado: 'anomalia', nota: 'Relva por cortar', fotos: ['foto1'] }],
      pontosValidar: [],
      registosBoj: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
  }

  it('logo após gerar, com tudo no bloco certo: nenhum campo automático aparece como candidato', () => {
    const contexto = contextoComRelvadoOk()
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const candidatos = candidatosInsercaoBoj(contexto, configReal, seccoes)
    expect(candidatos.filter((c) => c.origem === 'campoAutomatico')).toEqual([])
  })

  it('apagar a linha da anomalia do relvado no texto da secção: a verificação volta a aparecer como candidato, com as fotos', () => {
    const contexto = contextoComRelvadoOk()
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const seccoesEditadas = seccoes.map((s) => (s.id === 'condicoes-relvado' ? { ...s, texto: '', editadoManualmente: true } : s))

    const candidatos = candidatosInsercaoBoj(contexto, configReal, seccoesEditadas)
    const candidato = candidatos.find((c) => c.origem === 'campoAutomatico' && c.texto.includes('Relva por cortar'))
    expect(candidato).toBeDefined()
    expect(candidato?.fotos).toEqual(['foto1'])
  })

  it('mover a linha apagada para outro bloco (colada manualmente no texto de outra secção): deixa de aparecer como candidato', () => {
    const contexto = contextoComRelvadoOk()
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    const seccoesEditadas = seccoes.map((s) => {
      if (s.id === 'condicoes-relvado') return { ...s, texto: '', editadoManualmente: true }
      if (s.id === 'condicoes-estadio') return { ...s, texto: 'Relvado e marcações: Relva por cortar', editadoManualmente: true }
      return s
    })

    const candidatos = candidatosInsercaoBoj(contexto, configReal, seccoesEditadas)
    expect(candidatos.some((c) => c.origem === 'campoAutomatico' && c.texto.includes('Relva por cortar'))).toBe(false)
  })

  it('apagar uma linha de condição (ex.: "Requisitos médicos mínimos" em Apoio Médico) também volta a aparecer como candidato', () => {
    const contexto: ContextoGeracaoBoj = {
      ...contextoComRelvadoOk(),
      verificacoes: [],
      condicoesJogo: [{ id: 'c1', jogoId: 'j1', condicaoId: 'emergencia-externa', estado: 'sim' }],
    }
    const seccoes = gerarSeccoesBoj(configReal, contexto)
    expect(seccoes.find((s) => s.id === 'apoio-medico')!.texto).toContain('Requisitos médicos mínimos: Sim')

    const seccoesEditadas = seccoes.map((s) => (s.id === 'apoio-medico' ? { ...s, texto: '', editadoManualmente: true } : s))
    const candidatos = candidatosInsercaoBoj(contexto, configReal, seccoesEditadas)
    expect(candidatos.some((c) => c.origem === 'campoAutomatico' && c.texto === 'Requisitos médicos mínimos: Sim')).toBe(true)
  })

  it('bug real corrigido (ponto 307/308): ponto a validar/registo de anomalia SEM bloco escolhido já não entra automaticamente em Condições do Relvado/Piso NEM do Estádio/Pavilhão — aparece só como candidato, uma vez', () => {
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco junto à baliza', origem: 'jogo-anterior', desfecho: 'agravou-se' }]
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'jogo', fotos: [] }]
    const contexto: ContextoGeracaoBoj = { ...contextoComRelvadoOk(), verificacoes: [], pontosValidar, registosBoj }

    const seccoes = gerarSeccoesBoj(configReal, contexto)
    expect(seccoes.find((s) => s.id === 'condicoes-relvado')!.texto).toBe('')
    expect(seccoes.find((s) => s.id === 'condicoes-estadio')!.texto).toBe('')

    const candidatos = candidatosInsercaoBoj(contexto, configReal, seccoes)
    expect(candidatos.filter((c) => c.texto.includes('Buraco junto à baliza'))).toHaveLength(1)
    expect(candidatos.filter((c) => c.texto.includes('Relva encharcada'))).toHaveLength(1)
  })
})

describe('fotosRegistosAutoColocados', () => {
  it('bug real corrigido: fotos de um Registo do BOJ já colocado num bloco (seccaoId escolhido na criação, nunca passa por "Dados por inserir") entram nos anexos', () => {
    const seccoes: SeccaoTextoRelatorio[] = [
      { id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: 'Anomalia: Relva encharcada', escala: 'insatisfatorio' },
      { id: 'outros-comentarios', titulo: 'Outros comentários', texto: '' },
    ]
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'pre', fotos: ['foto-1', 'foto-2'], seccaoId: 'condicoes-relvado' },
    ]
    expect(fotosRegistosAutoColocados(seccoes, registosBoj)).toEqual(['foto-1', 'foto-2'])
  })

  it('sem seccaoId (ainda em "Dados por inserir", nunca inserido automaticamente): as fotos ficam de fora — só entram quando arrastado, via marcarCandidatoInserido', () => {
    const seccoes: SeccaoTextoRelatorio[] = [{ id: 'outros-comentarios', titulo: 'Outros comentários', texto: '' }]
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', descricao: 'Nota qualquer', anomalia: false, momento: 'pre', fotos: ['foto-1'] }]
    expect(fotosRegistosAutoColocados(seccoes, registosBoj)).toEqual([])
  })

  it('se o delegado apagou a linha à mão, a foto também deixa de ir (respeita o texto atual, nunca assume que continua lá)', () => {
    const seccoes: SeccaoTextoRelatorio[] = [{ id: 'danos', titulo: 'Danos', texto: '' }]
    const registosBoj: RegistoBoj[] = [{ id: 'r1', jogoId: 'j1', descricao: 'Baliza danificada', anomalia: true, momento: 'pos', fotos: ['foto-1'], seccaoId: 'danos' }]
    expect(fotosRegistosAutoColocados(seccoes, registosBoj)).toEqual([])
  })

  it('junta fotos de vários registos em blocos diferentes, ignora os sem fotos', () => {
    const seccoes: SeccaoTextoRelatorio[] = [
      { id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: 'Anomalia: Relva encharcada' },
      { id: 'danos', titulo: 'Danos', texto: 'Anomalia: Baliza danificada\nSem fotos' },
    ]
    const registosBoj: RegistoBoj[] = [
      { id: 'r1', jogoId: 'j1', descricao: 'Relva encharcada', anomalia: true, momento: 'pre', fotos: ['foto-1'], seccaoId: 'condicoes-relvado' },
      { id: 'r2', jogoId: 'j1', descricao: 'Baliza danificada', anomalia: true, momento: 'pos', fotos: ['foto-2', 'foto-3'], seccaoId: 'danos' },
      { id: 'r3', jogoId: 'j1', descricao: 'Sem fotos', anomalia: false, momento: 'pos', fotos: [], seccaoId: 'danos' },
    ]
    expect(fotosRegistosAutoColocados(seccoes, registosBoj)).toEqual(['foto-1', 'foto-2', 'foto-3'])
  })
})

function anexo(id: string, pontoValidarId: string): Anexo {
  return { id, jogoId: 'j1', etiqueta: id, ficheiro: new Blob(), criadoEm: '2026-08-15T18:00:00.000Z', pontoValidarId }
}

describe('anexosPontosValidarAutoColocados', () => {
  it('bug real corrigido: anexos de um ponto a validar ainda ativo, cuja linha está no texto gerado, entram nos anexos do relatório', () => {
    const seccoes: SeccaoTextoRelatorio[] = [
      { id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: 'Buraco junto à baliza (Agravou-se)' },
    ]
    const pontosValidar: PontoValidar[] = [
      { id: 'p1', jogoId: 'j1', descricao: 'Buraco junto à baliza', origem: 'jogo-anterior', desfecho: 'agravou-se' },
    ]
    const anexos: Anexo[] = [anexo('a1', 'p1'), anexo('a2', 'p1')]
    expect(anexosPontosValidarAutoColocados(seccoes, pontosValidar, anexos)).toEqual(['a1', 'a2'])
  })

  it('ponto resolvido (já não aparece no texto): os anexos ficam de fora', () => {
    const seccoes: SeccaoTextoRelatorio[] = [{ id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: '' }]
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'resolvido' }]
    const anexos: Anexo[] = [anexo('a1', 'p1')]
    expect(anexosPontosValidarAutoColocados(seccoes, pontosValidar, anexos)).toEqual([])
  })

  it('se o delegado apagou a linha à mão, os anexos também deixam de ir', () => {
    const seccoes: SeccaoTextoRelatorio[] = [{ id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: '' }]
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se' }]
    const anexos: Anexo[] = [anexo('a1', 'p1')]
    expect(anexosPontosValidarAutoColocados(seccoes, pontosValidar, anexos)).toEqual([])
  })

  it('anexos sem pontoValidarId, ou de outro ponto, ficam de fora', () => {
    const seccoes: SeccaoTextoRelatorio[] = [
      { id: 'condicoes-relvado', titulo: 'Condições do Relvado/Piso', texto: 'Buraco (Agravou-se)' },
    ]
    const pontosValidar: PontoValidar[] = [{ id: 'p1', jogoId: 'j1', descricao: 'Buraco', origem: 'jogo-anterior', desfecho: 'agravou-se' }]
    const anexos: Anexo[] = [
      anexo('a1', 'p1'),
      { id: 'a2', jogoId: 'j1', etiqueta: 'a2', ficheiro: new Blob(), criadoEm: '2026-08-15T18:00:00.000Z' },
      anexo('a3', 'p2'),
    ]
    expect(anexosPontosValidarAutoColocados(seccoes, pontosValidar, anexos)).toEqual(['a1'])
  })
})

