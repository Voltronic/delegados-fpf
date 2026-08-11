import { db } from './db'
import { moverDocumentoOrdem, ordenarDocumentos } from '@/domain/documento'

export async function adicionarDocumento(etiqueta: string, ficheiro: Blob): Promise<string> {
  const id = crypto.randomUUID()
  await db.documentos.add({ id, etiqueta, ficheiro, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarDocumento(id: string): Promise<void> {
  await db.documentos.delete(id)
}

/** Move um documento uma posição na lista "Documentos" — sem efeito se já estiver no topo/fundo. */
export async function moverDocumento(documentoId: string, direcao: 'cima' | 'baixo'): Promise<void> {
  const documentos = await db.documentos.toArray()
  const novaOrdem = moverDocumentoOrdem(ordenarDocumentos(documentos), documentoId, direcao)
  if (!novaOrdem) return
  await Promise.all(novaOrdem.map((d) => db.documentos.update(d.id, { ordem: d.ordem })))
}
