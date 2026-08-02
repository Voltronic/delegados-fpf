import { db } from './db'
import type { Competicao } from '@/domain/competicao'

export async function criarCompeticao(dados: Omit<Competicao, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  await db.competicoes.add({ id, ...dados })
  return id
}

export async function atualizarCompeticao(id: string, dados: Omit<Competicao, 'id'>): Promise<void> {
  await db.competicoes.update(id, dados)
}
