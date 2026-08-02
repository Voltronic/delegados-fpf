import { db } from './db'
import type { EstadoVerificacao } from '@/domain/jogo'

export async function definirEstadoVerificacao(
  jogoId: string,
  item: string,
  estado: EstadoVerificacao,
): Promise<void> {
  const existente = await db.verificacoes.where({ jogoId, item }).first()
  if (existente) {
    await db.verificacoes.update(existente.id, { estado })
    return
  }
  await db.verificacoes.add({ id: crypto.randomUUID(), jogoId, item, estado, fotos: [] })
}

export async function definirNotaVerificacao(jogoId: string, item: string, nota: string): Promise<void> {
  const existente = await db.verificacoes.where({ jogoId, item }).first()
  if (existente) {
    await db.verificacoes.update(existente.id, { nota })
    return
  }
  await db.verificacoes.add({ id: crypto.randomUUID(), jogoId, item, estado: 'na', nota, fotos: [] })
}

export async function definirFotosVerificacao(verificacaoId: string, fotos: string[]): Promise<void> {
  await db.verificacoes.update(verificacaoId, { fotos })
}
