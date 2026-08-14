import { ROTULOS_DESFECHO_PONTO_VALIDAR } from './jogo'
import type { Jogo, Verificacao, PontoValidar, RegistoBoj, CondicaoJogo, SeccaoTextoRelatorio, ValorCabecalhoRelatorio, Evento } from './jogo'
import type { Competicao } from './competicao'
import type {
  Campo,
  ValorCampo,
  ValorMvp,
  ValorPoliciamento,
  ValorSimNaoComTexto,
  ValorSimNaoComTextoSeNao,
  ValorSimNaoComNumero,
  ValorOcorreuComTexto,
  ValorEntregueComTexto,
  ValorEnviadoComTexto,
  ValorSimNaoMalUsado,
} from './campo'
import { valorTemConteudo, resumoValorCampo, resolverCampo, TIPOS_COM_BOTOES } from './campo'
import type { Desporto } from './desporto'
import { aplicavelACompeticao } from './desporto'
import { avaliarCondicao } from './condicaoJogo'
import { formatarAssistencia, formatarData, formatarHora } from './formatacao'
import { preencherModelo } from './preencherModelo'
import {
  seccoesFolha,
  ROTULOS_ESCALA_QUALITATIVA,
  type ConfiguracaoBoj,
  type SeccaoAgregada,
  type SeccaoTextoLivre,
  type OrigemAgregadaBoj,
  type OrigemBlocoBoj,
  type BlocoOutrosComentarios,
  type InformacaoAdicionalBoj,
  type ReferenciaPlaceholder,
  type EscalaQualitativa,
} from './boletim'

export interface ContextoGeracaoBoj {
  jogo: Pick<Jogo, 'numero' | 'dataHora' | 'estadio'>
  competicao: Pick<Competicao, 'id' | 'nome' | 'camposObrigatorios'>
  desporto: Pick<Desporto, 'registaEventos' | 'catalogoVerificacoes'>
  bibliotecaCampos: readonly Campo[]
  valoresCampos: readonly ValorCampo[]
  condicoesJogo: readonly CondicaoJogo[]
  verificacoes: readonly Verificacao[]
  pontosValidar: readonly PontoValidar[]
  registosBoj: readonly RegistoBoj[]
  eventos: readonly Evento[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

// ---------------------------------------------------------------------------
// Cabeçalho
// ---------------------------------------------------------------------------

/**
 * Os 7 campos do cabeçalho do BOJ são estrutura fixa do próprio relatório (existem em qualquer
 * jogo, de qualquer desporto) — resolvidos por id direto a partir do `Jogo`, nunca por um `Campo`
 * da biblioteca. `resultado` só se calcula a partir de `Evento`s quando `desporto.registaEventos`
 * (só futebol) — nos outros desportos fica sempre em branco, para o delegado escrever à mão a
 * partir do marcador (`PLANO.md` secção 6: eventos não alimentam o corpo de relatório nenhum,
 * só o resultado calculado a partir dos golos).
 */
export function gerarCabecalhoBoj(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): ValorCabecalhoRelatorio[] {
  return config.cabecalho.map((c) => ({ id: c.id, etiqueta: c.etiqueta, valor: valorCabecalho(c.id, contexto) }))
}

function valorCabecalho(id: string, contexto: ContextoGeracaoBoj): string {
  const { jogo, nomeEquipaVisitada, nomeEquipaVisitante } = contexto
  switch (id) {
    case 'jogo':
      return `${nomeEquipaVisitada} - ${nomeEquipaVisitante}`
    case 'competicao':
      return contexto.competicao.nome
    case 'numero-jogo':
      return jogo.numero
    case 'hora-jogo':
      return formatarHora(jogo.dataHora)
    case 'data-jogo':
      return formatarData(jogo.dataHora)
    case 'estadio':
      return jogo.estadio
    case 'delegados':
      return nomesDePresenca('delegado', contexto).join(', ')
    case 'resultado':
      return contexto.desporto.registaEventos ? resultadoDosEventos(contexto) : ''
    default:
      return ''
  }
}

function nomesDePresenca(campoId: string, contexto: ContextoGeracaoBoj): string[] {
  return contexto.valoresCampos.filter((v) => v.campoId === campoId && v.valor === true && v.nome?.trim()).map((v) => v.nome!.trim())
}

function resultadoDosEventos(contexto: ContextoGeracaoBoj): string {
  const golos = contexto.eventos.filter((e) => e.tipo === 'golo')
  const golosVisitada = golos.filter((e) => e.equipa === 'visitada').length
  const golosVisitante = golos.filter((e) => e.equipa === 'visitante').length
  if (golos.length === 0) return ''
  return `${golosVisitada} - ${golosVisitante}`
}

// ---------------------------------------------------------------------------
// Extração de sub-valores (para "campos diretos" e placeholders com `subCampo`)
// ---------------------------------------------------------------------------

function valorCampoDoContexto(campoId: string, contexto: ContextoGeracaoBoj, equipa?: 'visitada' | 'visitante'): ValorCampo | undefined {
  return contexto.valoresCampos.find((v) => v.campoId === campoId && v.equipa === equipa)
}

/**
 * Todos os sub-valores nomeados de um `Campo` composto, como texto — chave `'valor'` é sempre o
 * resumo de uma linha só (equivalente a `resumoValorCampo`, mas cobre também os tipos sem botões
 * que `resumoValorCampo` não trata: `texto`, `numero`, `assistencia`). Só os tipos realmente
 * usados pelo BOJ têm sub-chaves próprias — um tipo não tratado aqui devolve só `{valor: ''}`.
 */
function subValoresCampo(campo: Campo, valorCampo: ValorCampo | undefined, contexto: ContextoGeracaoBoj): Record<string, string> {
  const preenchido = valorCampo && valorTemConteudo(campo, valorCampo)

  if (campo.tipo === 'presenca') {
    const nome = valorCampo?.valor === true ? (valorCampo.nome?.trim() ?? '') : ''
    return { valor: valorCampo?.valor === true ? (nome ? `Presente — ${nome}` : 'Presente') : 'Ausente', nome, presente: valorCampo?.valor === true ? 'Sim' : 'Não' }
  }
  if (campo.tipo === 'texto') {
    const texto = typeof valorCampo?.valor === 'string' ? valorCampo.valor : ''
    return { valor: texto }
  }
  if (campo.tipo === 'numero') {
    const numero = typeof valorCampo?.valor === 'number' ? String(valorCampo.valor) : ''
    return { valor: numero }
  }
  if (campo.tipo === 'assistencia') {
    return { valor: preenchido ? formatarAssistencia(valorCampo?.valor as never) : '' }
  }
  if (campo.tipo === 'sim-nao-com-texto') {
    const v = valorCampo?.valor as ValorSimNaoComTexto | null
    return { valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor) : '', texto: v?.texto?.trim() ?? '' }
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const v = valorCampo?.valor as ValorSimNaoComTextoSeNao | null
    return { valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor) : '', motivo: v?.motivo?.trim() ?? '' }
  }
  if (campo.tipo === 'sim-nao-com-numero') {
    const v = valorCampo?.valor as ValorSimNaoComNumero | null
    return { valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor) : '', numero: v?.numero !== null && v?.numero !== undefined ? String(v.numero) : '' }
  }
  if (campo.tipo === 'mvp') {
    const v = valorCampo?.valor as ValorMvp | null
    const equipaJogador = v?.equipaJogador === 'visitada' ? contexto.nomeEquipaVisitada : v?.equipaJogador === 'visitante' ? contexto.nomeEquipaVisitante : ''
    return {
      valor: preenchido ? `${v?.nomeJogador ?? ''} (n.º ${v?.numeroJogador ?? ''})` : '',
      nomeJogador: v?.nomeJogador?.trim() ?? '',
      numeroJogador: v?.numeroJogador?.trim() ?? '',
      equipaJogador,
      entregueA: v?.entregueA?.trim() ?? '',
      minutoSms: v?.minutoSms?.trim() ?? '',
      cerimoniaConforme: v?.cerimoniaConforme === true ? 'Sim' : v?.cerimoniaConforme === false ? 'Não' : '',
    }
  }
  if (campo.tipo === 'policiamento') {
    const v = valorCampo?.valor as ValorPoliciamento | null
    return {
      valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor) : '',
      forcaPolicial: v?.forcaPolicial?.trim() ?? '',
      numEfetivos: v?.numEfetivos !== null && v?.numEfetivos !== undefined ? String(v.numEfetivos) : '',
    }
  }
  if (TIPOS_COM_BOTOES.includes(campo.tipo)) {
    return { valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor, valorCampo?.nome) : '' }
  }
  return { valor: '' }
}

// ---------------------------------------------------------------------------
// Secções
// ---------------------------------------------------------------------------

const ROTULO_PARA_ESCALA: Record<string, EscalaQualitativa> = {
  ok: 'excelente',
  anomalia: 'insatisfatorio',
}

/** Verificações do papel `superficie-jogo` (ver `ItemVerificacao.papel`) — id varia por desporto, nunca fixo (regra 4 do `CLAUDE.md`). */
function verificacoesSuperficieJogo(contexto: ContextoGeracaoBoj): Verificacao[] {
  const itemSuperficie = contexto.desporto.catalogoVerificacoes.find((i) => i.papel === 'superficie-jogo')
  if (!itemSuperficie) return []
  return contexto.verificacoes.filter((v) => v.item === itemSuperficie.id)
}

/**
 * Ids de `Verificacao` já reclamados por alguma secção específica (superfície de jogo ou
 * `verificacoesPorItens`) em QUALQUER secção do config — calculado uma vez para o config inteiro,
 * não por secção, para "verificacoesRestantes" (Condições do Estádio/Pavilhão) nunca duplicar uma
 * verificação já mostrada noutra secção mais específica (ex.: marcas concorrentes, publicidade das
 * competições, ambas em Organização Comercial).
 */
function idsVerificacaoReclamados(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): Set<string> {
  const ids = new Set<string>()
  for (const seccao of seccoesFolha(config)) {
    if (seccao.tipo !== 'agregada') continue
    for (const origem of seccao.alimentadoPor) {
      if (origem.tipo === 'verificacaoPorPapel') {
        verificacoesSuperficieJogo(contexto).forEach((v) => ids.add(v.id))
      }
      if (origem.tipo === 'verificacoesPorItens') {
        contexto.verificacoes.filter((v) => origem.itens.includes(v.item)).forEach((v) => ids.add(v.id))
      }
    }
  }
  return ids
}

function gerarSeccaoAgregada(seccao: SeccaoAgregada, contexto: ContextoGeracaoBoj, idsReclamados: Set<string>): SeccaoTextoRelatorio {
  const linhas: string[] = []
  let piorEscala: EscalaQualitativa | undefined

  function considerarEscala(candidata: EscalaQualitativa) {
    const ordem: EscalaQualitativa[] = ['excelente', 'bom', 'satisfatorio', 'insatisfatorio']
    if (!piorEscala || ordem.indexOf(candidata) > ordem.indexOf(piorEscala)) piorEscala = candidata
  }

  for (const origem of seccao.alimentadoPor) {
    linhas.push(...linhasOrigemAgregada(origem, contexto, idsReclamados, considerarEscala))
  }

  return { id: seccao.id, titulo: seccao.titulo, escala: piorEscala ?? 'excelente', texto: linhas.join('\n') }
}

function linhasOrigemAgregada(
  origem: OrigemAgregadaBoj,
  contexto: ContextoGeracaoBoj,
  idsReclamados: Set<string>,
  considerarEscala: (e: EscalaQualitativa) => void,
): string[] {
  if (origem.tipo === 'verificacaoPorPapel') {
    return verificacoesSuperficieJogo(contexto).flatMap((v) => linhaVerificacao(v, contexto, considerarEscala))
  }
  if (origem.tipo === 'verificacoesPorItens') {
    return contexto.verificacoes.filter((v) => origem.itens.includes(v.item)).flatMap((v) => linhaVerificacao(v, contexto, considerarEscala))
  }
  if (origem.tipo === 'verificacoesRestantes') {
    return contexto.verificacoes.filter((v) => !idsReclamados.has(v.id)).flatMap((v) => linhaVerificacao(v, contexto, considerarEscala))
  }
  if (origem.tipo === 'pontosValidar') {
    return contexto.pontosValidar
      .filter((p) => p.desfecho && p.desfecho !== 'resolvido')
      .map((p) => {
        considerarEscala('satisfatorio')
        return `${p.descricao} (${ROTULOS_DESFECHO_PONTO_VALIDAR[p.desfecho!]})`
      })
  }
  // registosBoj
  return contexto.registosBoj
    .filter((r) => r.anomalia)
    .map((r) => {
      considerarEscala('insatisfatorio')
      return r.descricao
    })
}

function linhaVerificacao(v: Verificacao, contexto: ContextoGeracaoBoj, considerarEscala: (e: EscalaQualitativa) => void): string[] {
  if (v.estado === 'na') return []
  const item = contexto.desporto.catalogoVerificacoes.find((i) => i.id === v.item)
  const etiqueta = item?.etiqueta ?? v.item
  if (v.estado === 'anomalia') {
    considerarEscala(ROTULO_PARA_ESCALA.anomalia!)
    return [`${etiqueta}: ${v.nota ?? 'anomalia registada'}`]
  }
  considerarEscala(ROTULO_PARA_ESCALA.ok!)
  return []
}

/**
 * `camposReferenciados` de "Preparação do jogo"/"Organização da imprensa" (as duas únicas secções
 * `ambito: 'por-equipa'` do BOJ, sempre só da equipa visitada — ver `notas.equipaVisitada` do
 * seed) inclui campos como `diretor-imprensa`, cujo `ValorCampo` fica gravado com `equipa` definida.
 * Sem procurar pela equipa certa, a busca nunca encontrava o valor (`equipa === undefined` nunca
 * bate com uma linha gravada `equipa: 'visitada'`) — secção ficava sempre vazia mesmo com dados.
 */
function gerarSeccaoTextoLivre(seccao: SeccaoTextoLivre, contexto: ContextoGeracaoBoj): SeccaoTextoRelatorio {
  const linhasCondicoes = (seccao.condicoesReferenciadas ?? [])
    .map(({ condicaoId, etiqueta }) => {
      const estado = avaliarCondicao({ id: condicaoId, quando: 'sim' }, [...contexto.condicoesJogo])
      if (estado !== 'sim' && estado !== 'nao') return ''
      return `${etiqueta}: ${estado === 'sim' ? 'Sim' : 'Não'}`
    })
    .filter(Boolean)

  const linhasCampos = (seccao.camposReferenciados ?? [])
    .map((campoId) => {
      const campo = contexto.bibliotecaCampos.find((c) => c.id === campoId)
      if (!campo) return ''
      const valorCampo = valorCampoDoContexto(campoId, contexto, campo.ambito === 'por-equipa' ? 'visitada' : undefined)
      const { valor } = subValoresCampo(campo, valorCampo, contexto)
      return valor ? `${campo.etiqueta}: ${valor}` : ''
    })
    .filter(Boolean)

  const linhas = [...linhasCondicoes, ...linhasCampos]
  return {
    id: seccao.id,
    titulo: seccao.titulo,
    ...(seccao.comEscala ? { escala: 'excelente' as EscalaQualitativa } : {}),
    texto: linhas.join('\n'),
  }
}

export function gerarSeccoesBoj(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): SeccaoTextoRelatorio[] {
  const idsReclamados = idsVerificacaoReclamados(config, contexto)
  return seccoesFolha(config).map((seccao) =>
    seccao.tipo === 'agregada' ? gerarSeccaoAgregada(seccao, contexto, idsReclamados) : gerarSeccaoTextoLivre(seccao, contexto),
  )
}

// ---------------------------------------------------------------------------
// Outros comentários — blocos e informações adicionais
// ---------------------------------------------------------------------------

function valoresParaModelo(origem: OrigemBlocoBoj, contexto: ContextoGeracaoBoj, equipa?: 'visitada' | 'visitante'): Record<string, string> {
  if (origem.tipo === 'manual') return {}
  const valores: Record<string, string> = {}
  for (const [placeholder, ref] of Object.entries(origem.campos)) {
    valores[placeholder] = valorPlaceholder(ref, contexto, equipa)
  }
  return valores
}

function valorPlaceholder(ref: ReferenciaPlaceholder, contexto: ContextoGeracaoBoj, equipa?: 'visitada' | 'visitante'): string {
  const campo = contexto.bibliotecaCampos.find((c) => c.id === ref.campoId)
  if (!campo) return ''
  const valorCampo = valorCampoDoContexto(ref.campoId, contexto, campo.ambito === 'por-equipa' ? equipa : undefined)
  const extraidos = subValoresCampo(campo, valorCampo, contexto)
  return (ref.subCampo ? extraidos[ref.subCampo] : extraidos.valor) ?? ''
}

/** `true` se o bloco tem pelo menos um placeholder preenchido — blocos `manual` ou totalmente vazios não entram no texto final (nunca uma linha "Rega: ;" sem nada a dizer). */
function blocoTemConteudo(origem: OrigemBlocoBoj, valores: Record<string, string>): boolean {
  if (origem.tipo === 'manual') return false
  return Object.values(valores).some((v) => v.trim() !== '')
}

function gerarBloco(bloco: BlocoOutrosComentarios, contexto: ContextoGeracaoBoj): string | null {
  const valores = valoresParaModelo(bloco.origem, contexto)
  if (!blocoTemConteudo(bloco.origem, valores)) return null
  return preencherModelo(bloco.modelo, valores)
}

function gerarInformacaoAdicional(item: InformacaoAdicionalBoj, contexto: ContextoGeracaoBoj): string | null {
  if (item.condicao && avaliarCondicao(item.condicao, [...contexto.condicoesJogo]) !== 'sim') return null
  if (!aplicavelACompeticao(item, contexto.competicao.id)) return null

  if (item.id === 'elementos-organizacao') return gerarElementosOrganizacao(item, contexto)
  if (item.id === 'ranking-puro-futebol') return gerarRankingPuroFutebol(contexto)
  if (item.id === 'equipa-arbitragem') return gerarEquipaArbitragem(item, contexto)

  if (item.ambito === 'por-equipa') {
    const linhas = (['visitada', 'visitante'] as const)
      .map((equipa) => {
        const valores = valoresParaModelo(item.origem, contexto, equipa)
        if (!blocoTemConteudo(item.origem, valores)) return null
        return preencherModelo(item.modelo, { ...valores, equipa: equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante })
      })
      .filter((l): l is string => l !== null)
    return linhas.length > 0 ? linhas.join('\n') : null
  }

  const valores = valoresParaModelo(item.origem, contexto)
  if (!blocoTemConteudo(item.origem, valores)) return null
  return preencherModelo(item.modelo, valores)
}

/** Estrutura fixa do BOJ (`PLANO.md` secção 7) — uma linha por função presente, por equipa; não configurável campo a campo, só o texto do `modelo`/`subFrase`. */
function gerarElementosOrganizacao(item: InformacaoAdicionalBoj, contexto: ContextoGeracaoBoj): string | null {
  if (item.origem.tipo !== 'camposNomeados') return null
  const referencias = Object.entries(item.origem.campos)
  const funcoes = item.funcoes ?? []

  const blocosPorEquipa = (['visitada', 'visitante'] as const).map((equipa) => {
    const nomeEquipa = equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante
    const linhas = referencias
      .map(([, ref], indice) => {
        const campo = contexto.bibliotecaCampos.find((c) => c.id === ref.campoId)
        if (!campo) return null
        const valorCampo = valorCampoDoContexto(ref.campoId, contexto, campo.ambito === 'por-equipa' ? equipa : undefined)
        const { nome, presente } = subValoresCampo(campo, valorCampo, contexto)
        if (!nome) return null
        const funcao = funcoes[indice] ?? campo.etiqueta
        return preencherModelo(item.subFrase ?? '', { funcao, nome, presente: presente === 'Sim' ? '' : ' (ausente)' })
      })
      .filter((l): l is string => l !== null)
    if (linhas.length === 0) return null
    return preencherModelo(item.modelo, { equipa: nomeEquipa, lista_elementos: linhas.join('\n') })
  })

  const preenchidos = blocosPorEquipa.filter((b): b is string => b !== null)
  return preenchidos.length > 0 ? preenchidos.join('\n') : null
}

/**
 * Equipa de arbitragem (árbitro, assistentes, 4.º árbitro, VAR/AVAR, observador, cronometrista,
 * técnico de limpeza) — uma linha só por função com valor, nunca uma lista fixa: nem todos os
 * desportos têm todas estas funções (ex.: AA1/AA2/VAR só existem em futebol; 2.º/3.º árbitro só em
 * futsal/futebol de praia), mas o `campoId` de cada uma é o mesmo em qualquer guião — a própria
 * ausência de valor é que decide, nunca um `if (desporto === ...)` aqui (regra 4 do `CLAUDE.md`).
 */
function gerarEquipaArbitragem(item: InformacaoAdicionalBoj, contexto: ContextoGeracaoBoj): string | null {
  if (item.origem.tipo !== 'camposNomeados') return null
  const referencias = Object.entries(item.origem.campos)
  const funcoes = item.funcoes ?? []

  const linhas = referencias
    .map(([, ref], indice) => {
      const campo = contexto.bibliotecaCampos.find((c) => c.id === ref.campoId)
      if (!campo) return null
      const valorCampo = valorCampoDoContexto(ref.campoId, contexto)
      const extraidos = subValoresCampo(campo, valorCampo, contexto)
      const valor = campo.tipo === 'presenca' ? extraidos.nome : extraidos.valor
      if (!valor?.trim()) return null
      const funcao = funcoes[indice] ?? campo.etiqueta
      return preencherModelo(item.subFrase ?? '', { funcao, valor })
    })
    .filter((l): l is string => l !== null)

  if (linhas.length === 0) return null
  return preencherModelo(item.modelo, { lista_elementos: linhas.join('\n') })
}

/** Ranking Puro Futebol — soma calculada pela app a partir das parcelas já registadas (`Campo.tipo === 'lista-numerica-com-soma'`). */
function gerarRankingPuroFutebol(contexto: ContextoGeracaoBoj): string | null {
  const campo = contexto.bibliotecaCampos.find((c) => c.id === 'ranking-puro-futebol')
  if (!campo) return null

  const linhas = (['visitada', 'visitante'] as const)
    .map((equipa) => {
      const valorCampo = valorCampoDoContexto('ranking-puro-futebol', contexto, equipa)
      const parcelas = Array.isArray(valorCampo?.valor) ? (valorCampo.valor as string[]).filter((p) => p.trim() !== '') : []
      if (parcelas.length === 0) return null
      const total = parcelas.reduce((soma, parcela) => soma + (Number(parcela) || 0), 0)
      const nomeEquipa = equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante
      return `- ${nomeEquipa}: ${parcelas.join(' + ')} = ${total}`
    })
    .filter((l): l is string => l !== null)

  return linhas.length > 0 ? linhas.join('\n') : null
}

/** Texto completo de "Outros comentários" — blocos e informações adicionais sem conteúdo ficam omitidos (nunca uma linha vazia por preencher). */
export function gerarOutrosComentarios(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): string {
  const linhasBlocos = config.outrosComentarios.blocos.map((b) => gerarBloco(b, contexto)).filter((l): l is string => l !== null)
  const linhasInformacoes = config.outrosComentarios.informacoesAdicionais
    .map((i) => gerarInformacaoAdicional(i, contexto))
    .filter((l): l is string => l !== null)

  const partes: string[] = [...linhasBlocos]
  if (linhasInformacoes.length > 0) {
    partes.push('----- INFORMAÇÕES ADICIONAIS -----')
    partes.push(...linhasInformacoes)
  }
  return partes.join('\n')
}

/** Rótulo de exibição da escala de uma secção — atalho para `ROTULOS_ESCALA_QUALITATIVA`. */
export function rotuloEscala(escala: EscalaQualitativa | undefined): string {
  return escala ? ROTULOS_ESCALA_QUALITATIVA[escala] : ''
}

/** Gera todas as secções do BOJ, mais "Outros comentários" como última secção (sempre presente, mesmo que vazia — o delegado pode sempre escrever ali). */
export function gerarBoj(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): SeccaoTextoRelatorio[] {
  return [...gerarSeccoesBoj(config, contexto), { id: 'outros-comentarios', titulo: 'Outros comentários', texto: gerarOutrosComentarios(config, contexto) }]
}

/** Concatena as secções num único texto — "copiar tudo" (ver `Relatorio.textoEditado`). */
export function textoCompletoBoj(cabecalho: ValorCabecalhoRelatorio[], seccoes: SeccaoTextoRelatorio[]): string {
  const linhasCabecalho = cabecalho.map((c) => `${c.etiqueta}: ${c.valor || '—'}`).join('\n')
  const blocosSeccoes = seccoes.map((s) => {
    const titulo = s.escala ? `${s.titulo} — ${rotuloEscala(s.escala as EscalaQualitativa)}` : s.titulo
    return `${titulo}\n${s.texto}`.trim()
  })
  return [linhasCabecalho, ...blocosSeccoes].join('\n\n')
}

// ---------------------------------------------------------------------------
// Candidatos a inserir — painel do wizard (nenhuma secção do BOJ tem Campo/pendente próprio;
// isto é o que alimenta a lista de onde puxar dados já recolhidos noutro sítio da app)
// ---------------------------------------------------------------------------

export type OrigemCandidatoInsercao = 'registoBoj' | 'pontoValidar' | 'verificacao' | 'campoCompeticao' | 'feedback'

/** Uma sugestão pronta a inserir em qualquer secção do BOJ — `fotos` só vem preenchido para `RegistoBoj` com fotografias anexadas. */
export interface CandidatoInsercao {
  id: string
  origem: OrigemCandidatoInsercao
  texto: string
  fotos: readonly string[]
}

/**
 * Tipos de campo "feedback" — sempre candidatos quando preenchidos, sejam a resposta boa ou má e
 * mesmo sem ser "um problema" (pedido do utilizador: "campos que podem não ser problema mas têm
 * dados"). Cobre tanto o feedback direto ("Como correu media?") como os campos com dados
 * descritivos por trás de um sim — nomes de quem foi à flash interview ou selecionado para o
 * controlo antidopagem, força policial, tipo de media — nunca os puramente binários (`sim-nao`,
 * `combinado-nao-combinado`, ...), que não têm nada a acrescentar além do próprio sim/não.
 * Distintos dos tipos "X-com-texto" abaixo, cuja resposta positiva É o caminho normal (silencioso)
 * e só a negativa é que vale a pena oferecer para o BOJ.
 */
const TIPOS_FEEDBACK: readonly Campo['tipo'][] = [
  'correu-com-texto',
  'sim-nao-com-jogadores',
  'obtido-com-jogador-treinador',
  'media-local',
  'policiamento',
  'sim-nao-com-texto',
  'sim-nao-com-numero',
]

/** Um campo cujo estado negativo ("não ocorreu", "não entregue", ...) é candidato a inserir — "coisas que não correram como esperado". */
function textoSeEstadoNegativo(campo: Campo, valor: ValorCampo['valor']): string | null {
  if (campo.tipo === 'ocorreu-com-texto') {
    const v = valor as ValorOcorreuComTexto
    return v.estado === 'nao-ocorreu' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'sim-nao-com-texto-se-nao') {
    const v = valor as ValorSimNaoComTextoSeNao
    return v.estado === 'nao' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'entregue-com-texto') {
    const v = valor as ValorEntregueComTexto
    return v.estado === 'nao-entregue' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'enviado-com-texto') {
    const v = valor as ValorEnviadoComTexto
    return v.estado === 'nao-enviado' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  if (campo.tipo === 'sim-nao-mal-usado') {
    const v = valor as ValorSimNaoMalUsado
    return v.estado === 'mal-usado' ? `${campo.etiqueta}: ${resumoValorCampo(campo, valor)}` : null
  }
  return null
}

/**
 * Candidatos de `ValorCampo` espalhados pela app — dois grupos: campos de feedback (sempre
 * candidatos, ex.: "Como correu media?") e campos cujo estado negativo é que interessa ("Acompanhar
 * media" só quando "Não ocorreu", não quando correu bem — isso não precisa de nenhuma nota extra).
 */
function candidatosDeValoresCampos(contexto: ContextoGeracaoBoj): CandidatoInsercao[] {
  const candidatos: CandidatoInsercao[] = []
  for (const valorCampo of contexto.valoresCampos) {
    const campo = contexto.bibliotecaCampos.find((c) => c.id === valorCampo.campoId)
    if (!campo || !valorTemConteudo(campo, valorCampo)) continue

    if (TIPOS_FEEDBACK.includes(campo.tipo)) {
      candidatos.push({
        id: `feedback:${valorCampo.id}`,
        origem: 'feedback',
        texto: `${campo.etiqueta}: ${resumoValorCampo(campo, valorCampo.valor)}`,
        fotos: [],
      })
      continue
    }

    // `lista-repetivel` (ex.: Ações do clube/FPF, Notas adicionais) — sem resumo de uma linha em
    // `resumoValorCampo` (não é um dos `TIPOS_COM_BOTOES`), junta as entradas à parte.
    if (campo.tipo === 'lista-repetivel' && Array.isArray(valorCampo.valor)) {
      const entradas = valorCampo.valor.filter((item) => item.trim() !== '')
      if (entradas.length > 0) {
        candidatos.push({ id: `feedback:${valorCampo.id}`, origem: 'feedback', texto: `${campo.etiqueta}: ${entradas.join('; ')}`, fotos: [] })
      }
      continue
    }

    const textoNegativo = textoSeEstadoNegativo(campo, valorCampo.valor)
    if (textoNegativo) candidatos.push({ id: `feedback:${valorCampo.id}`, origem: 'feedback', texto: textoNegativo, fotos: [] })
  }
  return candidatos
}

/**
 * Campos obrigatórios desta competição (ex.: MVP, Ranking Puro Futebol) — aparecem sempre na
 * lista, preenchidos ou não ("Por preencher" enquanto não há resposta), para nunca ficarem fora
 * de vista: são obrigatórios desta competição, o delegado tem de saber que existem mesmo antes de
 * os responder. Id estável por campo+equipa (não pelo `ValorCampo`, que pode ainda não existir).
 */
function candidatosCamposCompeticao(contexto: ContextoGeracaoBoj): CandidatoInsercao[] {
  const candidatos: CandidatoInsercao[] = []
  for (const ref of contexto.competicao.camposObrigatorios) {
    const campo = resolverCampo(ref, contexto.bibliotecaCampos)
    if (!campo) continue
    const equipas: (undefined | 'visitada' | 'visitante')[] = campo.ambito === 'por-equipa' ? ['visitada', 'visitante'] : [undefined]
    for (const equipa of equipas) {
      const valorCampo = valorCampoDoContexto(campo.id, contexto, equipa)
      const { valor } = subValoresCampo(campo, valorCampo, contexto)
      const etiquetaEquipa = equipa === 'visitada' ? contexto.nomeEquipaVisitada : equipa === 'visitante' ? contexto.nomeEquipaVisitante : ''
      const etiqueta = etiquetaEquipa ? `${campo.etiqueta} (${etiquetaEquipa})` : campo.etiqueta
      candidatos.push({
        id: `campoCompeticao:${campo.id}:${equipa ?? 'jogo'}`,
        origem: 'campoCompeticao',
        texto: `${etiqueta}: ${valor || 'Por preencher'}`,
        fotos: [],
      })
    }
  }
  return candidatos
}

/**
 * Todos os dados já recolhidos no jogo, prontos a arrastar/inserir em qualquer secção do BOJ —
 * registos do BOJ (anomalias e informações, decisão 2.1 do plano), pontos a validar por resolver,
 * verificações com anomalia, campos obrigatórios da competição, e feedback/estados negativos de
 * qualquer parte da app. Nunca inclui `Ocorrencia` nem `Evento` (decisão 2.1 — só do RO/cabeçalho).
 */
export function candidatosInsercaoBoj(contexto: ContextoGeracaoBoj): CandidatoInsercao[] {
  const registos: CandidatoInsercao[] = contexto.registosBoj.map((r) => ({
    id: r.id,
    origem: 'registoBoj',
    texto: r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao,
    fotos: r.fotos,
  }))

  const pontos: CandidatoInsercao[] = contexto.pontosValidar
    .filter((p) => p.desfecho !== 'resolvido')
    .map((p) => ({
      id: p.id,
      origem: 'pontoValidar',
      texto: p.desfecho ? `${p.descricao} (${ROTULOS_DESFECHO_PONTO_VALIDAR[p.desfecho]})` : p.descricao,
      fotos: [],
    }))

  const verificacoesComAnomalia: CandidatoInsercao[] = contexto.verificacoes
    .filter((v) => v.estado === 'anomalia')
    .map((v) => {
      const item = contexto.desporto.catalogoVerificacoes.find((i) => i.id === v.item)
      return { id: v.id, origem: 'verificacao' as const, texto: `${item?.etiqueta ?? v.item}: ${v.nota ?? 'anomalia registada'}`, fotos: v.fotos }
    })

  return [...registos, ...pontos, ...verificacoesComAnomalia, ...candidatosCamposCompeticao(contexto), ...candidatosDeValoresCampos(contexto)]
}
