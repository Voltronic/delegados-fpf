import { placarDosEventos, ROTULOS_DESFECHO_PONTO_VALIDAR } from './jogo'
import type { Jogo, Verificacao, PontoValidar, RegistoBoj, CondicaoJogo, SeccaoTextoRelatorio, ValorCabecalhoRelatorio, Evento, Anexo } from './jogo'
import type { Competicao } from './competicao'
import type {
  Campo,
  EntradaAcaoComMomento,
  MomentoAcao,
  ValorAssistencia,
  ValorCampo,
  ValorMvp,
  ValorObtidoComJogadorTreinador,
  ValorPoliciamento,
  ValorSimNaoComTexto,
  ValorSimNaoComTextoSeNao,
  ValorSimNaoComNumero,
} from './campo'
import { ROTULOS_MOMENTO_ACAO, valorTemConteudo, resumoValorCampo, TIPOS_COM_BOTOES } from './campo'
import type { Desporto } from './desporto'
import { aplicavelACompeticao } from './desporto'
import { avaliarCondicao } from './condicaoJogo'
import { formatarAssistencia, formatarData, formatarHora } from './formatacao'
import { itensAutomaticosDebriefing, ordenarPorEstadoDebriefing } from './debriefing'
import type { TemaDebriefing, EstadoItemDebriefing } from './debriefing'
import {
  seccoesFolha,
  ROTULOS_ESCALA_QUALITATIVA,
  numerarBloco,
  type ConfiguracaoBoj,
  type SeccaoAgregada,
  type SeccaoTextoLivre,
  type OrigemAgregadaBoj,
  type ReferenciaCampoBoj,
  type ReferenciaCondicaoBoj,
  type EscalaQualitativa,
  type ItemNumeradoBoj,
  type TemplateOutrosComentariosBoj,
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
  /** Entradas manuais do Debriefing final (`domain/debriefing.ts`) — só para os "campos fixos" de "Outros comentários" (`temas do debriefing`); opcional porque a maioria dos testes/chamadores não mexe no debriefing. */
  temasDebriefing?: readonly TemaDebriefing[]
  /** Estado (`oculto`/`falado`/`ordem`) de cada item do Debriefing final — idem. */
  estadosItemDebriefing?: readonly EstadoItemDebriefing[]
  /** Anexos do jogo (`Anexo.pontoValidarId`, fotos/PDF de um `PontoValidar`) — opcional, só para `anexosPontosValidarAutoColocados`; a maioria dos testes/chamadores não mexe em anexos. */
  anexos?: readonly Anexo[]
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
  const { visitada, visitante } = placarDosEventos(contexto.eventos)
  if (visitada + visitante === 0) return ''
  return `${visitada} - ${visitante}`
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
    // `!preenchido` cobre tanto "nunca respondido" (`valorCampo` nem existe) como "Presente" tocado
    // mas sem nome escrito ainda (`valorTemConteudo` exige nome para `presente === true`) — bug real
    // encontrado ao escrever o teste de "Organização de Segurança": sem isto, um campo `presenca`
    // NUNCA respondido mostrava sempre "Ausente" em vez de ficar de fora do BOJ (`valorCampo?.valor
    // === true` é `false` tanto para `false` explícito como para `undefined`, indistinguíveis).
    if (!preenchido) return { valor: '', nome: '', presente: '' }
    const nome = valorCampo!.valor === true ? (valorCampo!.nome?.trim() ?? '') : ''
    return { valor: valorCampo!.valor === true ? (nome ? `Presente — ${nome}` : 'Presente') : 'Ausente', nome, presente: valorCampo!.valor === true ? 'Sim' : 'Não' }
  }
  if (campo.tipo === 'texto') {
    const texto = typeof valorCampo?.valor === 'string' ? valorCampo.valor : ''
    return { valor: texto }
  }
  if (campo.tipo === 'numero') {
    const numero = typeof valorCampo?.valor === 'number' ? String(valorCampo.valor) : ''
    return { valor: numero }
  }
  if (campo.tipo === 'selecao' || campo.tipo === 'escala-qualitativa') {
    const valor = typeof valorCampo?.valor === 'string' ? valorCampo.valor : ''
    return { valor }
  }
  if (campo.tipo === 'assistencia') {
    const v = valorCampo?.valor as ValorAssistencia | null
    return {
      valor: preenchido ? formatarAssistencia(v) : '',
      total: v?.total !== null && v?.total !== undefined ? String(v.total) : '',
      visitantes: v?.visitantes !== null && v?.visitantes !== undefined ? String(v.visitantes) : '',
    }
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
    const nomeJogador = v?.nomeJogador?.trim() ?? ''
    return {
      valor: preenchido ? `${nomeJogador} (n.º ${v?.numeroJogador ?? ''})` : '',
      nomeJogador,
      numeroJogador: v?.numeroJogador?.trim() ?? '',
      equipaJogador,
      jogadorClube: nomeJogador ? (equipaJogador ? `${nomeJogador} (${equipaJogador})` : nomeJogador) : '',
      entregueA: v?.entregueA?.trim() ?? '',
      minutoSms: v?.minutoSms?.trim() ?? '',
      cerimoniaConforme: v?.cerimoniaConforme === true ? 'Sim' : v?.cerimoniaConforme === false ? 'Não' : '',
    }
  }
  if (campo.tipo === 'obtido-com-jogador-treinador') {
    const v = valorCampo?.valor as ValorObtidoComJogadorTreinador | null
    const obtido = preenchido && v?.estado === 'obtido'
    return {
      valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor) : '',
      jogadores: obtido ? [v?.jogadorVisitada, v?.jogadorVisitante].filter((n): n is string => !!n?.trim()).join(', ') : '',
      treinadores: obtido ? [v?.treinadorVisitada, v?.treinadorVisitante].filter((n): n is string => !!n?.trim()).join(', ') : '',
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
    return { valor: preenchido ? resumoValorCampo(campo, valorCampo?.valor, valorCampo?.nome, valorCampo?.estado) : '' }
  }
  if (campo.tipo === 'lista-repetivel' && Array.isArray(valorCampo?.valor)) {
    return { valor: (valorCampo.valor as string[]).filter((item) => item.trim() !== '').join('; ') }
  }
  if (campo.tipo === 'lista-repetivel-com-momento' && Array.isArray(valorCampo?.valor)) {
    const entradas = (valorCampo.valor as EntradaAcaoComMomento[]).filter((item) => item.texto.trim() !== '')
    const porMomento = (momento: MomentoAcao) =>
      entradas
        .filter((e) => e.momento === momento)
        .map((e) => e.texto)
        .join('; ')
    return {
      valor: entradas.map((e) => (e.momento ? `${e.texto} (${ROTULOS_MOMENTO_ACAO[e.momento]})` : e.texto)).join('; '),
      antes: porMomento('antes'),
      intervalo: porMomento('intervalo'),
      decorrer: porMomento('decorrer'),
      apos: porMomento('apos'),
    }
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

/**
 * `true` quando um campo com noção de resposta positiva/negativa (`sim-nao`, ou um composto com
 * `estado` tipo `'sim'|'entregue'|'enviado'|'ocorreu'|'bem'|'obtido'` vs. `'nao'|'nao-entregue'|...`)
 * foi respondido no sentido positivo — usado por `apenasSeSim`/`apenasSeNao`.
 */
function campoRespostaPositiva(campo: Campo, valorCampo: ValorCampo | undefined): boolean {
  const valor = valorCampo?.valor
  if (campo.tipo === 'sim-nao') return valor === true
  if (valor && typeof valor === 'object' && 'estado' in valor) {
    const estado = (valor as { estado?: string }).estado
    return estado === 'sim' || estado === 'entregue' || estado === 'enviado' || estado === 'ocorreu' || estado === 'bem' || estado === 'obtido'
  }
  return false
}

/**
 * Uma linha "etiqueta: valor" a partir de uma `ReferenciaCampoBoj` (id simples ou `{campoId,
 * subCampo,etiqueta,apenasSeSim,apenasSeNao,competicoes}`) — partilhada entre
 * `SeccaoTextoLivre.camposReferenciados` e `SeccaoAgregada.camposReferenciados` (`''` quando o campo
 * não existe, não se aplica a esta competição, não passa no filtro sim/não, ou ainda não tem valor —
 * filtrada pelo chamador).
 */
function linhaCampoReferenciado(ref: ReferenciaCampoBoj, contexto: ContextoGeracaoBoj): string {
  const referencia = typeof ref === 'string' ? { campoId: ref } : ref
  if (referencia.competicoes && !aplicavelACompeticao(referencia, contexto.competicao.id)) return ''
  if (referencia.excluirCompeticoes?.includes(contexto.competicao.id)) return ''
  const campo = contexto.bibliotecaCampos.find((c) => c.id === referencia.campoId)
  if (!campo) return ''
  const equipa = referencia.equipa ?? (campo.ambito === 'por-equipa' ? 'visitada' : undefined)
  const valorCampo = valorCampoDoContexto(referencia.campoId, contexto, equipa)
  const positiva = campoRespostaPositiva(campo, valorCampo)
  if (referencia.apenasSeSim && !positiva) return ''
  if (referencia.apenasSeNao && positiva) return ''
  const extraidos = subValoresCampo(campo, valorCampo, contexto)
  const valor = referencia.subCampo ? extraidos[referencia.subCampo] : extraidos.valor
  if (!valor) return ''
  const etiqueta = referencia.etiqueta ?? campo.etiqueta
  // Quando o mesmo campo já aparece por inteiro no template numerado de "Outros comentários" desta
  // competição (ex.: "Diretor de Comunicação" repetido em Presenças), este bloco aponta para lá em
  // vez de duplicar o valor — pedido do utilizador: "dá-se primazia aos campos da competição... para
  // não repetir, aponta sempre dos outros blocos para este".
  if (referencia.verEm && aplicavelACompeticao({ competicoes: referencia.verEm.competicoes }, contexto.competicao.id)) {
    return `${etiqueta}: Ver ${referencia.verEm.bloco}`
  }
  return `${etiqueta}: ${valor}`
}

/** Verificações do papel `superficie-jogo` (ver `ItemVerificacao.papel`) — id varia por desporto, nunca fixo (regra 4 do `CLAUDE.md`). */
function verificacoesSuperficieJogo(contexto: ContextoGeracaoBoj): Verificacao[] {
  const itemSuperficie = contexto.desporto.catalogoVerificacoes.find((i) => i.papel === 'superficie-jogo')
  if (!itemSuperficie) return []
  return contexto.verificacoes.filter((v) => v.item === itemSuperficie.id)
}

/**
 * Ids de `Verificacao` já reclamados por alguma secção específica (superfície de jogo,
 * `verificacoesPorItens` de uma secção agregada, ou `verificacoesReferenciadas` de uma secção de
 * texto livre) em QUALQUER secção do config — calculado uma vez para o config inteiro, não por
 * secção, para "verificacoesRestantes" (Condições do Estádio/Pavilhão) nunca duplicar uma
 * verificação já mostrada noutra secção mais específica (ex.: marcas concorrentes, publicidade das
 * competições, ambas em Organização Comercial; existência de peanha, em Preparação do jogo).
 */
function idsVerificacaoReclamados(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): Set<string> {
  const ids = new Set<string>()
  for (const seccao of seccoesFolha(config)) {
    if (seccao.tipo === 'agregada') {
      for (const origem of seccao.alimentadoPor) {
        if (origem.tipo === 'verificacaoPorPapel') {
          verificacoesSuperficieJogo(contexto).forEach((v) => ids.add(v.id))
        }
        if (origem.tipo === 'verificacoesPorItens') {
          contexto.verificacoes.filter((v) => origem.itens.includes(v.item)).forEach((v) => ids.add(v.id))
        }
      }
    }
    if (seccao.tipo === 'texto-livre' && seccao.verificacoesReferenciadas) {
      contexto.verificacoes.filter((v) => seccao.verificacoesReferenciadas!.includes(v.item)).forEach((v) => ids.add(v.id))
    }
  }
  const verificacoesFixas = config.outrosComentarios.camposFixos?.verificacoesReferenciadas
  if (verificacoesFixas) {
    contexto.verificacoes.filter((v) => verificacoesFixas.includes(v.item)).forEach((v) => ids.add(v.id))
  }
  return ids
}

/** Um `PontoValidar` ainda relevante para o BOJ — resolvido não aparece em lado nenhum. */
function pontoValidarAtivo(p: PontoValidar): boolean {
  return p.desfecho !== undefined && p.desfecho !== 'resolvido'
}

function linhaPontoValidar(p: PontoValidar): string {
  return `${p.descricao} (${ROTULOS_DESFECHO_PONTO_VALIDAR[p.desfecho!]})`
}

function gerarSeccaoAgregada(seccao: SeccaoAgregada, contexto: ContextoGeracaoBoj, idsReclamados: Set<string>): SeccaoTextoRelatorio {
  const linhas: string[] = []
  let piorEscala: EscalaQualitativa | undefined

  function considerarEscala(candidata: EscalaQualitativa) {
    const ordem: EscalaQualitativa[] = ['excelente', 'bom', 'satisfatorio', 'insatisfatorio']
    if (!piorEscala || ordem.indexOf(candidata) > ordem.indexOf(piorEscala)) piorEscala = candidata
  }

  for (const origem of seccao.alimentadoPor) {
    linhas.push(...linhasOrigemAgregada(origem, seccao, contexto, idsReclamados, considerarEscala))
  }

  for (const r of contexto.registosBoj.filter((r) => r.seccaoId === seccao.id)) {
    if (r.anomalia) considerarEscala('insatisfatorio')
    linhas.push(r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao)
  }

  for (const p of contexto.pontosValidar.filter((p) => p.seccaoId === seccao.id && pontoValidarAtivo(p))) {
    considerarEscala('satisfatorio')
    linhas.push(linhaPontoValidar(p))
  }

  return { id: seccao.id, titulo: seccao.titulo, escala: piorEscala ?? 'excelente', texto: linhas.join('\n') }
}

function linhasOrigemAgregada(
  origem: OrigemAgregadaBoj,
  seccao: SeccaoAgregada,
  contexto: ContextoGeracaoBoj,
  idsReclamados: Set<string>,
  considerarEscala: (e: EscalaQualitativa) => void,
): string[] {
  if (origem.tipo === 'verificacaoPorPapel') {
    return verificacoesSuperficieJogo(contexto).flatMap((v) =>
      linhaVerificacao(v, contexto, considerarEscala, origem.sempreMostrar, origem.rotuloOk, origem.verEm),
    )
  }
  if (origem.tipo === 'verificacoesPorItens') {
    return contexto.verificacoes
      .filter((v) => origem.itens.includes(v.item))
      .flatMap((v) => linhaVerificacao(v, contexto, considerarEscala, origem.sempreMostrar, origem.rotuloOk))
  }
  if (origem.tipo === 'verificacoesRestantes') {
    return contexto.verificacoes.filter((v) => !idsReclamados.has(v.id)).flatMap((v) => linhaVerificacao(v, contexto, considerarEscala))
  }
  if (origem.tipo === 'camposReferenciados') {
    return (seccao.camposReferenciados ?? []).map((ref) => linhaCampoReferenciado(ref, contexto)).filter(Boolean)
  }
  if (origem.tipo === 'pontosValidar') {
    // Só os que ainda não têm bloco escolhido pelo delegado (`PontoValidar.seccaoId`) — mesma regra
    // de `registosBoj` logo abaixo: um ponto já atribuído a um bloco entra só por esse caminho (ver
    // fim de `gerarSeccaoAgregada`), nunca também aqui, ou apareceria duplicado (esta origem está em
    // mais do que uma secção — Condições do Relvado/Piso e do Estádio/Pavilhão).
    return contexto.pontosValidar
      .filter((p) => pontoValidarAtivo(p) && !p.seccaoId)
      .map((p) => {
        considerarEscala('satisfatorio')
        return linhaPontoValidar(p)
      })
  }
  // registosBoj — só os que ainda não têm bloco escolhido pelo delegado (`RegistoBoj.seccaoId`); um
  // registo já atribuído a um bloco entra só por esse caminho (ver fim de `gerarSeccaoAgregada`),
  // nunca também aqui, ou apareceria duplicado se calhar de ser anomalia.
  return contexto.registosBoj
    .filter((r) => r.anomalia && !r.seccaoId)
    .map((r) => {
      considerarEscala('insatisfatorio')
      return r.descricao
    })
}

/**
 * Linha de uma verificação — por omissão só aparece quando há anomalia (comportamento de sempre,
 * `sempreMostrar` omitido/`false`); com `sempreMostrar: true` (ex.: superfície de jogo em "Condições
 * do Relvado/Piso", pedido do utilizador: "o que deve aparecer sempre, esteja ok ou tenha anomalia")
 * também entra uma linha quando está "OK", com `rotuloOk` (por omissão
 * `ROTULOS_ESCALA_QUALITATIVA.excelente`, "Excelente" — para verificações de qualidade; ex.: "Marcas
 * concorrentes" é presença/ausência, não qualidade, usa `rotuloOk: 'Não'`; "Publicidade das
 * competições" usa `rotuloOk: 'Sim'`). Quando "OK" tem mesmo assim uma `nota` (hoje o checklist só
 * deixa escrever nota em anomalia, mas o motor já fica pronto caso isso mude) essa nota substitui
 * `rotuloOk` — pedido do utilizador: "se forem sim deve aparecer o detalhe/descrição se existir".
 * `'na'` nunca aparece, com ou sem `sempreMostrar` — é literalmente "não aplicável a este jogo", a
 * mesma regra de "só entra o que foi respondido". `verEm`, dentro das competições listadas, troca a
 * linha (OK ou anomalia) por um apontador "etiqueta: Ver {bloco}" em vez de duplicar — mesmo
 * mecanismo de `ReferenciaCampoBoj.verEm`. A escala continua a ser considerada mesmo quando aponta
 * (`considerarEscala` corre sempre primeiro) — o apontador só troca o TEXTO, nunca esconde a escala
 * da secção "dona".
 */
function linhaVerificacao(
  v: Verificacao,
  contexto: ContextoGeracaoBoj,
  considerarEscala: (e: EscalaQualitativa) => void,
  sempreMostrar?: boolean,
  rotuloOk?: string,
  verEm?: { competicoes: string[]; bloco: string },
): string[] {
  if (v.estado === 'na') return []
  const item = contexto.desporto.catalogoVerificacoes.find((i) => i.id === v.item)
  const etiqueta = item?.etiqueta ?? v.item
  const apontador = verEm && aplicavelACompeticao({ competicoes: verEm.competicoes }, contexto.competicao.id) ? `Ver ${verEm.bloco}` : undefined
  if (v.estado === 'anomalia') {
    considerarEscala(ROTULO_PARA_ESCALA.anomalia!)
    return [`${etiqueta}: ${apontador ?? v.nota ?? 'anomalia registada'}`]
  }
  considerarEscala(ROTULO_PARA_ESCALA.ok!)
  if (!sempreMostrar) return []
  return [`${etiqueta}: ${apontador ?? (v.nota?.trim() ? v.nota : (rotuloOk ?? ROTULOS_ESCALA_QUALITATIVA.excelente))}`]
}

/**
 * `camposReferenciados` de "Preparação do jogo"/"Organização da imprensa" (as duas únicas secções
 * `ambito: 'por-equipa'` do BOJ, sempre só da equipa visitada — ver `notas.equipaVisitada` do
 * seed) inclui campos como `diretor-imprensa`, cujo `ValorCampo` fica gravado com `equipa` definida.
 * Sem procurar pela equipa certa, a busca nunca encontrava o valor (`equipa === undefined` nunca
 * bate com uma linha gravada `equipa: 'visitada'`) — secção ficava sempre vazia mesmo com dados.
 */
/**
 * Linha "etiqueta: Sim/Não" a partir do estado de uma `CondicaoJogo` — `''` enquanto a condição não
 * estiver respondida, nunca adivinhado. Partilhada entre `gerarSeccaoTextoLivre`, `linhasItemNumerado`
 * e `linhasAutomaticasDaSeccao` (candidatos de "campos removidos do texto"). `verEm`, dentro das
 * competições listadas (omitido = todas), troca a linha por um apontador em vez de duplicar — mesmo
 * mecanismo de `linhaCampoReferenciado`, ver `ReferenciaCondicaoBoj` em `domain/boletim.ts`. `comNomes`
 * troca "Sim"/"Não" pelos nomes capturados na condição (`CondicaoJogo.nomes`) — `''` se "sim" mas sem
 * nenhum nome ainda.
 */
function linhaCondicaoReferenciada(ref: ReferenciaCondicaoBoj, contexto: ContextoGeracaoBoj): string {
  const estado = avaliarCondicao({ id: ref.condicaoId, quando: 'sim' }, [...contexto.condicoesJogo])
  if (estado !== 'sim' && estado !== 'nao') return ''
  if (ref.verEm && aplicavelACompeticao({ competicoes: ref.verEm.competicoes }, contexto.competicao.id)) {
    return `${ref.etiqueta}: Ver ${ref.verEm.bloco}`
  }
  if (ref.comNomes) {
    if (estado !== 'sim') return ''
    const nomes = contexto.condicoesJogo
      .filter((c) => c.condicaoId === ref.condicaoId && c.estado === 'sim' && c.confirmado !== false)
      .flatMap((c) => c.nomes ?? [])
    return nomes.length > 0 ? `${ref.etiqueta}: ${nomes.join(', ')}` : ''
  }
  return `${ref.etiqueta}: ${estado === 'sim' ? 'Sim' : 'Não'}`
}

function gerarSeccaoTextoLivre(seccao: SeccaoTextoLivre, contexto: ContextoGeracaoBoj): SeccaoTextoRelatorio {
  const linhasCondicoes = (seccao.condicoesReferenciadas ?? []).map((ref) => linhaCondicaoReferenciada(ref, contexto)).filter(Boolean)

  const linhasCampos = (seccao.camposReferenciados ?? []).map((ref) => linhaCampoReferenciado(ref, contexto)).filter(Boolean)

  // `considerarEscala` descartada de propósito: secções `texto-livre` não derivam escala
  // automaticamente (`comEscala` é sempre uma escolha manual do delegado, ver `PassoSeccao`) — só
  // reaproveita-se `linhaVerificacao` pelo texto "só se anomalia", nunca pelo efeito na escala.
  const linhasVerificacoes = (seccao.verificacoesReferenciadas ?? [])
    .flatMap((itemId) => contexto.verificacoes.filter((v) => v.item === itemId))
    .flatMap((v) => linhaVerificacao(v, contexto, () => {}))

  const linhasRegistos = contexto.registosBoj
    .filter((r) => r.seccaoId === seccao.id)
    .map((r) => (r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao))

  const linhasPontosValidar = contexto.pontosValidar.filter((p) => p.seccaoId === seccao.id && pontoValidarAtivo(p)).map(linhaPontoValidar)

  const linhas = [...linhasCondicoes, ...linhasCampos, ...linhasVerificacoes, ...linhasRegistos, ...linhasPontosValidar]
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
// Outros comentários
// ---------------------------------------------------------------------------

/** Uma linha "{{equipa}}: {{parcelas}} = {{total}}" por equipa com parcelas registadas — usada pelo template numerado da Liga 3 Placard (`linhasItemNumerado`), a única competição com "Ranking Puro Futebol" em "Outros comentários". */
function linhasRankingPuroFutebol(contexto: ContextoGeracaoBoj): string[] {
  const campo = contexto.bibliotecaCampos.find((c) => c.id === 'ranking-puro-futebol')
  if (!campo) return []

  return (['visitada', 'visitante'] as const)
    .map((equipa) => {
      const valorCampo = valorCampoDoContexto('ranking-puro-futebol', contexto, equipa)
      const parcelas = Array.isArray(valorCampo?.valor) ? (valorCampo.valor as string[]).filter((p) => p.trim() !== '') : []
      if (parcelas.length === 0) return null
      const total = parcelas.reduce((soma, parcela) => soma + (Number(parcela) || 0), 0)
      const nomeEquipa = equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante
      return `${nomeEquipa}: ${parcelas.join(' + ')} = ${total}`
    })
    .filter((l): l is string => l !== null)
}

/**
 * Os "temas do Debriefing final" já definidos para este jogo, para os "campos fixos" de "Outros
 * comentários" — pedido do utilizador: "tens no pós-jogo um bloco debriefing final que quando abres
 * aparece os temas a falar no debrief e que até permite ao utilizador remover temas da lista". De
 * `itensAutomaticosDebriefing` (`domain/debriefing.ts`) só entram as origens `'campo'`/
 * `'confirmacaoPos'` (campos com estado negativo, confirmações pós-jogo marcadas "problema"/"não
 * ocorreu") — informação que não está sistematicamente refletida em mais lado nenhum do BOJ. As
 * origens `'registoBoj'`/`'verificacao'`/`'pontoValidar'` ficam de fora aqui: já entram no BOJ pelos
 * seus próprios mecanismos (Registos do BOJ pelo bloco escolhido, verificações com anomalia por
 * `verificacoesRestantes`/`verificacoesPorItens`/`verificacaoPorPapel`, pontos a validar pela sua
 * secção `pontosValidar`) — repeti-los aqui duplicava-os. Os `TemaDebriefing` manuais entram sempre
 * (nunca estão em mais lado nenhum). Sem os itens `oculto` (removidos da lista pelo delegado),
 * ordenados como na tela do Debriefing (`ordenarPorEstadoDebriefing`).
 */
function linhasTemasDebriefing(contexto: ContextoGeracaoBoj): string[] {
  const estados = contexto.estadosItemDebriefing ?? []
  const ocultos = new Set(estados.filter((e) => e.oculto).map((e) => e.itemId))
  const automaticos = itensAutomaticosDebriefing({
    bibliotecaCampos: contexto.bibliotecaCampos,
    valoresCampos: contexto.valoresCampos,
    verificacoes: contexto.verificacoes,
    catalogoVerificacoes: contexto.desporto.catalogoVerificacoes,
    pontosValidar: contexto.pontosValidar,
    registosBoj: contexto.registosBoj,
  }).filter((i) => i.origem === 'campo' || i.origem === 'confirmacaoPos')
  const manuais = (contexto.temasDebriefing ?? []).map((t) => ({ id: `tema:${t.id}`, texto: t.texto }))
  const itens = [...automaticos, ...manuais].filter((i) => !ocultos.has(i.id))
  return ordenarPorEstadoDebriefing(itens, (i) => i.id, estados).map((i) => i.texto)
}

/**
 * Linhas dos "campos fixos" de "Outros comentários" (`ConfiguracaoBoj.outrosComentarios.camposFixos`)
 * — condições, campos, e sempre os temas do Debriefing final no fim. Partilhada entre a raiz do
 * bloco (competições sem `templateNumerado`) e o item `id: 'outros-comentarios'` de um template
 * numerado (nunca "Danos" nem outro cabeçalho).
 */
function linhasCamposFixosOutrosComentarios(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): string[] {
  const fixos = config.outrosComentarios.camposFixos
  const linhasCondicoes = (fixos?.condicoesReferenciadas ?? []).map((ref) => linhaCondicaoReferenciada(ref, contexto)).filter(Boolean)
  const linhasCampos = (fixos?.campos ?? []).map((ref) => linhaCampoReferenciado(ref, contexto)).filter(Boolean)
  // Anomalia apenas (nunca `sempreMostrar`) — pedido do utilizador para este lote de campos fixos:
  // "só devem aparecer no caso de anomalia ou algo ter corrido mal".
  const linhasVerificacoes = (fixos?.verificacoesReferenciadas ?? [])
    .flatMap((itemId) => contexto.verificacoes.filter((v) => v.item === itemId))
    .flatMap((v) => linhaVerificacao(v, contexto, () => {}))
  return [...linhasCondicoes, ...linhasCampos, ...linhasVerificacoes, ...linhasTemasDebriefing(contexto)]
}

/**
 * Cabeçalhos fixos de um template oficial "BOJ PADRÃO – INFORMAÇÃO A INCLUIR" — a posição de cada
 * `ItemNumeradoBoj` no array é o SEU número (1, 2, 3, ...), sempre o mesmo mesmo que um cabeçalho
 * anterior fique sem conteúdo e seja omitido (ex.: sem MVP neste jogo, "3. Ranking Puro Futebol"
 * continua "3.", nunca recua para "2.") — pedido do utilizador: "este bloco não tem mais bullet
 * points", a estrutura 1–8 é fixa e reconhecível em qualquer BOJ da competição. Sub-linhas (`X.Y`)
 * reiniciam em 1 a cada cabeçalho, na ordem: condições, campos, depois — só no item `id:
 * 'outros-comentarios'` — os campos fixos, e por fim (só em cabeçalhos `aceitaExtras`) os `RegistoBoj`
 * que o delegado tenha atribuído a este `id`.
 */
function gerarOutrosComentariosNumerado(template: TemplateOutrosComentariosBoj, contexto: ContextoGeracaoBoj, config: ConfiguracaoBoj): string {
  const blocosPorItem = template.itens.map((item) => ({ titulo: item.titulo, linhas: linhasItemNumerado(item, contexto, config) }))

  const partes: string[] = []
  blocosPorItem.forEach((bloco, indice) => {
    if (bloco.linhas.length === 0) return
    partes.push(`${indice + 1}. ${bloco.titulo}`)
    bloco.linhas.forEach((linha, subIndice) => partes.push(`${indice + 1}.${subIndice + 1}. ${linha}`))
  })
  return partes.join('\n')
}

function linhasItemNumerado(item: ItemNumeradoBoj, contexto: ContextoGeracaoBoj, config: ConfiguracaoBoj): string[] {
  // "Ranking Puro Futebol" soma parcelas por equipa (`lista-numerica-com-soma`) — cálculo próprio,
  // não uma simples extração de sub-valor, por isso não passa por `campos`/`ReferenciaCampoBoj`.
  if (item.id === 'ranking-puro-futebol') return linhasRankingPuroFutebol(contexto)

  const linhasCondicoes = (item.condicoesReferenciadas ?? []).map((ref) => linhaCondicaoReferenciada(ref, contexto)).filter(Boolean)
  const linhasVerificacao = item.verificacaoPorPapel
    ? verificacoesSuperficieJogo(contexto).flatMap((v) =>
        linhaVerificacao(v, contexto, () => {}, true, item.verificacaoPorPapel!.rotuloOk, item.verificacaoPorPapel!.verEm),
      )
    : []
  const linhasCampos = (item.campos ?? []).map((ref) => linhaCampoReferenciado(ref, contexto)).filter(Boolean)
  const linhasFixos = item.id === 'outros-comentarios' ? linhasCamposFixosOutrosComentarios(config, contexto) : []
  const linhasExtras = item.aceitaExtras
    ? [
        ...contexto.registosBoj.filter((r) => r.seccaoId === item.id).map((r) => (r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao)),
        ...contexto.pontosValidar.filter((p) => p.seccaoId === item.id && pontoValidarAtivo(p)).map(linhaPontoValidar),
      ]
    : []
  return [...linhasCondicoes, ...linhasVerificacao, ...linhasCampos, ...linhasFixos, ...linhasExtras]
}

/** O `TemplateOutrosComentariosBoj` desta competição, se houver um — `undefined` recorre ao mecanismo simples (`camposFixos` + `RegistoBoj`), abaixo. */
function templateNumeradoAplicavel(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): TemplateOutrosComentariosBoj | undefined {
  return config.outrosComentarios.templateNumerado?.find((t) => aplicavelACompeticao(t, contexto.competicao.id))
}

/**
 * Texto completo de "Outros comentários". Quando a competição tem um `templateNumerado` (ex.: Liga
 * 3 Placard), este é o ÚNICO conteúdo — `camposFixos` só entra como sub-linha do item "Outros
 * comentários" desse template. Caso contrário — a generalidade das competições, sem campos próprios
 * de "Outros comentários" — o bloco fica com `camposFixos` (pedido do utilizador: "campos que não são
 * da competição... devem estar sempre... na raiz do bloco quando não há template") seguido do que o
 * delegado escreveu à mão nos Registos do BOJ (`seccaoId: 'outros-comentarios'` ou `'danos'`, este
 * último para nunca perder silenciosamente um registo atribuído a um bloco "Danos" que só existe
 * nalgum template numerado).
 */
export function gerarOutrosComentarios(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): string {
  const template = templateNumeradoAplicavel(config, contexto)
  if (template) return gerarOutrosComentariosNumerado(template, contexto, config)

  const linhasFixos = linhasCamposFixosOutrosComentarios(config, contexto)
  const linhasRegistos = contexto.registosBoj
    .filter((r) => r.seccaoId === 'outros-comentarios' || r.seccaoId === 'danos')
    .map((r) => (r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao))
  const linhasPontosValidar = contexto.pontosValidar
    .filter((p) => (p.seccaoId === 'outros-comentarios' || p.seccaoId === 'danos') && pontoValidarAtivo(p))
    .map(linhaPontoValidar)
  return [...linhasFixos, ...linhasRegistos, ...linhasPontosValidar].join('\n')
}

/** Rótulo de exibição da escala de uma secção — atalho para `ROTULOS_ESCALA_QUALITATIVA`. */
export function rotuloEscala(escala: EscalaQualitativa | undefined): string {
  return escala ? ROTULOS_ESCALA_QUALITATIVA[escala] : ''
}

/** Gera todas as secções do BOJ, mais "Outros comentários" como última secção (sempre presente, mesmo que vazia — o delegado pode sempre escrever ali). */
export function gerarBoj(config: ConfiguracaoBoj, contexto: ContextoGeracaoBoj): SeccaoTextoRelatorio[] {
  return [
    ...gerarSeccoesBoj(config, contexto),
    {
      id: 'outros-comentarios',
      titulo: 'Outros comentários',
      texto: gerarOutrosComentarios(config, contexto),
      ...(templateNumeradoAplicavel(config, contexto) ? { numeracaoPropria: true } : {}),
    },
  ]
}

/**
 * Concatena as secções num único texto — "copiar tudo" (ver `Relatorio.textoEditado`). Todos os
 * blocos entram numerados (`numerarBloco`, `domain/boletim.ts`), incluindo "Outros comentários" —
 * mesmo tratamento em todo o lado, pedido do utilizador — EXCETO uma secção `numeracaoPropria`
 * (o template numerado de "Outros comentários" de uma competição como a Liga 3 Placard, ver
 * `gerarOutrosComentariosNumerado`): essa já vem com a sua própria numeração hierárquica embutida
 * linha a linha, `numerarBloco` por cima duplicava o número em cada linha.
 */
export function textoCompletoBoj(cabecalho: ValorCabecalhoRelatorio[], seccoes: SeccaoTextoRelatorio[]): string {
  const linhasCabecalho = cabecalho.map((c) => `${c.etiqueta}: ${c.valor || '—'}`).join('\n')
  const blocosSeccoes = seccoes.map((s) => {
    const titulo = s.escala ? `${s.titulo} — ${rotuloEscala(s.escala as EscalaQualitativa)}` : s.titulo
    const texto = s.numeracaoPropria ? s.texto : numerarBloco(s.texto)
    return `${titulo}\n${texto}`.trim()
  })
  return [linhasCabecalho, ...blocosSeccoes].join('\n\n')
}

// ---------------------------------------------------------------------------
// Candidatos a inserir — painel do wizard (nenhuma secção do BOJ tem Campo/pendente próprio;
// isto é o que alimenta a lista de onde puxar dados já recolhidos noutro sítio da app)
// ---------------------------------------------------------------------------

export type OrigemCandidatoInsercao = 'registoBoj' | 'campoAutomatico' | 'pontoValidar'

/**
 * Uma sugestão pronta a inserir em qualquer secção do BOJ — `fotos` (ids de `db.fotos`) só vem
 * preenchido para `RegistoBoj` com fotografias anexadas, ou para uma verificação com anomalia
 * fotografada; `anexos` (ids de `db.anexos`, tabela diferente) só para `PontoValidar` com anexos.
 */
export interface CandidatoInsercao {
  id: string
  origem: OrigemCandidatoInsercao
  texto: string
  fotos: readonly string[]
  anexos?: readonly string[]
}

/**
 * Cada linha que `gerarSeccaoAgregada`/`gerarSeccaoTextoLivre` gerariam automaticamente para esta
 * secção (condição, campo ou verificação referenciados), calculada aqui isoladamente por item — para
 * `candidatosInsercaoBoj` poder verificar, uma a uma, se ainda estão mesmo presentes no texto atual
 * da secção (podem ter sido apagadas à mão). `id` é estável por origem do dado (não pela secção),
 * para o mesmo campo/verificação nunca aparecer duplicado se estiver escondido em mais do que um
 * sítio (não deve acontecer, mas mantém a garantia).
 */
function linhasAutomaticasDaSeccao(
  seccao: SeccaoAgregada | SeccaoTextoLivre,
  contexto: ContextoGeracaoBoj,
): { id: string; texto: string; fotos?: readonly string[] }[] {
  const linhas: { id: string; texto: string; fotos?: readonly string[] }[] = []
  const semEscala = () => {}

  function darLinhaVerificacao(v: Verificacao, sempreMostrar?: boolean, rotuloOk?: string) {
    const [texto] = linhaVerificacao(v, contexto, semEscala, sempreMostrar, rotuloOk)
    if (texto) linhas.push({ id: `verificacao:${v.id}`, texto, fotos: v.fotos })
  }

  function darLinhaCampo(ref: ReferenciaCampoBoj) {
    const texto = linhaCampoReferenciado(ref, contexto)
    const campoId = typeof ref === 'string' ? ref : ref.campoId
    const subCampo = typeof ref === 'string' ? '' : (ref.subCampo ?? '')
    if (texto) linhas.push({ id: `campo:${campoId}${subCampo ? `:${subCampo}` : ''}`, texto })
  }

  if (seccao.tipo === 'texto-livre') {
    for (const ref of seccao.condicoesReferenciadas ?? []) {
      const texto = linhaCondicaoReferenciada(ref, contexto)
      if (texto) linhas.push({ id: `condicao:${ref.condicaoId}`, texto })
    }
    ;(seccao.camposReferenciados ?? []).forEach(darLinhaCampo)
    for (const itemId of seccao.verificacoesReferenciadas ?? []) {
      contexto.verificacoes.filter((v) => v.item === itemId).forEach((v) => darLinhaVerificacao(v))
    }
  } else {
    for (const origem of seccao.alimentadoPor) {
      if (origem.tipo === 'camposReferenciados') (seccao.camposReferenciados ?? []).forEach(darLinhaCampo)
      if (origem.tipo === 'verificacaoPorPapel') {
        verificacoesSuperficieJogo(contexto).forEach((v) => darLinhaVerificacao(v, origem.sempreMostrar, origem.rotuloOk))
      }
      if (origem.tipo === 'verificacoesPorItens') {
        contexto.verificacoes.filter((v) => origem.itens.includes(v.item)).forEach((v) => darLinhaVerificacao(v, origem.sempreMostrar, origem.rotuloOk))
      }
    }
  }

  return linhas
}

/**
 * Todos os "Registos do BOJ"/pontos a validar ainda sem bloco escolhido, mais qualquer campo/
 * verificação/condição automático que já devia estar num bloco mas foi apagado à mão do texto — as
 * TRÊS origens de candidato do painel "Dados por inserir" (pedido do utilizador: "só devem aparecer
 * os Registos do BOJ com possibilidade de serem inseridos" + "se remover do texto um campo
 * específico, deve ir para os dados a inserir porque posso colocá-lo noutro bloco"; pontos a validar
 * juntaram-se depois, pedido do utilizador: "sem bloco definido aparece na tabela dos pendentes para
 * poder ser arrastado para um bloco" — antes entravam automaticamente em todas as secções com
 * `{"tipo": "pontosValidar"}` no `alimentadoPor`, o que duplicava sempre que mais do que uma secção
 * tinha essa origem ativa, ex.: Condições do Relvado/Piso e do Estádio/Pavilhão em simultâneo).
 * Verificações, campos obrigatórios da competição e feedback SEM nenhum bloco atribuído continuam
 * sem entrar aqui — cada um desses ou está automaticamente ligado a um bloco específico, ou
 * simplesmente não vai para o BOJ.
 *
 * Um ponto a validar já colocado automaticamente por alguma secção com `{"tipo": "pontosValidar"}`
 * no `alimentadoPor` (mecanismo ainda suportado, configurável em Configuração > BOJ, só deixou de
 * estar ativo por omissão nas duas secções fixas de Condições) não entra também aqui — mesma
 * verificação "ainda está no texto?" usada para `campoAutomatico`, para nunca duplicar a oferta.
 *
 * A verificação "ainda está no texto?" compara contra o texto ATUAL de todas as secções em conjunto
 * (`seccoesAtuais`, respeitando edições manuais) — nunca só a secção "dona" do campo, para também
 * reconhecer o caso de o delegado já o ter arrastado para outro bloco (aí a linha está lá, só que
 *"noutro sítio", e não deve voltar a aparecer como candidato). Calculado sempre na hora, nunca
 * guardado — mesmo princípio de "derivado, nunca acumulado" da numeração de blocos (regra 3 do
 * `CLAUDE.md`, por analogia).
 */
export function candidatosInsercaoBoj(
  contexto: ContextoGeracaoBoj,
  config: ConfiguracaoBoj,
  seccoesAtuais: readonly SeccaoTextoRelatorio[],
): CandidatoInsercao[] {
  // Um registo com bloco já escolhido (`seccaoId`) entra sozinho nesse bloco ao gerar o BOJ (ver
  // `gerarSeccaoAgregada`/`gerarSeccaoTextoLivre`/`gerarOutrosComentarios`) — não faz sentido
  // oferecê-lo também aqui para inserir à mão, ou o texto acabava duplicado.
  const registos: CandidatoInsercao[] = contexto.registosBoj
    .filter((r) => !r.seccaoId)
    .map((r) => ({
      id: r.id,
      origem: 'registoBoj',
      texto: r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao,
      fotos: r.fotos,
    }))

  const textoCompleto = seccoesAtuais.map((s) => s.texto).join('\n')

  const pontos: CandidatoInsercao[] = contexto.pontosValidar
    .filter((p) => pontoValidarAtivo(p) && !p.seccaoId && !textoCompleto.includes(linhaPontoValidar(p)))
    .map((p) => ({
      id: p.id,
      origem: 'pontoValidar',
      texto: linhaPontoValidar(p),
      fotos: [],
      anexos: (contexto.anexos ?? []).filter((a) => a.pontoValidarId === p.id).map((a) => a.id),
    }))

  const automaticos: CandidatoInsercao[] = []
  const idsJaAdicionados = new Set<string>()
  for (const seccao of seccoesFolha(config)) {
    for (const linha of linhasAutomaticasDaSeccao(seccao, contexto)) {
      if (idsJaAdicionados.has(linha.id) || textoCompleto.includes(linha.texto)) continue
      idsJaAdicionados.add(linha.id)
      automaticos.push({ id: linha.id, origem: 'campoAutomatico', texto: linha.texto, fotos: linha.fotos ?? [] })
    }
  }

  return [...registos, ...pontos, ...automaticos]
}

/**
 * Fotos de Registos do BOJ já com `seccaoId` escolhido na criação (`RegistosBoj.tsx`) — esses nunca
 * passam por `candidatosInsercaoBoj`/`marcarCandidatoInserido` (vão direto para o bloco escolhido,
 * nunca aparecem em "Dados por inserir"), por isso as suas fotos ficavam de fora dos anexos do email
 * — bug real corrigido, pedido do utilizador: "as imagens adicionadas nas anotações do BOJ não estão
 * a ir para o relatório... nem aparecem no email". Só conta as que o texto ainda contém
 * (`textoCompleto.includes`, mesmo princípio de `linhasAutomaticasDaSeccao`/"campos automáticos
 * removidos do texto") — se o delegado apagou a linha à mão, a foto também deixa de ir.
 */
export function fotosRegistosAutoColocados(seccoes: readonly SeccaoTextoRelatorio[], registosBoj: readonly RegistoBoj[]): string[] {
  const textoCompleto = seccoes.map((s) => s.texto).join('\n')
  return registosBoj
    .filter((r) => r.seccaoId && r.fotos.length > 0 && textoCompleto.includes(r.anomalia ? `Anomalia: ${r.descricao}` : r.descricao))
    .flatMap((r) => r.fotos)
}

/**
 * Anexos (fotos/PDF) de `PontoValidar` ainda ativos cuja linha está mesmo no texto gerado — mesmo
 * princípio de `fotosRegistosAutoColocados`, mas para `Anexo.pontoValidarId` (tabela `db.anexos`,
 * separada de `db.fotos`), e sem exigir `seccaoId`: ao contrário de `RegistoBoj`, um `PontoValidar`
 * sem bloco escolhido já entra automaticamente (Condições do Relvado/Piso e do Estádio/Pavilhão),
 * por isso os seus anexos também devem ir para o email nesse caso — bug real corrigido, pedido do
 * utilizador: "as imagens aí adicionadas não estão a ser adicionadas ao BOJ e no email como
 * attachment". Se o delegado apagou a linha à mão do texto, os anexos também deixam de ir.
 */
export function anexosPontosValidarAutoColocados(
  seccoes: readonly SeccaoTextoRelatorio[],
  pontosValidar: readonly PontoValidar[],
  anexos: readonly Anexo[],
): string[] {
  const textoCompleto = seccoes.map((s) => s.texto).join('\n')
  const idsPontosNoTexto = new Set(pontosValidar.filter((p) => pontoValidarAtivo(p) && textoCompleto.includes(linhaPontoValidar(p))).map((p) => p.id))
  return anexos.filter((a) => a.pontoValidarId && idsPontosNoTexto.has(a.pontoValidarId)).map((a) => a.id)
}
