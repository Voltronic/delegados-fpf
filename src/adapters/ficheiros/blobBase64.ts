/** Conversão partilhada por `download.ts` e `dfpf.ts` — sempre que um `Blob` precisa de viajar dentro de texto (ficheiro `.dfpf`, escrita em disco via `Filesystem`). */
export function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onloadend = () => resolve((leitor.result as string).split(',')[1] ?? '')
    leitor.onerror = () => reject(leitor.error ?? new Error('Falha ao ler o ficheiro'))
    leitor.readAsDataURL(blob)
  })
}

export function base64ParaBlob(base64: string, tipo: string): Blob {
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Blob([bytes], { type: tipo })
}
