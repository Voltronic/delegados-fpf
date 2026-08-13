import { db } from './db'
import { atribuirOrdemSequencial } from '@/domain/documento'

export async function adicionarDocumento(etiqueta: string, ficheiro: Blob): Promise<string> {
  const id = crypto.randomUUID()
  await db.documentos.add({ id, etiqueta, ficheiro, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarDocumento(id: string): Promise<void> {
  await db.documentos.delete(id)
}

/** Grava a nova ordem de "Documentos" depois de um arrasto — `idsNaOrdemFinal` já é a lista completa, na ordem final pretendida. Sempre relativa a UMA pasta (ou "Sem pasta") — nunca a lista inteira de todas as pastas juntas. */
export async function reordenarDocumentos(idsNaOrdemFinal: string[]): Promise<void> {
  const novaOrdem = atribuirOrdemSequencial(idsNaOrdemFinal.map((id) => ({ id })))
  await Promise.all(novaOrdem.map((d) => db.documentos.update(d.id, { ordem: d.ordem })))
}

/** Muda um documento de pasta (arrastar para outra secção) — `pastaId: undefined` move para "Sem pasta". A nova ordem dentro da pasta de destino é responsabilidade de `reordenarDocumentos`, chamada logo a seguir pela UI. */
export async function moverDocumentoParaPasta(id: string, pastaId: string | undefined): Promise<void> {
  await db.documentos.update(id, { pastaId })
}
