import { db } from './db'

export async function adicionarDocumento(etiqueta: string, ficheiro: Blob): Promise<string> {
  const id = crypto.randomUUID()
  await db.documentos.add({ id, etiqueta, ficheiro, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarDocumento(id: string): Promise<void> {
  await db.documentos.delete(id)
}
