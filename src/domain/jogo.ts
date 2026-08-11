import type { Competicao } from './competicao'
import type { Desporto } from './desporto'
import type { Guiao } from './guiao'

export type Fase = 'preparar' | 'pre' | 'reuniao' | 'jogo' | 'pos'

export interface Jogo {
  id: string
  versaoEsquema: number
  numero: string
  competicaoId: string
  jornada: string
  equipaVisitadaId: string
  equipaVisitanteId: string
  dataHora: string
  estadio: string
  /** Cópia do guião no momento em que foi escolhido — editar o guião original nunca altera jogos passados. */
  guiaoCongelado: Guiao
  fase: Fase
  /** Só definido depois de o delegado clicar "Iniciar" — nunca inferido da hora agendada, que pode não bater certo com a realidade (atrasos). */
  iniciadoEm?: string
  /** Só definido depois de o delegado clicar "Terminar jogo" — fim definitivo, liberta o Pós-jogo. Terminar também pára sempre o relógio (`relogioParadoEm`), mas o inverso não é verdade — uma pausa simples não termina o jogo. */
  terminadoEm?: string
  /**
   * Pausa do relógio — timestamp de quando parou de correr, sem qualquer outro efeito por si só
   * (não muda `fase`). "Terminar jogo" também a define, se ainda não estivesse pausado, para o
   * relógio nunca continuar a correr num jogo terminado; ao reabrir (`retomarJogo`), a pausa
   * fica tal como estava — o relógio só volta a correr com um "Continuar" explícito, nunca
   * sozinho. Distinto de `terminadoEm` de propósito: "Parar relógio" é trivial e frequente
   * (ex.: intervalo, lesão), "Terminar jogo" é definitivo e mais raro.
   */
  relogioParadoEm?: string
  /**
   * Duração acumulada (ms) em pausa, por período — subtraída do tempo decorrido em
   * `segundosDerivados` para o relógio nunca contar tempo real passado em pausa (regra: o
   * relógio é controlado só pelos botões, nunca pelo relógio do sistema por baixo). Só é
   * escrito ao retomar (`retomarRelogioJogo`/`retomarJogo`), nunca tick a tick — continua um
   * valor derivado de timestamps, não um contador acumulado (regra 3 do `CLAUDE.md`).
   */
  pausasAcumuladasMs?: Record<string, number>
  /**
   * Reunião dada como concluída — suprime para sempre o aviso de aproximação (badge/banner/notificação,
   * `calcularAvisoReuniao`), mesmo que `fase` continue em 'preparar'/'pre' (reabrir o jogo, ex.: app
   * morta e reaberta, não avança `fase` sozinha — ver `faseInicialAoAbrir`). Definido ao entrar em modo
   * de apresentação (`EcraReuniao.tsx`) ou ao fechar o aviso "já devia ter começado".
   */
  reuniaoConcluidaEm?: string
  /** O aviso "está quase a começar" foi fechado explicitamente — não volta a aparecer, mas "já devia ter começado" continua a poder aparecer mais tarde (não é o mesmo que `reuniaoConcluidaEm`). */
  avisoReuniaoDispensadoEm?: string
  /**
   * A apresentação em ecrã inteiro da reunião está aberta agora mesmo — só isto conta como
   * "estado Reunião" em `calcularEstadoJogo` (`domain/contagem.ts`), nunca a fase de navegação
   * `fase` sozinha (essa continua livre para o delegado tocar a qualquer momento, sem implicar
   * que a reunião esteja mesmo a decorrer). Definido ao abrir a apresentação, limpo ao fechar.
   */
  apresentacaoAtivaDesde?: string
  /**
   * Jogo fechado por completo (estado "Terminado", `calcularEstadoJogo`) — a última etapa depois
   * de Pós-jogo, uma ação explícita e reversível do delegado (`fecharJogo`/`reabrirPosJogo`),
   * nunca inferida. Distinto de `terminadoEm`: esse já marca o fim do jogo em si (fase → Pós-jogo);
   * isto marca o fim de TODO o trabalho à volta do jogo (relatórios, BOJ, etc.).
   */
  fechadoEm?: string
  /** Id de um segmento de `segmentosJogo` — em que parte do jogo estamos agora (1.ª parte, 2.ª parte, prolongamento, grandes penalidades). */
  periodoAtualId?: string
  /**
   * Timestamp da primeira vez que cada período foi selecionado — nunca reposto ao voltar a
   * selecionar um período já começado (ex.: corrigir um toque errado não deve mexer no relógio).
   * Base do minuto derivado (`minutoDerivado`, `relogio.ts`): nunca acumulado (regra 3).
   */
  periodosIniciadosEm?: Record<string, string>
  criadoEm: string
  atualizadoEm: string
}

/**
 * Onde deve abrir um jogo ao ser clicado na lista — recalculado sempre, nunca resume a fase
 * onde ficou (rule: dia do jogo e estado de iniciado/terminado mandam mais do que "onde estava
 * a última vez"). `terminadoEm` e `iniciadoEm` vencem sempre; só sem nenhum dos dois é que o dia
 * de hoje decide entre Preparar e Pré-jogo.
 */
export function faseInicialAoAbrir(jogo: Pick<Jogo, 'dataHora' | 'iniciadoEm' | 'terminadoEm'>, agoraIso: string): Fase {
  if (jogo.terminadoEm) return 'pos'
  if (jogo.iniciadoEm) return 'jogo'
  return mesmoDiaCalendario(jogo.dataHora, agoraIso) ? 'pre' : 'preparar'
}

export function mesmoDiaCalendario(a: string, b: string): boolean {
  const dataA = new Date(a)
  const dataB = new Date(b)
  return dataA.getFullYear() === dataB.getFullYear() && dataA.getMonth() === dataB.getMonth() && dataA.getDate() === dataB.getDate()
}

export interface SegmentoJogo {
  id: string
  etiqueta: string
  /** Só os períodos do desporto têm duração fixa — prolongamento/grandes penalidades variam, por isso ficam sem duração (o relógio derivado não soma nada por eles ao passar à frente). */
  duracaoMin?: number
}

/**
 * Períodos por onde o jogo pode passar: os do desporto (1.ª parte, 2.ª parte, ...) sempre;
 * prolongamento e grandes penalidades só quando a competição os permitir — hoje nenhuma
 * competição do seed os permite (rascunho, por confirmar), por isso não aparecem ainda em
 * jogo nenhum, mas o mecanismo já fica pronto para quando isso mudar.
 */
export function segmentosJogo(desporto: Desporto, competicao: Competicao): SegmentoJogo[] {
  const segmentos: SegmentoJogo[] = desporto.estruturaTempo.periodos.map((p) => ({ id: p.id, etiqueta: p.etiqueta, duracaoMin: p.duracaoMin }))
  if (competicao.permiteProlongamento) segmentos.push({ id: 'prolongamento', etiqueta: 'Prolongamento' })
  if (competicao.permitePenaltis) segmentos.push({ id: 'penaltis', etiqueta: 'Grandes penalidades' })
  return segmentos
}

export type EstadoCondicaoJogo = 'sim' | 'nao' | 'indeterminado'

export interface CondicaoJogo {
  id: string
  jogoId: string
  condicaoId: string
  estado: EstadoCondicaoJogo
  equipa?: 'visitada' | 'visitante'
  nomes?: string[]
}

export type DesfechoPontoValidar = 'resolvido' | 'mantem-se' | 'agravou-se'
export type OrigemPontoValidar = 'cloud-fpf' | 'jogo-anterior'

export interface PontoValidar {
  id: string
  jogoId: string
  descricao: string
  origem: OrigemPontoValidar
  desfecho?: DesfechoPontoValidar
}

export type EstadoVerificacao = 'ok' | 'anomalia' | 'na'

export interface Verificacao {
  id: string
  jogoId: string
  item: string
  estado: EstadoVerificacao
  nota?: string
  fotos: string[]
}

/**
 * Uma verificação só está mesmo completa se, sendo "Anomalia", tiver a nota escrita — sem isto,
 * escolher "Anomalia" já bastava para desaparecer dos Pendentes com a descrição por preencher
 * (testado ao vivo, reportado como "carrego em guardar sem preencher nada e não aparece mensagem
 * e o campo é dado como gravado"). "OK"/"N/A" não têm nota nenhuma a exigir.
 */
export function verificacaoCompleta(v: Pick<Verificacao, 'estado' | 'nota'>): boolean {
  if (v.estado === 'anomalia') return !!v.nota?.trim()
  return true
}

export interface RegistoBoj {
  id: string
  jogoId: string
  descricao: string
  anomalia: boolean
  momento: 'pre' | 'jogo' | 'pos'
  fotos: string[]
}

export interface Anexo {
  id: string
  jogoId: string
  etiqueta: string
  ficheiro: Blob
  criadoEm: string
  /** Só definido quando o anexo nasceu de um campo específico (`AnexosCampo`, ex.: comprovativo de lineups) — permite, em "Documentos do jogo", saber a que campo pertence (ex.: para mostrar "Enviar por email" nos que tiverem `Campo.emailDestino`). Sem isto, o anexo foi adicionado diretamente como documento geral. */
  campoId?: string
  /**
   * Posição na lista de "Documentos do jogo" — só definida depois de o delegado reordenar pela
   * primeira vez (`moverAnexoOrdem`); até lá, `undefined` para todos, e a ordem cai para trás em
   * `criadoEm` (ordem de chegada, o comportamento de sempre). Nunca reatribuída em massa só por
   * mudar de ecrã — apenas quando uma reordenação acontece mesmo.
   */
  ordem?: number
}

/**
 * Ordem de exibição de "Documentos do jogo" — por `ordem` quando definida (mais baixo primeiro),
 * senão por `criadoEm` (ordem de chegada). Mistura os dois sem problema: um anexo nunca
 * reordenado fica sempre depois de qualquer anexo já reordenado (regra: `ordem` explícita vence
 * sempre a falta dela), e entre anexos igualmente sem `ordem` a ordem cronológica é preservada.
 */
export function ordenarAnexos<T extends Pick<Anexo, 'ordem' | 'criadoEm'>>(anexos: readonly T[]): T[] {
  return [...anexos].sort((a, b) => {
    const ordemA = a.ordem ?? Number.MAX_SAFE_INTEGER
    const ordemB = b.ordem ?? Number.MAX_SAFE_INTEGER
    if (ordemA !== ordemB) return ordemA - ordemB
    return a.criadoEm.localeCompare(b.criadoEm)
  })
}

/**
 * Nova `ordem` (id → índice) depois de mover um anexo uma posição na lista já ordenada
 * (`ordenarAnexos`) — `null` se não for possível (já no topo/fundo, ou id desconhecido). Atribui
 * sempre `ordem` sequencial a TODOS os anexos da lista, não só aos dois trocados — a partir daqui
 * a ordem fica inteiramente explícita, nunca a depender de `criadoEm` outra vez.
 */
export function moverAnexoOrdem(
  anexosOrdenados: readonly Pick<Anexo, 'id'>[],
  anexoId: string,
  direcao: 'cima' | 'baixo',
): { id: string; ordem: number }[] | null {
  const indice = anexosOrdenados.findIndex((a) => a.id === anexoId)
  if (indice === -1) return null
  const alvo = direcao === 'cima' ? indice - 1 : indice + 1
  if (alvo < 0 || alvo >= anexosOrdenados.length) return null

  const copia = [...anexosOrdenados]
  ;[copia[indice], copia[alvo]] = [copia[alvo]!, copia[indice]!]
  return copia.map((a, i) => ({ id: a.id, ordem: i }))
}

export interface Evento {
  id: string
  jogoId: string
  tempo: string
  periodo: string
  tipo: string
  equipa: 'visitada' | 'visitante'
  numeroAtleta?: number
  /** Só faz sentido em `tipo: 'substituicao'` — `numeroAtleta` é quem sai, isto é quem entra. */
  numeroAtletaEntra?: number
  detalhe?: string
  criadoEm: string
}

export interface Ocorrencia {
  id: string
  jogoId: string
  /**
   * Quando aconteceu — escolhido pelo delegado num de três botões, nunca inferido. Distinto de
   * `tempo`/`periodo`: só `momento === 'jogo'` os usa (minuto:segundo + parte, tal como um
   * evento); "antes"/"depois" não têm relógio nenhum a marcar.
   */
  momento?: 'pre' | 'jogo' | 'pos'
  tempo: string
  periodo: string
  seccaoRelatorio: string
  equipa?: 'visitada' | 'visitante'
  descricao: string
  fraseModeloId?: string
  fotos: string[]
  criadoEm: string
}

export type TipoRelatorio = 'ocorrencias' | 'boj'

export interface Relatorio {
  id: string
  jogoId: string
  tipo: TipoRelatorio
  textoEditado: string
  geradoEm: string
  atualizadoEm: string
}

/**
 * Nomenclatura fixa (foto_1, foto_2...), nunca renumerada — apagar uma
 * foto deixa um espaço vazio em vez de reindexar as restantes, porque o
 * nome já pode estar escrito num relatório.
 */
export interface Foto {
  id: string
  jogoId: string
  numero: number
  blob: Blob
  criadaEm: string
}
