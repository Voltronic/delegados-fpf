import { db } from './db'
import type { Foto } from '@/domain/jogo'

export async function guardarFoto(jogoId: string, blob: Blob): Promise<Foto> {
  const existentes = await db.fotos.where('jogoId').equals(jogoId).toArray()
  const proximoNumero = existentes.reduce((max, f) => Math.max(max, f.numero), 0) + 1

  const foto: Foto = {
    id: crypto.randomUUID(),
    jogoId,
    numero: proximoNumero,
    blob,
    criadaEm: new Date().toISOString(),
  }
  await db.fotos.add(foto)
  return foto
}

export async function eliminarFoto(fotoId: string): Promise<void> {
  await db.fotos.delete(fotoId)
}
