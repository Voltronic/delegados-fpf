import { db } from './db'
import { atribuirOrdemSequencialDebriefing, idEstadoItemDebriefing } from '@/domain/debriefing'

export async function adicionarTemaDebriefing(jogoId: string, texto: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.temasDebriefing.add({ id, jogoId, texto, criadoEm: new Date().toISOString() })
  return id
}

export async function eliminarTemaDebriefing(id: string): Promise<void> {
  await db.temasDebriefing.delete(id)
}

/** Esconde um item automático da lista do Debriefing — não apaga nenhum dado de origem (RegistoBoj, Verificação, ...), só deixa de aparecer aqui. Por isso, ao contrário de `eliminarTemaDebriefing`, não é "eliminação de dados persistidos" (regra 7 do `CLAUDE.md`) e não exige confirmação. */
export async function ocultarItemDebriefing(jogoId: string, itemId: string): Promise<void> {
  const id = idEstadoItemDebriefing(jogoId, itemId)
  const atual = await db.estadoItensDebriefing.get(id)
  await db.estadoItensDebriefing.put({ ...atual, id, jogoId, itemId, oculto: true })
}

/** Marca/desmarca um item (automático ou manual) como já falado no "Modo reunião". */
export async function definirFaladoItemDebriefing(jogoId: string, itemId: string, falado: boolean): Promise<void> {
  const id = idEstadoItemDebriefing(jogoId, itemId)
  const atual = await db.estadoItensDebriefing.get(id)
  await db.estadoItensDebriefing.put({ ...atual, id, jogoId, itemId, falado })
}

/** Grava a nova ordem de uma lista do Debriefing (Ocorrências ou Problemas, cada uma reordenada à parte) depois de um arrasto — `itemIdsNaOrdemFinal` já é a lista completa dessa lista, na ordem final pretendida (mesmo padrão de `reordenarDocumentos`, `adapters/storage/documentos.ts`). */
export async function reordenarItensDebriefing(jogoId: string, itemIdsNaOrdemFinal: string[]): Promise<void> {
  const novaOrdem = atribuirOrdemSequencialDebriefing(itemIdsNaOrdemFinal)
  await Promise.all(
    novaOrdem.map(async ({ itemId, ordem }) => {
      const id = idEstadoItemDebriefing(jogoId, itemId)
      const atual = await db.estadoItensDebriefing.get(id)
      await db.estadoItensDebriefing.put({ ...atual, id, jogoId, itemId, ordem })
    }),
  )
}
