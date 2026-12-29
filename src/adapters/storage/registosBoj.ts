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
  seccaoId?: string,
): Promise<string> {
  const id = crypto.randomUUID()
  await db.registosBoj.add({ id, jogoId, descricao, anomalia, momento: paraMomento(fase), fotos: [], ...(seccaoId ? { seccaoId } : {}) })
  return id
}

export async function definirAnomaliaRegistoBoj(id: string, anomalia: boolean): Promise<void> {
  await db.registosBoj.update(id, { anomalia })
}

/** `undefined` remove a atribuição a um bloco — volta a ficar só disponível para inserir à mão. */
export async function definirSeccaoRegistoBoj(id: string, seccaoId: string | undefined): Promise<void> {
  await db.registosBoj.update(id, { seccaoId })
}

export async function definirFotosRegistoBoj(id: string, fotos: string[]): Promise<void> {
  await db.registosBoj.update(id, { fotos })
}

/** Elimina também as fotos anexadas ao registo — sem isto ficavam órfãs em `db.fotos`, sem nada a referenciá-las. */
export async function eliminarRegistoBoj(id: string): Promise<void> {
  await db.transaction('rw', [db.registosBoj, db.fotos], async () => {
    const registo = await db.registosBoj.get(id)
    if (registo && registo.fotos.length > 0) await db.fotos.bulkDelete(registo.fotos)
    await db.registosBoj.delete(id)
  })
}
