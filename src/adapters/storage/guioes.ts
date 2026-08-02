import { db } from './db'
import type { Guiao } from '@/domain/guiao'

export async function duplicarGuiao(guiaoId: string, novoNome: string): Promise<string> {
  const original = await db.guioes.get(guiaoId)
  if (!original) throw new Error('Guião não encontrado')

  const copia: Guiao = { ...structuredClone(original), id: crypto.randomUUID(), nome: novoNome }
  await db.guioes.add(copia)
  return copia.id
}

export async function atualizarGuiao(id: string, dados: Omit<Guiao, 'id' | 'desportoId'>): Promise<void> {
  await db.guioes.update(id, dados)
}
