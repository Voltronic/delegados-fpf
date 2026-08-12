/** Copia texto para a área de transferência — só `navigator.clipboard`, sem serviço nenhum por trás (regra: custo zero, tudo no dispositivo). */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    return false
  }
}
