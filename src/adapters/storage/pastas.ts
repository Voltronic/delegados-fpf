import { db } from './db'

export async function criarPasta(nome: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.pastas.add({ id, nome: nome.trim(), criadoEm: new Date().toISOString() })
  return id
}

/**
 * Apaga a pasta E todos os documentos lá dentro — pedido explícito do utilizador ("apaga todos os
 * ficheiros dentro dela"), nunca só desassocia (regra 7 do `CLAUDE.md`: a confirmação já aconteceu
 * antes de chamar isto, na UI — aqui é só executar).
 */
export async function eliminarPasta(id: string): Promise<void> {
  await db.transaction('rw', [db.documentos, db.pastas], async () => {
    await db.documentos.where('pastaId').equals(id).delete()
    await db.pastas.delete(id)
  })
}
