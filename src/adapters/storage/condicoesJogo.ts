import { db } from './db'
import type { EstadoCondicaoJogo } from '@/domain/jogo'

export async function definirEstadoCondicao(
  jogoId: string,
  condicaoId: string,
  estado: EstadoCondicaoJogo,
  equipa?: 'visitada' | 'visitante',
): Promise<void> {
  const candidatos = await db.condicoesJogo.where('[jogoId+condicaoId]').equals([jogoId, condicaoId]).toArray()
  const existente = candidatos.find((c) => c.equipa === equipa)
  if (existente) {
    await db.condicoesJogo.update(existente.id, { estado })
    return
  }
  await db.condicoesJogo.add({ id: crypto.randomUUID(), jogoId, condicaoId, estado, equipa })
}

export async function definirNomesCondicao(jogoId: string, condicaoId: string, nomes: string[]): Promise<void> {
  const candidatos = await db.condicoesJogo.where('[jogoId+condicaoId]').equals([jogoId, condicaoId]).toArray()
  const existente = candidatos.find((c) => c.equipa === undefined)
  if (existente) {
    await db.condicoesJogo.update(existente.id, { nomes })
    return
  }
  await db.condicoesJogo.add({ id: crypto.randomUUID(), jogoId, condicaoId, estado: 'sim', nomes })
}
