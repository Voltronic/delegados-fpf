import { db } from './db'
import type { Desporto } from '@/domain/desporto'

export async function criarDesporto(dados: Omit<Desporto, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  await db.desportos.add({ id, ...dados })
  return id
}

export async function atualizarDesporto(id: string, dados: Omit<Desporto, 'id'>): Promise<void> {
  await db.desportos.update(id, dados)
}
