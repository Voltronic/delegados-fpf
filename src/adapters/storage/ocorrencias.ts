import { db } from './db'

export async function adicionarOcorrencia(jogoId: string, descricao: string, tempo: string, periodo: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.ocorrencias.add({ id, jogoId, descricao, tempo, periodo, seccaoRelatorio: '', fotos: [] })
  return id
}

export async function definirFotosOcorrencia(id: string, fotos: string[]): Promise<void> {
  await db.ocorrencias.update(id, { fotos })
}

export async function eliminarOcorrencia(id: string): Promise<void> {
  await db.ocorrencias.delete(id)
}
