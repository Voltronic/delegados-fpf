import { db } from './db'
import { eliminarJogo } from './jogos'
import type { Competicao } from '@/domain/competicao'

export async function criarCompeticao(dados: Omit<Competicao, 'id'>): Promise<string> {
  const id = crypto.randomUUID()
  await db.competicoes.add({ id, ...dados })
  return id
}

export async function atualizarCompeticao(id: string, dados: Omit<Competicao, 'id'>): Promise<void> {
  await db.competicoes.update(id, dados)
}

export interface ResumoEliminacaoCompeticao {
  jogos: number
  equipas: number
  temRegulamento: boolean
}

/** O que `eliminarCompeticao` vai apagar, para o diálogo de confirmação dizer a verdade. */
export async function resumirEliminacaoCompeticao(id: string): Promise<ResumoEliminacaoCompeticao> {
  const [jogos, equipas, regulamentos] = await Promise.all([
    db.jogos.where('competicaoId').equals(id).count(),
    db.equipas.where('competicaoId').equals(id).count(),
    db.regulamentos.where('competicaoId').equals(id).count(),
  ])
  return { jogos, equipas, temRegulamento: regulamentos > 0 }
}

/**
 * Elimina a competição e tudo o que depende dela: os jogos (com eventos, ocorrências, relatórios,
 * fotos, anexos, etc., via `eliminarJogo`), as equipas (clube+competição) e a ficha reutilizável
 * de cada uma (valores e linha de publicidade), e o regulamento (PDF). Os clubes ficam — um clube
 * existe independentemente da competição e pode ter equipas noutras. A competição é a última a
 * ser apagada: se algo falhar a meio, ainda aparece na lista e a eliminação pode ser repetida.
 * Regista o `id` em `competicoesEliminadas` para o seed não a voltar a criar no arranque seguinte.
 */
export async function eliminarCompeticao(id: string): Promise<void> {
  const jogoIds = (await db.jogos.where('competicaoId').equals(id).primaryKeys()) as string[]
  for (const jogoId of jogoIds) await eliminarJogo(jogoId)

  await db.transaction(
    'rw',
    [
      db.competicoes,
      db.competicoesEliminadas,
      db.equipas,
      db.valoresPerfilEquipa,
      db.linhaPublicidadeEquipa,
      db.regulamentos,
    ],
    async () => {
      const equipaIds = (await db.equipas.where('competicaoId').equals(id).primaryKeys()) as string[]
      await db.valoresPerfilEquipa.where('equipaId').anyOf(equipaIds).delete()
      await db.linhaPublicidadeEquipa.where('equipaId').anyOf(equipaIds).delete()
      await db.equipas.where('competicaoId').equals(id).delete()
      await db.regulamentos.where('competicaoId').equals(id).delete()
      await db.competicoesEliminadas.put({ id, eliminadaEm: new Date().toISOString() })
      await db.competicoes.delete(id)
    },
  )
}
