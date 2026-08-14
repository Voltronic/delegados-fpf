import { db } from './db'
import { proximoNumeroAnexo } from '@/domain/jogo'

/** Etiqueta "Anexo N" para o próximo anexo automático (Contexto da nuvem, Validações) — única em todo o jogo, nunca só dentro da entrada, ver `proximoNumeroAnexo`. */
export async function etiquetaProximoAnexo(jogoId: string): Promise<string> {
  const etiquetas = (await db.anexos.where('jogoId').equals(jogoId).toArray()).map((a) => a.etiqueta)
  return `Anexo ${proximoNumeroAnexo(etiquetas)}`
}

export async function adicionarAnexo(
  jogoId: string,
  etiqueta: string,
  ficheiro: Blob,
  campoId?: string,
  contextoNuvemId?: string,
  pontoValidarId?: string,
): Promise<string> {
  const id = crypto.randomUUID()
  await db.anexos.add({ id, jogoId, etiqueta, ficheiro, campoId, contextoNuvemId, pontoValidarId, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarAnexo(id: string): Promise<void> {
  await db.anexos.delete(id)
}
