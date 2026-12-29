import type { Jogo, Ocorrencia, ValorCabecalhoRelatorio, SeccaoTextoRelatorio, Evento } from './jogo'
import type { Competicao } from './competicao'
import type { Campo, ValorCampo, ValorPoliciamento, ValorSimNaoComNumero } from './campo'
import type { Desporto } from './desporto'
import type { FraseModelo } from './fraseModelo'
import { formatarData, formatarHora, formatarMomentoOcorrencia } from './formatacao'
import { preencherModelo } from './preencherModelo'
import { seccoesFolhaRo, ROTULOS_ESCALA_SIM_NAO, type ConfiguracaoRo, type EstadoSimNaoRo } from './relatorioOcorrencias'
import { ROTULOS_ESCALA_QUALITATIVA, numerarBloco, type EscalaQualitativa } from './boletim'

export interface ContextoGeracaoRo {
  jogo: Pick<Jogo, 'numero' | 'dataHora' | 'estadio'>
  competicao: Pick<Competicao, 'id' | 'nome'>
  desporto: Pick<Desporto, 'registaEventos' | 'estruturaTempo'>
  bibliotecaCampos: readonly Campo[]
  valoresCampos: readonly ValorCampo[]
  ocorrencias: readonly Ocorrencia[]
  eventos: readonly Evento[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

// ---------------------------------------------------------------------------
// Cabeçalho
// ---------------------------------------------------------------------------

/**
 * Cabeçalho do RO — os mesmos 8 campos fixos do BOJ (Jogo, Competição, N.º, Estádio, Data, Hora,
 * Delegados, Resultado) mais 3 campos de "Segurança" do topo do formulário oficial (PSP/GNR, N.º
 * de agentes, N.º de ARD), computados a partir de `Campo`s já existentes e já usados pelo BOJ
 * (`policiamento-obrigatorio`, `num-ards`) — nunca uma pergunta nova só para o RO.
 */
export function gerarCabecalhoRo(config: ConfiguracaoRo, contexto: ContextoGeracaoRo): ValorCabecalhoRelatorio[] {
  return config.cabecalho.map((c) => ({ id: c.id, etiqueta: c.etiqueta, valor: valorCabecalhoRo(c.id, contexto) }))
}

function valorCabecalhoRo(id: string, contexto: ContextoGeracaoRo): string {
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
    case 'estadio':
      return jogo.estadio
    case 'data-jogo':
      return formatarData(jogo.dataHora)
    case 'delegados':
      return nomesDePresenca('delegado', contexto).join(', ')
    case 'resultado':
      return contexto.desporto.registaEventos ? resultadoDosEventos(contexto) : ''
    case 'forca-policial':
      return valorPoliciamento(contexto).forcaPolicial
    case 'num-agentes':
      return valorPoliciamento(contexto).numEfetivos
    case 'num-ard':
      return valorNumArds(contexto)
    default:
      return ''
  }
}

function nomesDePresenca(campoId: string, contexto: ContextoGeracaoRo): string[] {
  return contexto.valoresCampos.filter((v) => v.campoId === campoId && v.valor === true && v.nome?.trim()).map((v) => v.nome!.trim())
}

function resultadoDosEventos(contexto: ContextoGeracaoRo): string {
  const golos = contexto.eventos.filter((e) => e.tipo === 'golo')
  const golosVisitada = golos.filter((e) => e.equipa === 'visitada').length
  const golosVisitante = golos.filter((e) => e.equipa === 'visitante').length
  if (golos.length === 0) return ''
  return `${golosVisitada} - ${golosVisitante}`
}

function valorCampoRo(campoId: string, contexto: ContextoGeracaoRo): ValorCampo | undefined {
  return contexto.valoresCampos.find((v) => v.campoId === campoId && v.equipa === undefined)
}

function valorPoliciamento(contexto: ContextoGeracaoRo): { forcaPolicial: string; numEfetivos: string } {
  const v = valorCampoRo('policiamento-obrigatorio', contexto)?.valor as ValorPoliciamento | undefined
  return {
    forcaPolicial: v?.estado === 'sim' ? (v.forcaPolicial?.trim() ?? '') : '',
    numEfetivos: v?.estado === 'sim' && v.numEfetivos !== null ? String(v.numEfetivos) : '',
  }
}

function valorNumArds(contexto: ContextoGeracaoRo): string {
  const v = valorCampoRo('num-ards', contexto)?.valor as ValorSimNaoComNumero | undefined
  return v?.estado === 'sim' && v.numero !== null ? String(v.numero) : ''
}

// ---------------------------------------------------------------------------
// Secções
// ---------------------------------------------------------------------------

/** Etiqueta do período a partir do id gravado numa `Ocorrencia` — "prolongamento"/"penaltis" são vocabulário fixo, tal como em `domain/jogo.ts` (`segmentosJogo`), sem precisar da `Competicao` inteira aqui. */
function etiquetaPeriodo(periodoId: string, contexto: ContextoGeracaoRo): string {
  if (!periodoId) return ''
  const periodo = contexto.desporto.estruturaTempo.periodos.find((p) => p.id === periodoId)
  if (periodo) return periodo.etiqueta
  if (periodoId === 'prolongamento') return 'Prolongamento'
  if (periodoId === 'penaltis') return 'Grandes penalidades'
  return ''
}

/**
 * Todas as secções do RO nascem vazias (texto livre, sempre editável no wizard) — ao contrário do
 * BOJ, nada aqui se deriva automaticamente de `Ocorrencia.seccaoRelatorio` (nunca escrito, não há
 * UI de classificação ainda). Escala inicial no melhor estado possível ("excelente"/"nao"), tal
 * como as secções do BOJ.
 */
export function gerarSeccoesRo(config: ConfiguracaoRo): SeccaoTextoRelatorio[] {
  return seccoesFolhaRo(config).map((folha) => ({
    id: folha.id,
    titulo: folha.titulo,
    escala: folha.escala === 'qualitativa' ? ('excelente' as EscalaQualitativa) : ('nao' as EstadoSimNaoRo),
    texto: '',
  }))
}

/**
 * Fecho automático (regra do próprio seed): a secção "Outros comentários" nasce sempre com um dos
 * dois fechos padrão, editável/removível como qualquer texto — `fechoPadrao` ("Nada mais digno...")
 * quando há pelo menos uma `Ocorrencia` registada no jogo, `fechoSemOcorrencias` ("Nada digno...",
 * sem "mais") quando o RO está mesmo "limpo" (pedido do utilizador — texto tem de refletir se algo
 * foi ou não presenciado/comunicado, nunca o mesmo fecho nos dois casos).
 */
export function gerarOutrosComentariosRo(config: ConfiguracaoRo, temOcorrencias: boolean): string {
  return temOcorrencias ? config.fechoPadrao : config.fechoSemOcorrencias
}

/** Gera todas as secções do RO, mais "Outros comentários" como última secção (sempre presente, já com o fecho certo — ver `gerarOutrosComentariosRo`). */
export function gerarRo(config: ConfiguracaoRo, temOcorrencias: boolean): SeccaoTextoRelatorio[] {
  return [...gerarSeccoesRo(config), { id: 'outros-comentarios', titulo: 'Outros comentários', texto: gerarOutrosComentariosRo(config, temOcorrencias) }]
}

function rotuloEscalaRo(escala: string): string {
  return ROTULOS_ESCALA_QUALITATIVA[escala as EscalaQualitativa] ?? ROTULOS_ESCALA_SIM_NAO[escala as EstadoSimNaoRo] ?? escala
}

/**
 * Concatena as secções num único texto — "copiar tudo"/email (mesma forma de `textoCompletoBoj`).
 * Todos os blocos entram numerados (`numerarBloco`), exceto "Outros comentários": aí o texto é
 * sempre o fecho fixo (uma frase + "----- FIM -----"), nunca uma lista de factos — numerar
 * produziria "1. Nada mais digno...\n2. ----- FIM -----", que não faz sentido nenhum.
 */
export function textoCompletoRo(cabecalho: ValorCabecalhoRelatorio[], seccoes: SeccaoTextoRelatorio[]): string {
  const linhasCabecalho = cabecalho.map((c) => `${c.etiqueta}: ${c.valor || '—'}`).join('\n')
  const blocosSeccoes = seccoes.map((s) => {
    const titulo = s.escala ? `${s.titulo} — ${rotuloEscalaRo(s.escala)}` : s.titulo
    const texto = s.id === 'outros-comentarios' ? s.texto : numerarBloco(s.texto)
    return `${titulo}\n${texto}`.trim()
  })
  return [linhasCabecalho, ...blocosSeccoes].join('\n\n')
}

// ---------------------------------------------------------------------------
// Candidatos a inserir — painel do wizard, sempre TODAS as `Ocorrencia` do jogo (pedido do
// utilizador: "para a lista de dados a inserir vai apenas tudo o que estiver registado no registo
// de ocorrências"), nunca filtradas por secção/conteúdo.
// ---------------------------------------------------------------------------

export interface CandidatoInsercaoRo {
  id: string
  texto: string
  fotos: readonly string[]
  /** A ocorrência de origem — mantida para o wizard poder compor com uma frase-modelo (`preencherFraseModeloOcorrencia`) em vez do texto cru. */
  ocorrencia: Ocorrencia
}

/**
 * Sem prefixo de número — a numeração de cada bloco do RO passa a calcular-se sempre na hora, a
 * partir da posição de cada linha dentro do bloco onde acaba por ser inserida (`numerarBloco`,
 * `domain/boletim.ts`), nunca do número fixo da ocorrência (`Ocorrencia.numero`, que é só a
 * identidade estável no Registo de Ocorrências, ver `RegistoOcorrencias.tsx`). Baking um número
 * fixo aqui duplicava a numeração ("1. 3. Aos 23:10...") assim que o bloco passou a numerar-se
 * sozinho.
 */
function textoCruOcorrencia(o: Ocorrencia, contexto: ContextoGeracaoRo): string {
  const partes: string[] = []
  if (o.momento || o.tempo) partes.push(formatarMomentoOcorrencia(o.momento, o.tempo))
  if (o.equipa) partes.push(o.equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante)
  const cabecalho = partes.join(' — ')
  return cabecalho && o.descricao ? `${cabecalho}: ${o.descricao}` : o.descricao || cabecalho || '(sem descrição)'
}

export function candidatosInsercaoRo(contexto: ContextoGeracaoRo): CandidatoInsercaoRo[] {
  return contexto.ocorrencias.map((o) => ({ id: o.id, texto: textoCruOcorrencia(o, contexto), fotos: o.fotos, ocorrencia: o }))
}

/**
 * Compõe o texto de uma `FraseModelo` a partir do que já se sabe da ocorrência — só as chaves
 * previsíveis (`equipa`, `tempo`, `parte`); qualquer outro `{{placeholder}}` do modelo (ex.:
 * `{{localizacao}}`, `{{objeto}}`) fica literal no texto, o delegado escreve por cima (mesmo
 * comportamento de `preencherModelo` em qualquer outro sítio da app). Sem prefixo de número — ver
 * `textoCruOcorrencia`.
 */
export function preencherFraseModeloOcorrencia(modelo: FraseModelo, ocorrencia: Ocorrencia, contexto: ContextoGeracaoRo): string {
  const valores: Record<string, string> = {}
  if (ocorrencia.equipa) valores.equipa = ocorrencia.equipa === 'visitada' ? contexto.nomeEquipaVisitada : contexto.nomeEquipaVisitante
  if (ocorrencia.tempo) valores.tempo = ocorrencia.tempo
  const parte = etiquetaPeriodo(ocorrencia.periodo, contexto)
  if (parte) valores.parte = parte
  return preencherModelo(modelo.texto, valores)
}
