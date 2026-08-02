import { db } from './db'
import type { Condicao } from '@/domain/condicao'

export async function guardarCondicoes(condicoes: Condicao[]): Promise<void> {
  await db.condicoes.bulkPut(condicoes)
}
