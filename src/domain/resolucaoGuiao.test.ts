import { describe, expect, it } from 'vitest'
import { condicoesReferenciadas, resolverSlides } from './resolucaoGuiao'
import type { Guiao } from './guiao'
import type { CondicaoJogo } from './jogo'
import type { Campo, ValorCampo } from './campo'
import type { ItemVerificacao } from './desporto'

function condicaoJogo(condicaoId: string, estado: CondicaoJogo['estado']): CondicaoJogo {
  return { id: `cj-${condicaoId}`, jogoId: 'j1', condicaoId, estado }
}

/** Réplica minimal do par Força Policial / Gestor de Segurança do guião de futebol real. */
const guiao: Guiao = {
  id: 'g1',
  nome: 'Guião de teste',
  desportoId: 'futebol',
  slides: [
    { ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [] },
    {
      ordem: 3,
      tema: 'Segurança (Força Policial)',
      id: 'forca-policial',
      condicao: { id: 'policiamento', quando: 'sim' },
      bullets: [
        { texto: 'N.º de efetivos' },
        {
          texto: 'Garantidas as condições de segurança?',
          slideAlternativo: { condicao: { id: 'policiamento', quando: 'nao' }, slide: 'gestor-seguranca', posicao: 'antes' },
        },
        {
          texto: 'Solicitar presença no debriefing',
          slideAlternativo: { condicao: { id: 'policiamento', quando: 'nao' }, slide: 'gestor-seguranca' },
        },
      ],
      campos: [],
    },
    {
      ordem: 7,
      tema: 'Gestor de Segurança',
      id: 'gestor-seguranca',
      condicao: { id: 'policiamento', quando: 'sim' },
      ordemAlternativa: { condicao: { id: 'policiamento', quando: 'nao' }, ordem: 3 },
      bullets: [{ texto: 'N.º de ARDs/PCSs' }],
      campos: [],
    },
  ],
}

describe('condicoesReferenciadas', () => {
  it('lista os ids únicos de condições usadas em slides e bullets', () => {
    expect(condicoesReferenciadas(guiao)).toEqual(['policiamento'])
  })

  it('inclui também condições usadas em campos (não só slides/bullets)', () => {
    const guiaoComCampo: Guiao = {
      ...guiao,
      slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [{ campoRef: 'observador', condicao: { id: 'existe-observador', quando: 'sim' } }] }],
    }
    expect(condicoesReferenciadas(guiaoComCampo)).toEqual(['existe-observador'])
  })

  it('inclui condições do catálogo de verificações, mesmo sem aparecerem no guião', () => {
    const guiaoSemCondicoes: Guiao = { ...guiao, slides: [{ ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [] }] }
    const catalogoVerificacoes: ItemVerificacao[] = [
      { id: 'lugar-carro-observador', etiqueta: 'Lugar para carro do observador', condicao: { id: 'existe-observador', quando: 'sim' } },
    ]
    expect(condicoesReferenciadas(guiaoSemCondicoes, catalogoVerificacoes)).toEqual(['existe-observador'])
  })

  it('inclui a condição de um textoAlternativo de bullet e de uma etiquetaAlternativa de verificação — sem isto, o delegado nunca via a pergunta para as responder', () => {
    const guiaoComTextoAlternativo: Guiao = {
      ...guiao,
      slides: [
        {
          ordem: 1,
          tema: 'Diretor de Campo',
          bullets: [
            {
              texto: 'Relembrar comportamento linear',
              textoAlternativo: { condicao: { id: 'protocolo-multibolas', quando: 'sim' }, texto: 'Protocolo multibolas' },
            },
          ],
          campos: [],
        },
      ],
    }
    const catalogoVerificacoes: ItemVerificacao[] = [
      {
        id: 'apanha-bolas',
        etiqueta: 'Equipa de apanha-bolas presente e com coletes',
        etiquetaAlternativa: { condicao: { id: 'protocolo-multibolas', quando: 'sim' }, etiqueta: 'Com protocolo multibolas' },
      },
    ]
    expect(condicoesReferenciadas(guiaoComTextoAlternativo, catalogoVerificacoes)).toEqual(['protocolo-multibolas'])
  })

  it('inclui a condição de `notaCondicao` — sem isto, "Nota introdutória" nunca apareceria em "Condições do Jogo" para o delegado a escrever', () => {
    const guiaoComNota: Guiao = {
      ...guiao,
      slides: [{ ordem: 1, tema: 'Nota introdutória', notaCondicao: 'nota-introdutoria', bullets: [], campos: [] }],
    }
    expect(condicoesReferenciadas(guiaoComNota)).toEqual(['nota-introdutoria'])
  })
})

describe('resolverSlides', () => {
  it('com policiamento a sim: Força Policial visível, Gestor de Segurança na posição normal, sem bullets migrados', () => {
    const resolvidos = resolverSlides(guiao, [condicaoJogo('policiamento', 'sim')], [], 'comp-teste')
    const temas = resolvidos.map((r) => r.slide.tema)
    expect(temas).toEqual(['Dados do jogo', 'Segurança (Força Policial)', 'Gestor de Segurança'])

    const forcaPolicial = resolvidos.find((r) => r.slide.id === 'forca-policial')!
    expect(forcaPolicial.bullets).toHaveLength(3)

    const gestor = resolvidos.find((r) => r.slide.id === 'gestor-seguranca')!
    expect(gestor.ordemFinal).toBe(7)
    expect(gestor.bullets).toHaveLength(1)
  })

  it('com policiamento a não: Força Policial desaparece, Gestor de Segurança sobe para a posição 3 e recebe as perguntas migradas — as de posicao "antes" antes dos bullets próprios, as de posicao por omissão ("depois") a seguir', () => {
    const resolvidos = resolverSlides(guiao, [condicaoJogo('policiamento', 'nao')], [], 'comp-teste')
    const temas = resolvidos.map((r) => r.slide.tema)
    expect(temas).toEqual(['Dados do jogo', 'Gestor de Segurança'])

    const gestor = resolvidos.find((r) => r.slide.id === 'gestor-seguranca')!
    expect(gestor.ordemFinal).toBe(3)
    expect(gestor.bullets.map((b) => b.texto)).toEqual([
      'Garantidas as condições de segurança?',
      'N.º de ARDs/PCSs',
      'Solicitar presença no debriefing',
    ])
  })

  it('com policiamento indeterminado: Força Policial fica visível (nunca esconde por indeterminação) e Gestor de Segurança fica na posição por omissão', () => {
    const resolvidos = resolverSlides(guiao, [], [], 'comp-teste')
    const temas = resolvidos.map((r) => r.slide.tema)
    expect(temas).toEqual(['Dados do jogo', 'Segurança (Força Policial)', 'Gestor de Segurança'])

    const gestor = resolvidos.find((r) => r.slide.id === 'gestor-seguranca')!
    expect(gestor.ordemFinal).toBe(7)
    expect(gestor.bullets).toHaveLength(1)
  })

  it('um bullet com condição própria a "não" é descartado, sem esconder o slide (que não tem condição)', () => {
    const guiaoComBulletCondicional: Guiao = {
      id: 'g2',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Apresentações',
          bullets: [
            { texto: 'Pergunta normal' },
            { texto: 'Confirmar VAR', condicao: { id: 'var', quando: 'sim' } },
          ],
          campos: [],
        },
      ],
    }
    const resolvidos = resolverSlides(guiaoComBulletCondicional, [condicaoJogo('var', 'nao')], [], 'comp-teste')
    expect(resolvidos).toHaveLength(1)
    expect(resolvidos[0]!.bullets.map((b) => b.texto)).toEqual(['Pergunta normal'])
  })

  it('um campo com condição própria a "não" é descartado, sem esconder os restantes campos do slide', () => {
    const biblioteca: Campo[] = [
      { id: 'transmissao', etiqueta: 'Transmissão', tipo: 'sim-nao' },
      { id: 'transmissao-tipo', etiqueta: 'Tipo de transmissão', tipo: 'texto' },
    ]
    const guiaoComCampoCondicional: Guiao = {
      id: 'g3',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Dados do jogo',
          bullets: [],
          campos: [
            { campoRef: 'transmissao' },
            { campoRef: 'transmissao-tipo', condicao: { id: 'transmissao', quando: 'sim' } },
          ],
        },
      ],
    }

    const comSim = resolverSlides(guiaoComCampoCondicional, [condicaoJogo('transmissao', 'sim')], biblioteca, 'comp-teste')
    expect(comSim[0]!.campos.map((c) => c.id)).toEqual(['transmissao', 'transmissao-tipo'])

    const comNao = resolverSlides(guiaoComCampoCondicional, [condicaoJogo('transmissao', 'nao')], biblioteca, 'comp-teste')
    expect(comNao[0]!.campos.map((c) => c.id)).toEqual(['transmissao'])

    const comIndeterminado = resolverSlides(guiaoComCampoCondicional, [], biblioteca, 'comp-teste')
    expect(comIndeterminado[0]!.campos.map((c) => c.id)).toEqual(['transmissao', 'transmissao-tipo'])
  })

  it('um bullet com textoAlternativo troca texto/descrição quando a condição resolve "sim", e mantém o original em "não"/indeterminado', () => {
    const guiaoComTextoAlternativo: Guiao = {
      id: 'g4',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Diretor de Campo',
          bullets: [
            {
              texto: 'Relembrar comportamento linear',
              descricao: 'Durante todo o jogo',
              textoAlternativo: {
                condicao: { id: 'protocolo-multibolas', quando: 'sim' },
                texto: 'Protocolo multibolas',
                descricao: 'Relembrar o procedimento',
              },
            },
          ],
          campos: [],
        },
      ],
    }

    const comSim = resolverSlides(guiaoComTextoAlternativo, [condicaoJogo('protocolo-multibolas', 'sim')], [], 'comp-teste')
    expect(comSim[0]!.bullets[0]).toMatchObject({ texto: 'Protocolo multibolas', descricao: 'Relembrar o procedimento' })

    const comNao = resolverSlides(guiaoComTextoAlternativo, [condicaoJogo('protocolo-multibolas', 'nao')], [], 'comp-teste')
    expect(comNao[0]!.bullets[0]).toMatchObject({ texto: 'Relembrar comportamento linear', descricao: 'Durante todo o jogo' })

    const comIndeterminado = resolverSlides(guiaoComTextoAlternativo, [], [], 'comp-teste')
    expect(comIndeterminado[0]!.bullets[0]).toMatchObject({
      texto: 'Relembrar comportamento linear',
      descricao: 'Durante todo o jogo',
    })
  })

  it('bug real corrigido: um bullet com `textosQuandoNaoAplicavel` troca texto/descrição quando o campo referenciado está N/A, mantém o original enquanto não está', () => {
    const guiaoComTextoNaoAplicavel: Guiao = {
      id: 'g4b',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Countdown e arbitragem',
          bullets: [
            {
              texto: 'Relembrar minutos da identificação e formação no túnel',
              descricao: 'Relembrar minutos de silêncio ou outras ativações',
              textosQuandoNaoAplicavel: [
                { campoId: 'countdown-identificacao', texto: 'Relembrar minutos para formação no túnel' },
                { campoId: 'countdown-formacao', texto: 'Relembrar minutos para identificação' },
              ],
            },
          ],
          campos: [],
        },
      ],
    }

    const valorNaoAplicavel = (campoId: string): ValorCampo => ({
      id: `v-${campoId}`,
      jogoId: 'j1',
      campoId,
      valor: null,
      estado: 'nao-aplicavel',
    })

    const semNada = resolverSlides(guiaoComTextoNaoAplicavel, [], [], 'comp-teste', [])
    expect(semNada[0]!.bullets[0]).toMatchObject({ texto: 'Relembrar minutos da identificação e formação no túnel' })

    const comIdentificacaoNa = resolverSlides(guiaoComTextoNaoAplicavel, [], [], 'comp-teste', [valorNaoAplicavel('countdown-identificacao')])
    expect(comIdentificacaoNa[0]!.bullets[0]).toMatchObject({ texto: 'Relembrar minutos para formação no túnel' })

    const comFormacaoNa = resolverSlides(guiaoComTextoNaoAplicavel, [], [], 'comp-teste', [valorNaoAplicavel('countdown-formacao')])
    expect(comFormacaoNa[0]!.bullets[0]).toMatchObject({ texto: 'Relembrar minutos para identificação' })
  })

  it('pedido do utilizador: `fraseAdicionalQuandoSim` acrescenta a frase tal e qual escrita (sem pontuação própria) quando a condição resolve "sim", combina-se com `textosQuandoNaoAplicavel` em vez de o substituir', () => {
    const guiaoComFraseAdicional: Guiao = {
      id: 'g4c',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Countdown e arbitragem',
          bullets: [
            {
              texto: 'Relembrar minutos da identificação e formação no túnel',
              textosQuandoNaoAplicavel: [{ campoId: 'countdown-identificacao', texto: 'Relembrar minutos para formação no túnel' }],
              fraseAdicionalQuandoSim: {
                condicao: { id: 'pausas-hidratacao', quando: 'sim' },
                frase: '(e Pausas Hidratação)',
              },
            },
          ],
          campos: [],
        },
      ],
    }

    const condicaoJogo = (condicaoId: string, estado: CondicaoJogo['estado']): CondicaoJogo => ({ id: `cj-${condicaoId}`, jogoId: 'j1', condicaoId, estado })

    const semHidratacao = resolverSlides(guiaoComFraseAdicional, [], [], 'comp-teste', [])
    expect(semHidratacao[0]!.bullets[0]).toMatchObject({ texto: 'Relembrar minutos da identificação e formação no túnel' })

    const comHidratacao = resolverSlides(guiaoComFraseAdicional, [condicaoJogo('pausas-hidratacao', 'sim')], [], 'comp-teste', [])
    expect(comHidratacao[0]!.bullets[0]).toMatchObject({
      texto: 'Relembrar minutos da identificação e formação no túnel (e Pausas Hidratação)',
    })

    // Combinado com N/A: a frase acrescenta-se ao texto JÁ TROCADO por `textosQuandoNaoAplicavel`, nunca ao original.
    const valorNaoAplicavel: ValorCampo = { id: 'v1', jogoId: 'j1', campoId: 'countdown-identificacao', valor: null, estado: 'nao-aplicavel' }
    const comNaEHidratacao = resolverSlides(guiaoComFraseAdicional, [condicaoJogo('pausas-hidratacao', 'sim')], [], 'comp-teste', [valorNaoAplicavel])
    expect(comNaEHidratacao[0]!.bullets[0]).toMatchObject({
      texto: 'Relembrar minutos para formação no túnel (e Pausas Hidratação)',
    })
  })

  it('`textoQuandoPreenchido` só troca o bullet quando o campo de texto tem resposta confirmada; sem resposta fica como estava', () => {
    const guiaoComTextoPreenchido: Guiao = {
      id: 'g-preenchido',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        {
          ordem: 1,
          tema: 'Força Policial',
          bullets: [
            {
              texto: 'Alteração de ordem pública, equipa de arbitragem?',
              descricao: 'Centro do terreno ou acesso aos balneários?',
              textoQuandoPreenchido: {
                campoId: 'ordem-publica',
                texto: 'Em caso de alteração de ordem pública, para onde se deve dirigir a equipa de arbitragem?',
              },
            },
          ],
          campos: [],
        },
      ],
    }
    const valor = (valorTexto: unknown, estado: ValorCampo['estado'], equipa?: ValorCampo['equipa']): ValorCampo => ({
      id: 'v1',
      jogoId: 'j1',
      campoId: 'ordem-publica',
      valor: valorTexto as ValorCampo['valor'],
      estado,
      equipa,
    })
    const original = { texto: 'Alteração de ordem pública, equipa de arbitragem?', descricao: 'Centro do terreno ou acesso aos balneários?' }
    const bulletCom = (v: ValorCampo[]) => resolverSlides(guiaoComTextoPreenchido, [], [], 'comp-teste', v)[0]!.bullets[0]!

    expect(bulletCom([])).toMatchObject(original)
    expect(bulletCom([valor('Balneários', 'sugerido')])).toMatchObject(original)
    expect(bulletCom([valor('   ', 'preenchido')])).toMatchObject(original)
    expect(bulletCom([valor('Balneários', 'preenchido', 'visitada')])).toMatchObject(original)

    const respondido = bulletCom([valor('Balneários', 'preenchido')])
    expect(respondido.texto).toBe('Em caso de alteração de ordem pública, para onde se deve dirigir a equipa de arbitragem?')
    expect(respondido.descricao).toBeUndefined()
  })

  it('um slide com `competicoes` só aparece na(s) competição(ões) listada(s), mesmo com a condição a sim', () => {
    const guiaoComSlideRestrito: Guiao = {
      id: 'g5',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        { ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [] },
        {
          ordem: 2,
          tema: 'VAR — indicações ao clube',
          condicao: { id: 'var', quando: 'sim' },
          competicoes: ['liga-3-placard'],
          bullets: [],
          campos: [],
        },
      ],
    }

    const naLiga3 = resolverSlides(guiaoComSlideRestrito, [condicaoJogo('var', 'sim')], [], 'liga-3-placard')
    expect(naLiga3.map((r) => r.slide.tema)).toEqual(['Dados do jogo', 'VAR — indicações ao clube'])

    const noutraCompeticao = resolverSlides(guiaoComSlideRestrito, [condicaoJogo('var', 'sim')], [], 'liga-portugal')
    expect(noutraCompeticao.map((r) => r.slide.tema)).toEqual(['Dados do jogo'])
  })

  it('pedido do utilizador: um slide com `notaCondicao` fica ESCONDIDO por omissão — só aparece com texto capturado não vazio, ao contrário de qualquer outro slide condicional (que fica visível até resolver "não")', () => {
    const guiaoComNota: Guiao = {
      id: 'g6',
      nome: 'Guião',
      desportoId: 'futebol',
      slides: [
        { ordem: 1, tema: 'Dados do jogo', bullets: [], campos: [] },
        { ordem: 2, tema: 'Nota introdutória', notaCondicao: 'nota-introdutoria', bullets: [], campos: [] },
      ],
    }

    const semNada = resolverSlides(guiaoComNota, [], [], 'comp-teste')
    expect(semNada.map((r) => r.slide.tema)).toEqual(['Dados do jogo'])

    const comEstadoSimMasSemTexto = resolverSlides(guiaoComNota, [condicaoJogo('nota-introdutoria', 'sim')], [], 'comp-teste')
    expect(comEstadoSimMasSemTexto.map((r) => r.slide.tema)).toEqual(['Dados do jogo'])

    const comTextoEmBranco: CondicaoJogo = { id: 'cj1', jogoId: 'j1', condicaoId: 'nota-introdutoria', estado: 'sim', texto: '   ' }
    const comTextoBranco = resolverSlides(guiaoComNota, [comTextoEmBranco], [], 'comp-teste')
    expect(comTextoBranco.map((r) => r.slide.tema)).toEqual(['Dados do jogo'])

    const comTexto: CondicaoJogo = { id: 'cj2', jogoId: 'j1', condicaoId: 'nota-introdutoria', estado: 'sim', texto: 'Bem-vindos ao jogo.' }
    const resolvidos = resolverSlides(guiaoComNota, [comTexto], [], 'comp-teste')
    expect(resolvidos.map((r) => r.slide.tema)).toEqual(['Dados do jogo', 'Nota introdutória'])
  })
})
