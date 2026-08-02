import { db } from './db'
import type { Campo } from '@/domain/campo'

export async function criarCampo(dados: Omit<Campo, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  await db.campos.add({ id, ...dados })
  return id
}

export async function atualizarCampo(id: string, dados: Omit<Campo, 'id'>): Promise<void> {
  await db.campos.update(id, dados)
}
