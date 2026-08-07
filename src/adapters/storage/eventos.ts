import { db } from './db'
import type { Evento } from '@/domain/jogo'

/** Regista logo, sem número de atleta nem detalhe — "registar primeiro, detalhar depois" (PLANO.md secção 5). */
export async function registarEvento(
  jogoId: string,
  tempo: string,
  periodo: string,
  tipo: string,
  equipa: 'visitada' | 'visitante',
): Promise<string> {
  const id = crypto.randomUUID()
  await db.eventos.add({ id, jogoId, tempo, periodo, tipo, equipa, criadoEm: new Date().toISOString() })
  return id
}

export async function atualizarEvento(
  id: string,
  alteracao: Partial<Pick<Evento, 'tempo' | 'periodo' | 'tipo' | 'equipa' | 'numeroAtleta' | 'numeroAtletaEntra' | 'detalhe'>>,
): Promise<void> {
  await db.eventos.update(id, alteracao)
}

export async function eliminarEvento(id: string): Promise<void> {
  await db.eventos.delete(id)
}
