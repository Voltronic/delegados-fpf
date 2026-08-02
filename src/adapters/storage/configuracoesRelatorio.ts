import { db } from './db'
import type { FraseModelo, Fragmento } from '@/domain/fraseModelo'

export async function atualizarFrasesEFragmentos(
  id: string,
  frasesModelo: FraseModelo[],
  fragmentos: Fragmento[],
): Promise<void> {
  await db.configuracoesRelatorio.update(id, { frasesModelo, fragmentos })
}
