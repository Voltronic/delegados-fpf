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
  /**
   * Lesão grave na cabeça de um jogador (de qualquer uma das equipas) autorizada pelo regulamento
   * da competição a dar direito a mais uma substituição — às DUAS equipas, não só à do jogador
   * lesionado (regra IFAB, confirmada pelo utilizador). Ativado manualmente pelo delegado
   * (`RegistoEventos.tsx`), nunca inferido de um evento — soma +1 a `maxSubstituicoes`/
   * `maxParagens` das duas equipas em `contagemSubstituicoes`, mais abaixo.
   */
  substituicaoExtraLesaoCabeca?: boolean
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
  /** Pausa entre partes/períodos de jogo (ex.: Intervalo), não tempo de jogo — nunca conta para a base do período seguinte, e é sempre ele próprio um cronómetro à parte, a começar do zero (`domain/relogio.ts`, `segundosAnterioresRelevantes`). Sem isto, é tempo de jogo normal. */
  intervalo?: boolean
}

/**
 * Períodos por onde o jogo pode passar: os do desporto (1.ª parte, Intervalo, 2.ª parte, ...)
 * sempre; prolongamento e grandes penalidades só quando a competição os permitir.
 *
 * O prolongamento fica dividido em 4 segmentos reais (intervalo antes dele, 1.ª parte, intervalo
 * do prolongamento, 2.ª parte) — não um bloco só, como era antes — para o intervalo do
 * prolongamento (e a pausa antes de ele começar) contarem como `intervalo: true`, tal como o
 * intervalo normal: substituições feitas nesses momentos não queimam paragens de jogo
 * (`contagemSubstituicoes`, mais abaixo). As duas partes do prolongamento têm `duracaoMin: 15`
 * (regra do IFAB) — sem isto, o minuto congelado mostrado no intervalo do prolongamento
 * (`formatarMinutoJogo`, `domain/relogio.ts`) não conseguia somar os minutos já jogados na 1.ª
 * parte do prolongamento. As duas pausas (antes do prolongamento, e a meio dele) ficam sem
 * duração fixa — ao contrário do intervalo normal, não têm uma duração regulamentar certa.
 */
export function segmentosJogo(desporto: Desporto, competicao: Competicao): SegmentoJogo[] {
  const segmentos: SegmentoJogo[] = desporto.estruturaTempo.periodos.map((p) => ({
    id: p.id,
    etiqueta: p.etiqueta,
    duracaoMin: p.duracaoMin,
    intervalo: p.intervalo,
  }))
  if (competicao.permiteProlongamento) {
    segmentos.push(
      { id: 'intervalo-fim-jogo', etiqueta: 'Intervalo (antes do prolongamento)', intervalo: true },
      { id: 'prolongamento-1parte', etiqueta: 'Prolongamento — 1.ª parte', duracaoMin: 15 },
      { id: 'intervalo-prolongamento', etiqueta: 'Intervalo do prolongamento', intervalo: true },
      { id: 'prolongamento-2parte', etiqueta: 'Prolongamento — 2.ª parte', duracaoMin: 15 },
    )
  }
  if (competicao.permitePenaltis) segmentos.push({ id: 'penaltis', etiqueta: 'Grandes penalidades' })
  return segmentos
}

/** Se `segmentoId` é um dos 2 segmentos de jogo do prolongamento (não as pausas à volta dele nem os pênaltis) — usado por `contagemSubstituicoes` para saber quando somar a alteração/paragem extra do prolongamento. */
export function ehSegmentoDeProlongamento(segmentoId: string | undefined): boolean {
  return segmentoId === 'prolongamento-1parte' || segmentoId === 'prolongamento-2parte'
}

export type EstadoCondicaoJogo = 'sim' | 'nao' | 'indeterminado'

export interface CondicaoJogo {
  id: string
  jogoId: string
  condicaoId: string
  estado: EstadoCondicaoJogo
  equipa?: 'visitada' | 'visitante'
  nomes?: string[]
  /** Texto livre capturado quando `Condicao.capturaTexto` — nunca junto com `nomes`, cada condição usa um dos dois. */
  texto?: string
  /**
   * `false` só quando `estado` nasceu de uma sugestão por-competição (`Competicao.mvpPadrao`),
   * ainda não confirmada pelo delegado neste jogo — `undefined`/`true` cobre todas as respostas
   * manuais de sempre. Uma condição sugerida não conta como respondida para `avaliarCondicao`
   * (`domain/condicaoJogo.ts`) até ser confirmada — mesma regra dos `ValorCampo` `'sugerido'`,
   * nunca assumir um valor gravado como definitivo sem ação explícita do delegado.
   */
  confirmado?: boolean
}

export type DesfechoPontoValidar = 'resolvido' | 'mantem-se' | 'agravou-se'
export type OrigemPontoValidar = 'cloud-fpf' | 'jogo-anterior'

/** Rótulos visíveis dos desfechos — `'mantem-se'` é o id interno, já persistido em jogos reais, mas mostra-se como "Não resolvido" (pedido do utilizador, era "Mantém-se"). Reaproveitado pela UI (`PontosValidar.tsx`, `PontoValidarPendente.tsx`) e pelo texto gerado do BOJ (`geracaoBoj.ts`), para nunca ficar um id técnico (`mantem-se`) impresso num relatório. */
export const ROTULOS_DESFECHO_PONTO_VALIDAR: Record<DesfechoPontoValidar, string> = {
  resolvido: 'Resolvido',
  'mantem-se': 'Não resolvido',
  'agravou-se': 'Agravou-se',
}

export interface PontoValidar {
  id: string
  jogoId: string
  descricao: string
  origem: OrigemPontoValidar
  desfecho?: DesfechoPontoValidar
  /**
   * Bloco do BOJ escolhido pelo delegado ao criar o ponto (mesmo mecanismo de `RegistoBoj.seccaoId`,
   * ver a documentação lá). Quando definido, o ponto entra sozinho nesse bloco ao gerar o BOJ
   * (`geracaoBoj.ts`), incluindo os seus anexos (`Anexo.pontoValidarId`) nos anexos do relatório.
   * Sem escolha (`undefined`), comportamento de sempre: entra automaticamente nas duas secções fixas
   * de Condições (Relvado/Piso e Estádio/Pavilhão) enquanto não resolvido.
   */
  seccaoId?: string
}

/**
 * Notas soltas lidas na cloud da FPF, com fotos/ficheiros por entrada (`Anexo.contextoNuvemId`) —
 * ao contrário de `PontoValidar`, nunca aparece em Pendentes nem alimenta candidatos de relatório
 * (`domain/pendentes.ts`, `domain/geracaoBoj.ts`), por não ser lido em nenhum dos dois. Sem `origem`
 * (sempre entrada manual) nem `desfecho` (só nota + anexos, sem acompanhamento de resolução).
 */
export interface ContextoNuvem {
  id: string
  jogoId: string
  descricao: string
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
  /**
   * Bloco do BOJ escolhido pelo delegado ao criar o registo (id de uma secção-folha do
   * `ConfiguracaoBoj`, ou `'outros-comentarios'`) — opcional. Quando definido, o registo entra
   * sozinho nesse bloco ao gerar o BOJ (`geracaoBoj.ts`), sem precisar de arrastar/inserir à mão no
   * wizard, e deixa de aparecer na lista de candidatos por inserir. Sem escolha (`undefined`),
   * comportamento de sempre: só entra automaticamente se for anomalia numa das duas secções fixas de
   * Condições, e fica disponível para inserir manualmente em qualquer bloco.
   */
  seccaoId?: string
}

export interface Anexo {
  id: string
  jogoId: string
  etiqueta: string
  ficheiro: Blob
  criadoEm: string
  /** Só definido quando o anexo nasceu de um campo específico (`AnexosCampo`, ex.: comprovativo de lineups) — permite, em "Documentos do jogo", saber a que campo pertence (ex.: para mostrar "Enviar por email" nos que tiverem `Campo.emailDestino`). Sem isto, o anexo foi adicionado diretamente como documento geral. */
  campoId?: string
  /** Só definido quando o anexo nasceu de uma entrada de "Contexto da nuvem" (mesmo padrão de `campoId`) — liga o anexo a essa entrada específica em vez de só ao jogo. */
  contextoNuvemId?: string
  /** Só definido quando o anexo nasceu de uma entrada de "Validações" (mesmo padrão de `campoId`/`contextoNuvemId`) — liga o anexo a essa entrada específica em vez de só ao jogo. */
  pontoValidarId?: string
}

/**
 * Ficheiro-modelo da linha de publicidade deste jogo — no máximo um por jogo. Quando a equipa
 * visitada já tem um ficheiro reutilizável (`LinhaPublicidadeEquipa`, mesma equipa = clube+
 * competição), este nasce já preenchido com `estado: 'sugerido'` (`criarJogo`,
 * `adapters/storage/jogos.ts`) — o delegado aceita, troca ou remove, nunca fica assumido como
 * resposta definitiva (mesma regra de `EstadoValorCampo`, `domain/campo.ts`).
 */
export interface LinhaPublicidade {
  id: string
  jogoId: string
  ficheiro: Blob
  estado: 'sugerido' | 'preenchido'
  criadoEm: string
}

/**
 * Ficha reutilizável da Equipa (clube+competição) para a linha de publicidade — mesma ideia de
 * `ValorPerfilEquipa` (`domain/campo.ts`), mas para um ficheiro em vez de um valor de campo:
 * atualizada sempre que o delegado aceita ou troca o ficheiro num jogo real (nunca só editável num
 * ecrã de configuração à parte — mesma regra de sincronização automática), para os próximos jogos
 * desta equipa como visitada, nesta competição, já nascerem com o ficheiro sugerido.
 */
export interface LinhaPublicidadeEquipa {
  id: string
  equipaId: string
  ficheiro: Blob
  atualizadoEm: string
}

/**
 * Próximo número para a etiqueta automática "Anexo N" (Contexto da nuvem, Validações) — nunca
 * reutiliza um número já usado no jogo, mesmo que o anexo com esse número tenha sido entretanto
 * eliminado (mesma lógica de `Foto.numero`, `adapters/storage/fotos.ts`). Sem isto, contar só os
 * anexos de CADA entrada (`entrada.anexos.length + 1`) fazia entradas diferentes — mesmo de blocos
 * diferentes, Contexto da nuvem e Validações — ficarem todas com "Anexo 1", confundindo downloads
 * e anexos de email (reportado: dois anexos de blocos diferentes com o mesmo nome).
 */
export function proximoNumeroAnexo(etiquetasExistentes: readonly string[]): number {
  const maior = etiquetasExistentes.reduce((max, etiqueta) => {
    const m = /^Anexo (\d+)$/.exec(etiqueta)
    return m ? Math.max(max, Number(m[1])) : max
  }, 0)
  return maior + 1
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

export interface PlacarJogo {
  visitada: number
  visitante: number
}

/**
 * Resultado atual do jogo — sempre derivado dos `Evento`s de golo já registados (regra 3 do
 * `CLAUDE.md`, o mesmo princípio do relógio: nunca um contador à parte, incrementado/decrementado
 * à mão). Editar ou apagar um evento de golo (sempre permitido, `PLANO.md` secção 6) atualiza o
 * placar sozinho, na próxima leitura — nunca precisa de sincronização própria.
 */
export function placarDosEventos(eventos: readonly Evento[]): PlacarJogo {
  const golos = eventos.filter((e) => e.tipo === 'golo')
  return {
    visitada: golos.filter((e) => e.equipa === 'visitada').length,
    visitante: golos.filter((e) => e.equipa === 'visitante').length,
  }
}

export interface ContagemSubstituicoes {
  substituicoes: number
  maxSubstituicoes: number
  paragens: number
  maxParagens: number
}

/**
 * Substituições e paragens (interrupções de jogo) já usadas por uma equipa, e o máximo a que tem
 * direito — regras do IFAB: até 5 substituições em até 3 paragens durante o jogo (tempo
 * regulamentar + prolongamento juntos, nunca reposto entre um e outro — o que sobrar soma-se);
 * substituições feitas num intervalo (`SegmentoJogo.intervalo`, inclui o intervalo normal, a pausa
 * antes do prolongamento e o intervalo do próprio prolongamento) não queimam paragem, mas continuam
 * a contar para o total de substituições; se o jogo chegar ao prolongamento, cada equipa ganha mais
 * 1 substituição e mais 1 paragem; uma lesão grave na cabeça (`Jogo.substituicaoExtraLesaoCabeca`),
 * se o regulamento da competição o permitir, dá mais 1 substituição e mais 1 paragem às DUAS
 * equipas, não só à do jogador lesionado.
 *
 * `paragens`: agrupa as substituições da equipa por (`periodo`, `tempo`) — o minuto exato em que
 * foram registadas — porque um treinador aproveita normalmente a mesma interrupção para fazer mais
 * do que uma alteração (várias substituições no mesmo minuto = 1 paragem só). Se as duas equipas
 * substituem no mesmo minuto, cada uma soma a sua própria paragem (pedido explícito: "conta como
 * uma interrupção para cada"), porque o agrupamento é sempre só dentro da mesma equipa.
 *
 * Sempre derivado dos `Evento`s já registados (regra 3 do `CLAUDE.md` — nunca um contador à parte,
 * incrementado à mão) — editar ou apagar uma substituição atualiza a contagem sozinha, na próxima
 * leitura, tal como `placarDosEventos`.
 */
export function contagemSubstituicoes(
  eventos: readonly Evento[],
  equipa: 'visitada' | 'visitante',
  segmentos: readonly SegmentoJogo[],
  chegouAoProlongamento: boolean,
  extraLesaoCabeca: boolean,
): ContagemSubstituicoes {
  const substituicoesDaEquipa = eventos.filter((e) => e.tipo === 'substituicao' && e.equipa === equipa)
  const idsIntervalo = new Set(segmentos.filter((s) => s.intervalo).map((s) => s.id))
  const chavesParagem = new Set(
    substituicoesDaEquipa.filter((e) => !idsIntervalo.has(e.periodo)).map((e) => `${e.periodo}#${e.tempo}`),
  )

  const extra = (chegouAoProlongamento ? 1 : 0) + (extraLesaoCabeca ? 1 : 0)
  return {
    substituicoes: substituicoesDaEquipa.length,
    maxSubstituicoes: 5 + extra,
    paragens: chavesParagem.size,
    maxParagens: 3 + extra,
  }
}

export interface Ocorrencia {
  id: string
  jogoId: string
  /**
   * Número sequencial dentro do jogo, atribuído na criação (1, 2, 3...) — nunca renumerado (mesma
   * ideia de `Foto.numero`: eliminar uma ocorrência deixa um espaço vazio, nunca reindexa as
   * restantes, porque o número já pode estar escrito num relatório). Usado para numerar cada
   * ocorrência inserida no texto do RO ("1. Aos 23:10 da 1.ª parte...").
   */
  numero: number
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

/** Uma secção de texto de um `Relatorio` — `escala` só faz sentido nas secções qualitativas do BOJ (Condições do Relvado/Estádio, Preparação do jogo, Organização da imprensa), nunca um `Campo`/`ValorCampo` (ver `domain/geracaoBoj.ts`). */
export interface SeccaoTextoRelatorio {
  id: string
  titulo: string
  /**
   * `string` genérico (não um union fechado) — partilhado entre o BOJ (só `EscalaQualitativa`, 4
   * níveis) e o RO (`EscalaQualitativa` OU `EstadoSimNaoRo`, 2 níveis, conforme a secção — ver
   * `domain/relatorioOcorrencias.ts`). Cada motor de geração só escreve valores válidos para o seu
   * próprio vocabulário; o wizard de cada relatório é que sabe que rótulos/opções mostrar.
   */
  escala?: string
  texto: string
  /**
   * `true` assim que o delegado edita esta secção à mão — a partir daí fica intocável por dados
   * novos (nunca sobrescrever uma edição em silêncio); sem isto (ou depois de "Voltar a gerar esta
   * secção"), o adaptador (`obterBojAtualizado`) mostra sempre a versão mais recente calculada a
   * partir dos dados atuais do jogo, para não ficar presa ao momento em que o BOJ foi gerado.
   */
  editadoManualmente?: boolean
  /**
   * `true` só na secção "Outros comentários" quando a competição tem um template numerado fixo
   * (`TemplateOutrosComentariosBoj`, `domain/boletim.ts` — ex.: Liga 3 Placard) — o `texto` já vem
   * com a sua própria numeração hierárquica embutida ("1. Presenças", "1.1. ..."), por isso nem
   * `textoCompletoBoj` nem a pré-visualização do wizard lhe aplicam `numerarBloco` por cima (senão
   * cada linha ganhava um segundo número à frente do que já lá está).
   */
  numeracaoPropria?: boolean
}

/** Um valor do cabeçalho de um `Relatorio` (Jogo, N.º, Estádio, Delegados, Resultado, ...) — sempre texto simples, sem escala. */
export interface ValorCabecalhoRelatorio {
  id: string
  etiqueta: string
  valor: string
}

export interface Relatorio {
  id: string
  jogoId: string
  tipo: TipoRelatorio
  textoEditado: string
  geradoEm: string
  atualizadoEm: string
  /** Persistido junto com `seccoes` para recompor `textoEditado` sem voltar a ler o jogo inteiro a cada edição de secção. */
  cabecalho?: ValorCabecalhoRelatorio[]
  /** Estado por secção que o wizard de geração lê/escreve (`ui/posjogo/boj/EcraGeracaoBoj.tsx`) — `textoEditado` é sempre a concatenação, recalculada a cada alteração. Sem isto (jogo antigo, ou relatório ainda nunca gerado), o wizard arranca do zero. */
  seccoes?: SeccaoTextoRelatorio[]
  /**
   * Candidatos (`RegistoBoj`/`PontoValidar`/verificação/campo da competição/feedback no BOJ,
   * `Ocorrencia` no RO) já inseridos nalguma secção — por secção (`seccaoId`), não só um sítio
   * qualquer, para "Voltar a gerar esta secção" saber exatamente quais libertar de volta à lista
   * "por inserir" (só os desta secção, não os de todas). `fotos` fica também aqui, para compor a
   * lista de anexos do email sem precisar de outro campo à parte.
   */
  candidatosInseridos?: { candidatoId: string; seccaoId: string; fotos: string[] }[]
  /** @deprecated substituído por `candidatosInseridos` — mantido só para relatórios já gerados antes dessa migração (candidatos "de secção desconhecida", só libertados por "Reiniciar", nunca por uma secção individual). Nunca escrito por código novo. */
  registosUsadosIds?: string[]
  /** Ids de `db.fotos` (`RegistoBoj.fotos`) colocados automaticamente ao gerar o BOJ, sem passar pelo picker de candidatos — ver `fotosRegistosAutoColocados` em `domain/geracaoBoj.ts`. */
  fotosAnexadas?: string[]
  /** Ids de `db.anexos` (`Anexo.pontoValidarId`) colocados automaticamente ao gerar o BOJ, mesmo mecanismo de `fotosAnexadas` mas para os anexos (fotos/PDF) de um `PontoValidar` — ver `anexosPontosValidarAutoColocados` em `domain/geracaoBoj.ts`. */
  anexosAnexados?: string[]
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
