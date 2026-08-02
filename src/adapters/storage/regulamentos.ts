import { db } from './db'

export async function substituirRegulamento(competicaoId: string, versao: string, ficheiro: Blob): Promise<void> {
  await db.transaction('rw', [db.regulamentos, db.competicoes], async () => {
    const anterior = await db.regulamentos.where('competicaoId').equals(competicaoId).first()
    if (anterior) await db.regulamentos.delete(anterior.id)

    const id = crypto.randomUUID()
    await db.regulamentos.add({ id, competicaoId, versao: versao || undefined, ficheiro, criadoEm: new Date().toISOString() })
    await db.competicoes.update(competicaoId, { regulamentoId: id })
  })
}
