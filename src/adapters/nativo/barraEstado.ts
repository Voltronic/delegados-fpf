import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

/**
 * Barra de estado a condizer com o tema (Material 3): fundo claro,
 * ícones escuros, sem sobrepor o conteúdo — o layout usa
 * env(safe-area-inset-top) para nunca ficar por baixo dela.
 */
export async function configurarBarraEstado(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return

  await StatusBar.setOverlaysWebView({ overlay: false })
  await StatusBar.setStyle({ style: Style.Light })
  await StatusBar.setBackgroundColor({ color: '#f9f8f8' })
}
