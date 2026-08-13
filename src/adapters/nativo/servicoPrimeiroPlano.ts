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

// `ForegroundServicePlugin.startForegroundService` (nativo) para sempre qualquer instância
// anterior antes de arrancar, mesmo que a "anterior" seja esta mesma app noutro jogo ou o mesmo
// jogo remontado sem o processo ter morrido (ex.: voltar à lista e reabrir o jogo) — só há um
// serviço/notificação (`ID_NOTIFICACAO` fixo), nunca um por jogo. Esse ciclo parar-arrancar é o
// que dispara `ForegroundServiceDidNotStartInTimeException` no Android 12+ (ponto 112). Em vez de
// arriscar isso sempre que este ecrã monta com um jogo já iniciado, só a primeira chamada REAL
// desta app aberta é que arranca o serviço a sério — todas as seguintes (reabrir o mesmo jogo,
// trocar de jogo) só atualizam a notificação já ativa, que nunca passa por stop+start.
let servicoArrancadoNestaSessao = false
// Guarda a promessa do arranque em curso — sem isto, duas chamadas próximas no tempo (ex.: trocar
// de separador logo a seguir a "Iniciar jogo", antes da 1.ª chamada terminar) liam as duas
// `servicoArrancadoNestaSessao` ainda a `false` (só passa a `true` depois do `await` terminar) e
// arrancavam o serviço nativo em simultâneo — o mesmo crash que isto tudo tenta evitar. Testado ao
// vivo, reportado como "às vezes rebenta ao arrancar o tempo".
//
// Ponto seguinte, mesmo sintoma ("carrego em Iniciar jogo, a app rebenta" / "volto a abrir e
// rebenta logo"): `EcraModoJogo.tsx` tinha DOIS efeitos a chamar isto — um a arrancar o serviço
// (`iniciarServicoPrimeiroPlano`), outro a atualizar a notificação a cada segundo do relógio
// (`atualizarServicoPrimeiroPlano`, DIRETO, sem passar por aqui). No mesmo render em que o jogo
// fica "em curso", os dois efeitos disparam juntos — nada garantia que o de arrancar terminasse
// primeiro, por isso o de atualizar podia chamar `ForegroundService.updateForegroundService` para
// um serviço que ainda não tinha arrancado (nem sequer com a permissão de notificações pedida
// ainda), o que rebenta nativamente (não é um erro JS apanhável por `.catch`). Corrigido: a
// permissão E o arranque ficam sempre dentro desta mesma secção crítica (`arranquePendente`) — só
// UMA função, `iniciarServicoPrimeiroPlano`, chamada por QUALQUER sítio que precise do serviço "já
// a funcionar com este minuto", nunca `atualizarServicoPrimeiroPlano` chamada à parte.
let arranquePendente: Promise<void> | null = null

export async function iniciarServicoPrimeiroPlano(minutoTexto: string): Promise<void> {
  if (servicoArrancadoNestaSessao) {
    await atualizarServicoPrimeiroPlano(minutoTexto)
    return
  }
  if (arranquePendente) {
    await arranquePendente
    if (servicoArrancadoNestaSessao) await atualizarServicoPrimeiroPlano(minutoTexto)
    return
  }

  arranquePendente = (async () => {
    const permitido = await garantirPermissaoNotificacoes()
    if (!permitido) return // sem permissão: `servicoArrancadoNestaSessao` fica false, a próxima chamada tenta outra vez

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
    servicoArrancadoNestaSessao = true
  })()

  try {
    await arranquePendente
  } finally {
    arranquePendente = null
  }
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
