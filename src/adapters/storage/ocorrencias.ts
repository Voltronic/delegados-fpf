import { db } from './db'

/** Cria um registo em branco — "registar primeiro, detalhar depois" (regra 2, persistência imediata): a primeira interação na composição (tempo, equipa ou uma foto) já cria isto, o texto é só mais um campo a preencher a seguir, nunca a única coisa que decide se existe registo. */
export async function criarOcorrencia(jogoId: string): Promise<string> {
  const id = crypto.randomUUID()
  await db.ocorrencias.add({ id, jogoId, descricao: '', tempo: '', periodo: '', seccaoRelatorio: '', fotos: [], criadoEm: new Date().toISOString() })
  return id
}

/** Só usado com `momento === 'jogo'` — `tempo`/`periodo` ficam vazios para "pre"/"pos", que não têm relógio nenhum a marcar. */
export async function definirTempoOcorrencia(
  id: string,
  momento: 'pre' | 'jogo' | 'pos',
  tempo: string,
  periodo: string,
): Promise<void> {
  await db.ocorrencias.update(id, momento === 'jogo' ? { momento, tempo, periodo } : { momento, tempo: '', periodo: '' })
}

/** `undefined` limpa a equipa — os botões são um alternador, não obrigam a escolher nenhuma das duas. */
export async function definirEquipaOcorrencia(id: string, equipa: 'visitada' | 'visitante' | undefined): Promise<void> {
  await db.ocorrencias.update(id, { equipa })
}

export async function definirDescricaoOcorrencia(id: string, descricao: string): Promise<void> {
  await db.ocorrencias.update(id, { descricao })
}

export async function definirFotosOcorrencia(id: string, fotos: string[]): Promise<void> {
  await db.ocorrencias.update(id, { fotos })
}

/** Elimina também as fotos anexadas ao registo — sem isto ficavam órfãs em `db.fotos`, sem nada a referenciá-las. */
export async function eliminarOcorrencia(id: string): Promise<void> {
  await db.transaction('rw', [db.ocorrencias, db.fotos], async () => {
    const ocorrencia = await db.ocorrencias.get(id)
    if (ocorrencia && ocorrencia.fotos.length > 0) await db.fotos.bulkDelete(ocorrencia.fotos)
    await db.ocorrencias.delete(id)
  })
}
