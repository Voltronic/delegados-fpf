import { db } from './db'

export async function adicionarAnexo(
  jogoId: string,
  etiqueta: string,
  ficheiro: Blob,
  campoId?: string,
  contextoNuvemId?: string,
): Promise<string> {
  const id = crypto.randomUUID()
  await db.anexos.add({ id, jogoId, etiqueta, ficheiro, campoId, contextoNuvemId, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarAnexo(id: string): Promise<void> {
  await db.anexos.delete(id)
}
