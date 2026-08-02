import { db } from './db'
import type { Fase, RegistoBoj } from '@/domain/jogo'

function paraMomento(fase: Fase): RegistoBoj['momento'] {
  if (fase === 'jogo') return 'jogo'
  if (fase === 'pos') return 'pos'
  return 'pre'
}

export async function adicionarRegistoBoj(
  jogoId: string,
  descricao: string,
  fase: Fase,
  anomalia: boolean,
): Promise<string> {
  const id = crypto.randomUUID()
  await db.registosBoj.add({ id, jogoId, descricao, anomalia, momento: paraMomento(fase), fotos: [] })
  return id
}

export async function definirAnomaliaRegistoBoj(id: string, anomalia: boolean): Promise<void> {
  await db.registosBoj.update(id, { anomalia })
}

export async function definirFotosRegistoBoj(id: string, fotos: string[]): Promise<void> {
  await db.registosBoj.update(id, { fotos })
}

export async function eliminarRegistoBoj(id: string): Promise<void> {
  await db.registosBoj.delete(id)
}
