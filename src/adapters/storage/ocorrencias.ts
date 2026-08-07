import { db } from './db'

export async function adicionarOcorrencia(jogoId: string, descricao: string, tempo: string, periodo: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.ocorrencias.add({ id, jogoId, descricao, tempo, periodo, seccaoRelatorio: '', fotos: [] })
  return id
}

export async function definirFotosOcorrencia(id: string, fotos: string[]): Promise<void> {
  await db.ocorrencias.update(id, { fotos })
}

/** Elimina também as fotos anexadas ao registo — sem isto ficavam órfãs em `db.fotos`, sem nada a referenciá-las. */
export async function eliminarOcorrencia(id: string): Promise<void> {
  await db.transaction('rw', [db.ocorrencias, db.fotos], async () => {
    const ocorrencia = await db.ocorrencias.get(id)
    if (ocorrencia && ocorrencia.fotos.length > 0) await db.fotos.bulkDelete(ocorrencia.fotos)
    await db.ocorrencias.delete(id)
  })
}
