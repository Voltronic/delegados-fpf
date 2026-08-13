import { db } from './db'
import type { DesfechoPontoValidar } from '@/domain/jogo'

export async function adicionarContextoNuvem(jogoId: string, descricao: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.contextoNuvem.add({ id, jogoId, descricao })
  return id
}

export async function definirDesfechoContextoNuvem(id: string, desfecho: DesfechoPontoValidar): Promise<void> {
  await db.contextoNuvem.update(id, { desfecho })
}

/** Apaga a entrada E os anexos ligados a ela (`Anexo.contextoNuvemId`) — regra 7 do `CLAUDE.md`, nunca deixar Blobs órfãos. */
export async function eliminarContextoNuvem(id: string): Promise<void> {
  await db.transaction('rw', [db.anexos, db.contextoNuvem], async () => {
    await db.anexos.where('contextoNuvemId').equals(id).delete()
    await db.contextoNuvem.delete(id)
  })
}
