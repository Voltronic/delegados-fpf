import { db } from './db'
import type { ValorCampo } from '@/domain/campo'

/** Toda a ficha de uma Equipa (clube+competição) — usada tanto pelo editor (`EditorPerfilEquipa.tsx`) como para calcular sugestões ao criar um jogo novo (`valoresSugeridosParaJogo`). */
export async function obterPerfilEquipa(equipaId: string) {
  return db.valoresPerfilEquipa.where('equipaId').equals(equipaId).toArray()
}

/** Upsert por `[equipaId+campoId]` — cada campo tem sempre uma linha só por equipa, nunca duplicada. `valor: null` apaga a linha (limpar um campo já preenchido na ficha, não faz sentido guardar um "vazio"). */
export async function definirValorPerfilEquipa(
  equipaId: string,
  campoId: string,
  valor: ValorCampo['valor'],
  nome?: string,
): Promise<void> {
  const existente = await db.valoresPerfilEquipa.where({ equipaId, campoId }).first()

  if (valor === null) {
    if (existente) await db.valoresPerfilEquipa.delete(existente.id)
    return
  }

  if (existente) {
    await db.valoresPerfilEquipa.update(existente.id, { valor, nome })
  } else {
    await db.valoresPerfilEquipa.add({ id: crypto.randomUUID(), equipaId, campoId, valor, nome })
  }
}
