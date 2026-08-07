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

/** Um `id` de notificação Android é um int32 — deriva-se um valor estável a partir do `jogoId` (UUID) para poder agendar/cancelar sempre a mesma notificação sem guardar o id à parte. */
function idAlertaReuniao(jogoId: string): number {
  let hash = 0
  for (let i = 0; i < jogoId.length; i++) {
    hash = (hash * 31 + jogoId.charCodeAt(i)) | 0
  }
  return Math.abs(hash) || 1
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
