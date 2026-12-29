import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { MINUTOS_AVISO_ANTES_REUNIAO, MINUTOS_REUNIAO_ANTES_JOGO } from '@/domain/contagem'

const ID_CANAL = 'reuniao-aviso'
/** Mesma janela do aviso dentro da app (`AvisoReuniao.tsx`, via `domain/contagem.ts`) — 1h15 antes da hora do jogo, 15 min antes da reunião. */
const MINUTOS_ANTES_DO_JOGO = MINUTOS_REUNIAO_ANTES_JOGO + MINUTOS_AVISO_ANTES_REUNIAO

export function notificacoesJogoDisponiveis(): boolean {
  return Capacitor.getPlatform() === 'android'
}

export async function garantirPermissaoNotificacoesJogo(): Promise<boolean> {
  const estado = await LocalNotifications.checkPermissions()
  if (estado.display === 'granted') return true
  const pedido = await LocalNotifications.requestPermissions()
  return pedido.display === 'granted'
}

/** Um `id` de notificação Android é um int32 — deriva-se um valor estável a partir de uma chave (jogoId, opcionalmente com sufixo) para poder agendar/cancelar sempre a mesma notificação sem guardar o id à parte. */
function idEstavel(chave: string): number {
  let hash = 0
  for (let i = 0; i < chave.length; i++) {
    hash = (hash * 31 + chave.charCodeAt(i)) | 0
  }
  return Math.abs(hash) || 1
}

function idAlertaReuniao(jogoId: string): number {
  return idEstavel(jogoId)
}

/**
 * Agenda o aviso de aproximação da reunião — nunca se a hora já tiver passado (ex.: jogo criado
 * em cima da hora, ou já depois da reunião). Chamar sempre que um jogo é criado; `cancelarAlertaReuniao`
 * trata da limpeza se o jogo for eliminado antes de o aviso disparar.
 */
export async function agendarAlertaReuniao(jogoId: string, numero: string, dataHoraJogo: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  const horaAlerta = new Date(new Date(dataHoraJogo).getTime() - MINUTOS_ANTES_DO_JOGO * 60_000)
  if (horaAlerta.getTime() <= Date.now()) return

  const permitido = await garantirPermissaoNotificacoesJogo()
  if (!permitido) return

  await LocalNotifications.createChannel({
    id: ID_CANAL,
    name: 'Aviso de reunião',
    description: 'Aviso quando a hora da reunião de pré-jogo se aproxima.',
    importance: 4,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAlertaReuniao(jogoId),
        channelId: ID_CANAL,
        title: 'Reunião a aproximar-se',
        body: `Jogo Nº ${numero} — a reunião de pré-jogo começa daqui a 15 minutos.`,
        schedule: { at: horaAlerta, allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAlertaReuniao(jogoId: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAlertaReuniao(jogoId) }] })
}

const ID_CANAL_RESULTADO = 'resultado-matchcenter'

export type MomentoAvisoResultado = 'intervalo' | 'final'

function idAvisoResultado(jogoId: string, momento: MomentoAvisoResultado): number {
  return idEstavel(`${jogoId}:${momento}`)
}

const TEXTOS_AVISO_RESULTADO: Record<MomentoAvisoResultado, { titulo: string; corpo: (numero: string) => string }> = {
  intervalo: {
    titulo: 'Resultado ao intervalo',
    corpo: (numero) => `Jogo Nº ${numero} — não esquecer de enviar a mensagem de Resultado ao Intervalo no Matchcenter.`,
  },
  final: {
    titulo: 'Resultado final',
    corpo: (numero) => `Jogo Nº ${numero} — não esquecer de enviar a mensagem de Resultado Final no Matchcenter.`,
  },
}

/**
 * Agenda o aviso para enviar a mensagem de resultado no Matchcenter, a um instante absoluto já
 * calculado (`instanteTempoLimite`, `domain/relogio.ts`) — nunca se esse instante já tiver
 * passado. Reagendável em segurança: agendar com o mesmo `id` substitui o anterior, nunca duplica.
 *
 * Só CONSULTA a permissão (`checkPermissions`), nunca a PEDE aqui — ao contrário de
 * `agendarAlertaReuniao`. Isto é chamado a partir de `iniciarJogo`/`definirPeriodoAtualJogo`/etc.
 * (`adapters/storage/jogos.ts`), exatamente no mesmo instante em que `EcraModoJogo.tsx` monta e
 * pede a SUA própria permissão de notificações para o serviço de primeiro plano — duas chamadas
 * `requestPermissions()` de plugins nativos diferentes ao mesmo tempo é a mesma classe de crash já
 * documentada no ponto 118 (`ForegroundServiceDidNotStartInTimeException`, chamadas nativas
 * concorrentes ao clicar "Iniciar jogo"). Pedir a permissão só acontece em `agendarAlertaReuniao`
 * (ao criar o jogo, sem nada concorrente nesse momento); se ainda não tiver sido concedida por essa
 * via, este aviso fica por agendar, sem incomodar — reagenda-se sozinho na próxima mudança do
 * relógio, já sem risco de concorrência.
 */
export async function agendarAvisoResultado(jogoId: string, numero: string, momento: MomentoAvisoResultado, instanteIso: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  if (new Date(instanteIso).getTime() <= Date.now()) return

  const estado = await LocalNotifications.checkPermissions()
  const permitido = estado.display === 'granted'
  if (!permitido) return

  await LocalNotifications.createChannel({
    id: ID_CANAL_RESULTADO,
    name: 'Resultado no Matchcenter',
    description: 'Aviso para enviar a mensagem de resultado (intervalo/final) no Matchcenter.',
    importance: 4,
  })
  const texto = TEXTOS_AVISO_RESULTADO[momento]
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAvisoResultado(jogoId, momento),
        channelId: ID_CANAL_RESULTADO,
        title: texto.titulo,
        body: texto.corpo(numero),
        schedule: { at: new Date(instanteIso), allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAvisoResultado(jogoId: string, momento: MomentoAvisoResultado): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAvisoResultado(jogoId, momento) }] })
}

const ID_CANAL_INTERVALO = 'intervalo-excedido'

function idAvisoIntervaloExcedido(jogoId: string): number {
  return idEstavel(`${jogoId}:intervalo-excedido`)
}

/**
 * Agenda o aviso de que um período de intervalo (`SegmentoJogo.intervalo`, ex.: o intervalo entre
 * partes) já ultrapassou a duração regulamentar — só um aviso, nunca pára nem interrompe o
 * relógio (o delegado continua a ver quantos minutos passou do previsto, pedido explícito:
 * "deve continuar a contar para que eu consiga saber quantos minutos excedeu"). Mesmo padrão de
 * `agendarAvisoResultado`: instante absoluto já calculado (`instanteTempoLimite`), nunca se já
 * tiver passado; reagendável em segurança (mesmo id substitui, nunca duplica).
 */
export async function agendarAvisoIntervaloExcedido(
  jogoId: string,
  numero: string,
  etiquetaPeriodo: string,
  instanteIso: string,
): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  if (new Date(instanteIso).getTime() <= Date.now()) return

  const estado = await LocalNotifications.checkPermissions()
  if (estado.display !== 'granted') return

  await LocalNotifications.createChannel({
    id: ID_CANAL_INTERVALO,
    name: 'Intervalo excedido',
    description: 'Aviso quando um intervalo ultrapassa a duração prevista.',
    importance: 4,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAvisoIntervaloExcedido(jogoId),
        channelId: ID_CANAL_INTERVALO,
        title: `${etiquetaPeriodo} a exceder o tempo previsto`,
        body: `Jogo Nº ${numero} — o ${etiquetaPeriodo.toLowerCase()} já ultrapassou a duração prevista.`,
        schedule: { at: new Date(instanteIso), allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAvisoIntervaloExcedido(jogoId: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAvisoIntervaloExcedido(jogoId) }] })
}

const ID_CANAL_LINEUP = 'lineup-pendente'

function idAvisoLineupPendente(jogoId: string): number {
  return idEstavel(`${jogoId}:lineup-pendente`)
}

/**
 * Agenda o aviso de "pedir e enviar lineups" ainda por fazer, 1h10 antes da hora do jogo — pedido
 * do utilizador. Mesmo padrão de `agendarAvisoResultado`: instante absoluto, nunca se já tiver
 * passado; reagendável em segurança. Chamado uma vez, ao criar o jogo (`criarJogo`) — cancelado
 * assim que o procedimento for respondido (`sincronizarAvisosProcedimento`,
 * `adapters/storage/valoresCampos.ts`), para nunca lembrar algo já feito.
 */
export async function agendarAvisoLineupPendente(jogoId: string, numero: string, instanteIso: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  if (new Date(instanteIso).getTime() <= Date.now()) return

  const estado = await LocalNotifications.checkPermissions()
  if (estado.display !== 'granted') return

  await LocalNotifications.createChannel({
    id: ID_CANAL_LINEUP,
    name: 'Lineups pendentes',
    description: 'Aviso quando faltar pouco para o jogo e os lineups ainda não tiverem sido pedidos/enviados.',
    importance: 4,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAvisoLineupPendente(jogoId),
        channelId: ID_CANAL_LINEUP,
        title: 'Lineups por pedir/enviar',
        body: `Jogo Nº ${numero} — faltam 70 minutos e ainda não pediste/enviaste os lineups.`,
        schedule: { at: new Date(instanteIso), allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAvisoLineupPendente(jogoId: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAvisoLineupPendente(jogoId) }] })
}

const ID_CANAL_ASSISTENCIA = 'assistencia-pendente'

function idAvisoAssistenciaPendente(jogoId: string): number {
  return idEstavel(`${jogoId}:assistencia-pendente`)
}

/**
 * Agenda o aviso de "números da assistência" ainda por pedir, ao minuto 60 acumulado do jogo
 * (`instanteMinutoAcumulado`, `domain/relogio.ts`) — pedido do utilizador. Mesmo padrão dos
 * outros avisos do relógio: instante absoluto, reagendado a cada mudança de período/relógio
 * (`reagendarAvisosRelogio`, `adapters/storage/jogos.ts`), cancelado assim que respondido
 * (`sincronizarAvisosProcedimento`, `adapters/storage/valoresCampos.ts`).
 */
export async function agendarAvisoAssistenciaPendente(jogoId: string, numero: string, instanteIso: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  if (new Date(instanteIso).getTime() <= Date.now()) return

  const estado = await LocalNotifications.checkPermissions()
  if (estado.display !== 'granted') return

  await LocalNotifications.createChannel({
    id: ID_CANAL_ASSISTENCIA,
    name: 'Assistência pendente',
    description: 'Aviso ao minuto 60 do jogo se os números da assistência ainda não tiverem sido pedidos.',
    importance: 4,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAvisoAssistenciaPendente(jogoId),
        channelId: ID_CANAL_ASSISTENCIA,
        title: 'Números da assistência por pedir',
        body: `Jogo Nº ${numero} — ainda não pediste os números da assistência.`,
        schedule: { at: new Date(instanteIso), allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAvisoAssistenciaPendente(jogoId: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAvisoAssistenciaPendente(jogoId) }] })
}

const ID_CANAL_LINEUP_FINAL = 'lineup-final-matchcenter-pendente'

function idAvisoLineupFinalPendente(jogoId: string): number {
  return idEstavel(`${jogoId}:lineup-final-matchcenter-pendente`)
}

/**
 * Agenda o aviso de "enviar mensagem no Matchcenter de envio de lineup final" ainda por fazer,
 * `MINUTOS_AVISO_LINEUP_FINAL` depois de responder a "Fazer e enviar lineup final" — pedido do
 * utilizador. Mesmo padrão de `agendarAvisoResultado`/`agendarAvisoAssistenciaPendente`: instante
 * absoluto já calculado, nunca se já tiver passado; reagendável em segurança (mesmo id substitui,
 * nunca duplica); cancelado assim que respondido (`sincronizarAvisosProcedimento`,
 * `adapters/storage/valoresCampos.ts`).
 */
export async function agendarAvisoLineupFinalPendente(jogoId: string, numero: string, instanteIso: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  if (new Date(instanteIso).getTime() <= Date.now()) return

  const estado = await LocalNotifications.checkPermissions()
  if (estado.display !== 'granted') return

  await LocalNotifications.createChannel({
    id: ID_CANAL_LINEUP_FINAL,
    name: 'Lineup final por enviar no Matchcenter',
    description: 'Aviso depois de "Fazer e enviar lineup final" se a mensagem no Matchcenter ainda não tiver sido enviada.',
    importance: 4,
  })
  await LocalNotifications.schedule({
    notifications: [
      {
        id: idAvisoLineupFinalPendente(jogoId),
        channelId: ID_CANAL_LINEUP_FINAL,
        title: 'Lineup final por enviar no Matchcenter',
        body: `Jogo Nº ${numero} — ainda não enviaste a mensagem de envio do lineup final no Matchcenter.`,
        schedule: { at: new Date(instanteIso), allowWhileIdle: true },
      },
    ],
  })
}

export async function cancelarAvisoLineupFinalPendente(jogoId: string): Promise<void> {
  if (!notificacoesJogoDisponiveis()) return
  await LocalNotifications.cancel({ notifications: [{ id: idAvisoLineupFinalPendente(jogoId) }] })
}
