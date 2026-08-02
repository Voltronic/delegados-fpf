export function minutoDecorrido(inicioMs: number, agoraMs: number): number {
  return Math.max(0, Math.floor((agoraMs - inicioMs) / 60000))
}

export function formatarMinuto(minutos: number): string {
  return `${minutos}'`
}
