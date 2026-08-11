import { db } from './db'
import { moverAnexoOrdem, ordenarAnexos } from '@/domain/jogo'

export async function adicionarAnexo(jogoId: string, etiqueta: string, ficheiro: Blob, campoId?: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.anexos.add({ id, jogoId, etiqueta, ficheiro, campoId, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarAnexo(id: string): Promise<void> {
  await db.anexos.delete(id)
}

/** Move um documento uma posição na lista de "Documentos do jogo" — sem efeito se já estiver no topo/fundo. */
export async function moverAnexo(jogoId: string, anexoId: string, direcao: 'cima' | 'baixo'): Promise<void> {
  const anexos = await db.anexos.where('jogoId').equals(jogoId).toArray()
  const novaOrdem = moverAnexoOrdem(ordenarAnexos(anexos), anexoId, direcao)
  if (!novaOrdem) return
  await Promise.all(novaOrdem.map((a) => db.anexos.update(a.id, { ordem: a.ordem })))
}
