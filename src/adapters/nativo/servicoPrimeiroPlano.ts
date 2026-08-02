import { Capacitor } from '@capacitor/core'
import { ForegroundService, Importance } from '@capawesome-team/capacitor-android-foreground-service'

const ID_NOTIFICACAO = 1
const ID_CANAL = 'jogo-em-curso'

export function servicoPrimeiroPlanoDisponivel(): boolean {
  return Capacitor.getPlatform() === 'android'
}

export async function garantirPermissaoNotificacoes(): Promise<boolean> {
  const estado = await ForegroundService.checkPermissions()
  if (estado.display === 'granted') return true
  const pedido = await ForegroundService.requestPermissions()
  return pedido.display === 'granted'
}

export async function iniciarServicoPrimeiroPlano(minutoTexto: string): Promise<void> {
  await ForegroundService.createNotificationChannel({
    id: ID_CANAL,
    name: 'Jogo em curso',
    description: 'Minuto do jogo em curso, sempre visível enquanto a app regista eventos.',
    importance: Importance.Low,
  })

  await ForegroundService.startForegroundService({
    id: ID_NOTIFICACAO,
    notificationChannelId: ID_CANAL,
    title: 'Delegado FPF — jogo em curso',
    body: minutoTexto,
    smallIcon: 'ic_stat_relogio',
    silent: true,
  })
}

export async function atualizarServicoPrimeiroPlano(minutoTexto: string): Promise<void> {
  await ForegroundService.updateForegroundService({
    id: ID_NOTIFICACAO,
    notificationChannelId: ID_CANAL,
    title: 'Delegado FPF — jogo em curso',
    body: minutoTexto,
    smallIcon: 'ic_stat_relogio',
    silent: true,
  })
}

export async function pararServicoPrimeiroPlano(): Promise<void> {
  await ForegroundService.stopForegroundService()
}
