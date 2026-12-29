import { db } from './db'
import type { EstadoCondicaoJogo } from '@/domain/jogo'

/**
 * `confirmado` por omissão `true` — cobre a resposta manual normal (Preparar/"Condições desta
 * reunião"). Só `criarJogo` chama isto com `confirmado: false`, para a sugestão de `mvpPadrao` da
 * competição nascer por confirmar (ver `domain/condicaoJogo.ts`, `avaliarCondicao` ignora-a até lá).
 */
export async function definirEstadoCondicao(
  jogoId: string,
  condicaoId: string,
  estado: EstadoCondicaoJogo,
  equipa?: 'visitada' | 'visitante',
  confirmado = true,
): Promise<void> {
  const candidatos = await db.condicoesJogo.where('[jogoId+condicaoId]').equals([jogoId, condicaoId]).toArray()
  const existente = candidatos.find((c) => c.equipa === equipa)
  if (existente) {
    await db.condicoesJogo.update(existente.id, { estado, confirmado })
    return
  }
  await db.condicoesJogo.add({ id: crypto.randomUUID(), jogoId, condicaoId, estado, equipa, confirmado })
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

/** Como `definirNomesCondicao`, mas para `Condicao.capturaTexto` (texto livre em vez de lista de nomes). */
export async function definirTextoCondicao(jogoId: string, condicaoId: string, texto: string): Promise<void> {
  const candidatos = await db.condicoesJogo.where('[jogoId+condicaoId]').equals([jogoId, condicaoId]).toArray()
  const existente = candidatos.find((c) => c.equipa === undefined)
  if (existente) {
    await db.condicoesJogo.update(existente.id, { texto })
    return
  }
  await db.condicoesJogo.add({ id: crypto.randomUUID(), jogoId, condicaoId, estado: 'sim', texto })
}
