import { describe, expect, it } from 'vitest'
import {
  gerarCabecalhoRo,
  gerarSeccoesRo,
  gerarOutrosComentariosRo,
  gerarRo,
  textoCompletoRo,
  candidatosInsercaoRo,
  preencherFraseModeloOcorrencia,
  type ContextoGeracaoRo,
} from './geracaoRo'
import type { ConfiguracaoRo } from './relatorioOcorrencias'
import type { Campo, ValorCampo } from './campo'
import type { Ocorrencia, Evento } from './jogo'
import type { Desporto } from './desporto'
import type { FraseModelo } from './fraseModelo'
import roSeedBruto from '../../seed/relatorio-ocorrencias.json'
import camposSeedBruto from '../../seed/campos.json'
import desportosSeedBruto from '../../seed/desportos.json'

const CAMPOS: Campo[] = [
  { id: 'delegado', etiqueta: 'Delegado', tipo: 'presenca' },
  { id: 'policiamento-obrigatorio', etiqueta: 'Policiamento', tipo: 'policiamento' },
  { id: 'num-ards', etiqueta: 'N.º de ARDs', tipo: 'sim-nao-com-numero' },
]

const DESPORTO: Pick<Desporto, 'registaEventos' | 'estruturaTempo'> = {
  registaEventos: true,
  estruturaTempo: {
    periodos: [
      { id: '1parte', etiqueta: '1.ª parte', duracaoMin: 45 },
      { id: '2parte', etiqueta: '2.ª parte', duracaoMin: 45 },
    ],
  },
}

function contextoBase(overrides: Partial<ContextoGeracaoRo> = {}): ContextoGeracaoRo {
  return {
    jogo: { numero: '123', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
    competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard' },
    desporto: DESPORTO,
    bibliotecaCampos: CAMPOS,
    valoresCampos: [],
    ocorrencias: [],
    eventos: [],
    nomeEquipaVisitada: 'Casa FC',
    nomeEquipaVisitante: 'Visitante FC',
    ...overrides,
  }
}

const CONFIG: ConfiguracaoRo = {
  id: 'relatorio-ocorrencias',
  nome: 'RO',
  cabecalho: [
    { id: 'competicao', etiqueta: 'Competição' },
    { id: 'jogo', etiqueta: 'Jogo' },
    { id: 'numero-jogo', etiqueta: 'N.º do Jogo' },
    { id: 'estadio', etiqueta: 'Estádio/Pavilhão' },
    { id: 'delegados', etiqueta: 'Delegados' },
    { id: 'resultado', etiqueta: 'Resultado' },
    { id: 'forca-policial', etiqueta: 'PSP / GNR' },
    { id: 'num-agentes', etiqueta: 'N.º de agentes' },
    { id: 'num-ard', etiqueta: 'N.º de ARD' },
  ],
  seccoes: [
    { id: 'organizacao-seguranca', titulo: 'Organização da Segurança', escala: 'qualitativa', porEquipa: true },
    { id: 'incidentes-publico', titulo: 'Segurança — Incidentes do Público', escala: 'sim-nao', porEquipa: true },
  ],
  temas: [],
  fechoPadrao: 'Nada mais digno de registo.\n----- FIM -----',
  fechoSemOcorrencias: 'Nada digno de registo.\n----- FIM -----',
  frasesModelo: [],
}

describe('gerarCabecalhoRo', () => {
  it('resolve jogo/equipas, competição, número, estádio', () => {
    const cabecalho = gerarCabecalhoRo(CONFIG, contextoBase())
    const valores = Object.fromEntries(cabecalho.map((c) => [c.id, c.valor]))
    expect(valores.jogo).toBe('Casa FC - Visitante FC')
    expect(valores.competicao).toBe('Liga 3 Placard')
    expect(valores['numero-jogo']).toBe('123')
    expect(valores.estadio).toBe('Estádio Municipal')
  })

  it('delegados: junta os nomes de quem está presente no campo "delegado"', () => {
    const valoresCampos: ValorCampo[] = [{ id: '1', jogoId: 'j1', campoId: 'delegado', valor: true, nome: 'Ana Silva', estado: 'preenchido' }]
    const cabecalho = gerarCabecalhoRo(CONFIG, contextoBase({ valoresCampos }))
    expect(cabecalho.find((c) => c.id === 'delegados')?.valor).toBe('Ana Silva')
  })

  it('resultado: calculado a partir dos golos quando o desporto regista eventos, vazio quando não há golos', () => {
    const semGolos = gerarCabecalhoRo(CONFIG, contextoBase())
    expect(semGolos.find((c) => c.id === 'resultado')?.valor).toBe('')

    const eventos: Evento[] = [
      { id: 'e1', jogoId: 'j1', tempo: '10:00', periodo: '1parte', tipo: 'golo', equipa: 'visitada', criadoEm: '' },
      { id: 'e2', jogoId: 'j1', tempo: '30:00', periodo: '2parte', tipo: 'golo', equipa: 'visitante', criadoEm: '' },
    ]
    const comGolos = gerarCabecalhoRo(CONFIG, contextoBase({ eventos }))
    expect(comGolos.find((c) => c.id === 'resultado')?.valor).toBe('1 - 1')
  })

  it('segurança: PSP/GNR e n.º de agentes vêm de "policiamento-obrigatorio", n.º de ARD vem de "num-ards"', () => {
    const valoresCampos: ValorCampo[] = [
      { id: '1', jogoId: 'j1', campoId: 'policiamento-obrigatorio', estado: 'preenchido', valor: { estado: 'sim', forcaPolicial: 'PSP', numEfetivos: 12 } },
      { id: '2', jogoId: 'j1', campoId: 'num-ards', estado: 'preenchido', valor: { estado: 'sim', numero: 3 } },
    ]
    const cabecalho = gerarCabecalhoRo(CONFIG, contextoBase({ valoresCampos }))
    const valores = Object.fromEntries(cabecalho.map((c) => [c.id, c.valor]))
    expect(valores['forca-policial']).toBe('PSP')
    expect(valores['num-agentes']).toBe('12')
    expect(valores['num-ard']).toBe('3')
  })

  it('segurança sem dados nenhuns: campos ficam vazios, nunca "undefined" no texto', () => {
    const cabecalho = gerarCabecalhoRo(CONFIG, contextoBase())
    const valores = Object.fromEntries(cabecalho.map((c) => [c.id, c.valor]))
    expect(valores['forca-policial']).toBe('')
    expect(valores['num-agentes']).toBe('')
    expect(valores['num-ard']).toBe('')
  })
})

describe('gerarSeccoesRo', () => {
  it('todas as secções nascem vazias, expandidas por equipa, com a escala inicial certa por tipo', () => {
    const seccoes = gerarSeccoesRo(CONFIG)
    expect(seccoes).toHaveLength(4)

    const organizacaoVisitada = seccoes.find((s) => s.id === 'organizacao-seguranca:visitada')!
    expect(organizacaoVisitada.titulo).toBe('Organização da Segurança — Equipa Visitada')
    expect(organizacaoVisitada.texto).toBe('')
    expect(organizacaoVisitada.escala).toBe('excelente')

    const incidentesVisitante = seccoes.find((s) => s.id === 'incidentes-publico:visitante')!
    expect(incidentesVisitante.titulo).toBe('Segurança — Incidentes do Público — Equipa Visitante')
    expect(incidentesVisitante.escala).toBe('nao')
  })
})

describe('gerarOutrosComentariosRo / gerarRo', () => {
  it('sem nenhuma ocorrência registada: fecho "sem ocorrências" ("está limpo")', () => {
    expect(gerarOutrosComentariosRo(CONFIG, false)).toBe(CONFIG.fechoSemOcorrencias)
  })

  it('com pelo menos uma ocorrência registada: fecho padrão', () => {
    expect(gerarOutrosComentariosRo(CONFIG, true)).toBe(CONFIG.fechoPadrao)
  })

  it('gerarRo inclui sempre uma secção final "outros-comentarios", com o fecho certo conforme haja ou não ocorrências', () => {
    const semOcorrencias = gerarRo(CONFIG, false)
    expect(semOcorrencias.at(-1)?.id).toBe('outros-comentarios')
    expect(semOcorrencias.at(-1)?.texto).toBe(CONFIG.fechoSemOcorrencias)

    const comOcorrencias = gerarRo(CONFIG, true)
    expect(comOcorrencias.at(-1)?.texto).toBe(CONFIG.fechoPadrao)
  })
})

describe('textoCompletoRo', () => {
  it('junta cabeçalho e secções, com o rótulo certo tanto para escala qualitativa como sim-nao', () => {
    const cabecalho = gerarCabecalhoRo(CONFIG, contextoBase())
    const seccoes = gerarRo(CONFIG, false)
    const texto = textoCompletoRo(cabecalho, seccoes)
    expect(texto).toContain('Organização da Segurança — Equipa Visitada — Excelente')
    expect(texto).toContain('Segurança — Incidentes do Público — Equipa Visitada — Não')
  })

  it('numera cada bloco a recomeçar em 1, exceto "Outros comentários" (é sempre só o fecho fixo, nunca uma lista)', () => {
    const seccoes = gerarRo(CONFIG, false).map((s) =>
      s.id === 'organizacao-seguranca:visitada' ? { ...s, texto: 'Primeira nota\nSegunda nota' } : s,
    )
    const texto = textoCompletoRo(gerarCabecalhoRo(CONFIG, contextoBase()), seccoes)
    expect(texto).toContain('1. Primeira nota\n2. Segunda nota')
    const blocoOutros = texto.split('Outros comentários\n')[1]!
    expect(blocoOutros).not.toMatch(/^1\. /)
  })
})

describe('candidatosInsercaoRo', () => {
  it('inclui todas as Ocorrencia do jogo, sem filtro nenhum', () => {
    const ocorrencias: Ocorrencia[] = [
      { id: 'o1', jogoId: 'j1', numero: 1, momento: 'jogo', tempo: '23:10', periodo: '1parte', seccaoRelatorio: '', descricao: 'Cântico ofensivo', fotos: [], criadoEm: '' },
      { id: 'o2', jogoId: 'j1', numero: 2, momento: 'pre', tempo: '', periodo: '', seccaoRelatorio: '', descricao: '', fotos: ['f1'], criadoEm: '' },
    ]
    const candidatos = candidatosInsercaoRo(contextoBase({ ocorrencias }))
    expect(candidatos).toHaveLength(2)
    expect(candidatos[0]!.texto).toContain('Cântico ofensivo')
    expect(candidatos[1]!.fotos).toEqual(['f1'])
  })

  it('ocorrência com equipa: o nome da equipa entra no texto composto', () => {
    const ocorrencias: Ocorrencia[] = [
      { id: 'o1', jogoId: 'j1', numero: 1, momento: 'jogo', tempo: '10:00', periodo: '1parte', seccaoRelatorio: '', equipa: 'visitante', descricao: 'Arremesso de objeto', fotos: [], criadoEm: '' },
    ]
    const candidatos = candidatosInsercaoRo(contextoBase({ ocorrencias }))
    expect(candidatos[0]!.texto).toContain('Visitante FC')
    expect(candidatos[0]!.texto).toContain('Arremesso de objeto')
  })

  it('ocorrência sem descrição nem tempo/equipa: ainda é candidata, nunca cai fora', () => {
    const ocorrencias: Ocorrencia[] = [{ id: 'o1', jogoId: 'j1', numero: 1, tempo: '', periodo: '', seccaoRelatorio: '', descricao: '', fotos: ['f1'], criadoEm: '' }]
    const candidatos = candidatosInsercaoRo(contextoBase({ ocorrencias }))
    expect(candidatos).toHaveLength(1)
    expect(candidatos[0]!.fotos).toEqual(['f1'])
  })

  it('texto nunca leva prefixo do número da ocorrência — a numeração passa a ser sempre do bloco onde acaba inserido (`numerarBloco`), nunca fixa na própria ocorrência', () => {
    const ocorrencias: Ocorrencia[] = [
      { id: 'o1', jogoId: 'j1', numero: 1, tempo: '', periodo: '', seccaoRelatorio: '', descricao: 'Primeira', fotos: [], criadoEm: '' },
      { id: 'o2', jogoId: 'j1', numero: 2, tempo: '', periodo: '', seccaoRelatorio: '', descricao: 'Segunda', fotos: [], criadoEm: '' },
    ]
    const candidatos = candidatosInsercaoRo(contextoBase({ ocorrencias }))
    expect(candidatos[0]!.texto).toBe('Primeira')
    expect(candidatos[1]!.texto).toBe('Segunda')
  })
})

describe('preencherFraseModeloOcorrencia', () => {
  const MODELO: FraseModelo = {
    id: 'canticos',
    seccao: 'discriminatorio',
    etiqueta: 'Cânticos',
    texto: 'Adeptos da equipa {{equipa}}, aos {{tempo}} da {{parte}}, gritaram em {{localizacao}}.',
  }

  it('preenche equipa/tempo/parte a partir da ocorrência, deixa o resto literal, sem prefixo de número', () => {
    const ocorrencia: Ocorrencia = {
      id: 'o1',
      jogoId: 'j1',
      numero: 3,
      momento: 'jogo',
      tempo: '23:10',
      periodo: '1parte',
      seccaoRelatorio: '',
      equipa: 'visitada',
      descricao: 'nota original',
      fotos: [],
      criadoEm: '',
    }
    const texto = preencherFraseModeloOcorrencia(MODELO, ocorrencia, contextoBase())
    expect(texto).toBe('Adeptos da equipa Casa FC, aos 23:10 da 1.ª parte, gritaram em {{localizacao}}.')
  })

  it('ocorrência sem equipa/tempo/período: essas chaves também ficam literais', () => {
    const ocorrencia: Ocorrencia = { id: 'o1', jogoId: 'j1', numero: 1, tempo: '', periodo: '', seccaoRelatorio: '', descricao: '', fotos: [], criadoEm: '' }
    const texto = preencherFraseModeloOcorrencia(MODELO, ocorrencia, contextoBase())
    expect(texto).toBe('Adeptos da equipa {{equipa}}, aos {{tempo}} da {{parte}}, gritaram em {{localizacao}}.')
  })
})

describe('integração com o seed real (seed/relatorio-ocorrencias.json + seed/campos.json + seed/desportos.json)', () => {
  const roSeed = roSeedBruto as unknown as ConfiguracaoRo
  const camposReal = camposSeedBruto.campos as Campo[]
  const desportosReal = desportosSeedBruto.desportos as Desporto[]
  const futebol = desportosReal.find((d) => d.id === 'futebol')!

  it('os campos de segurança ("policiamento-obrigatorio", "num-ards") e "delegado" existem na biblioteca', () => {
    const idsBiblioteca = new Set(camposReal.map((c) => c.id))
    expect(idsBiblioteca.has('policiamento-obrigatorio')).toBe(true)
    expect(idsBiblioteca.has('num-ards')).toBe(true)
    expect(idsBiblioteca.has('delegado')).toBe(true)
  })

  it('gera o RO completo, sem rebentar, a partir de um jogo vazio (nada preenchido)', () => {
    const contexto: ContextoGeracaoRo = {
      jogo: { numero: '99', dataHora: '2026-08-15T18:00:00.000Z', estadio: 'Estádio Municipal' },
      competicao: { id: 'liga-3-placard', nome: 'Liga 3 Placard' },
      desporto: futebol,
      bibliotecaCampos: camposReal,
      valoresCampos: [],
      ocorrencias: [],
      eventos: [],
      nomeEquipaVisitada: 'Casa FC',
      nomeEquipaVisitante: 'Visitante FC',
    }
    const cabecalho = gerarCabecalhoRo(roSeed, contexto)
    const seccoes = gerarRo(roSeed, contexto.ocorrencias.length > 0)
    const texto = textoCompletoRo(cabecalho, seccoes)

    expect(cabecalho.length).toBe(roSeed.cabecalho.length)
    expect(seccoes.at(-1)?.id).toBe('outros-comentarios')
    expect(texto).toContain('Jogo: Casa FC - Visitante FC')
    // As 6 secções do seed real são todas porEquipa — 12 folhas + "Outros comentários".
    expect(seccoes).toHaveLength(13)
  })
})
