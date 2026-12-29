import { db } from './db'
import type { DesfechoPontoValidar, OrigemPontoValidar } from '@/domain/jogo'

export async function adicionarPontoValidar(
  jogoId: string,
  descricao: string,
  origem: OrigemPontoValidar,
  seccaoId?: string,
): Promise<string> {
  const id = crypto.randomUUID()
  await db.pontosValidar.add({ id, jogoId, descricao, origem, ...(seccaoId ? { seccaoId } : {}) })
  return id
}

export async function definirDesfechoPontoValidar(id: string, desfecho: DesfechoPontoValidar): Promise<void> {
  await db.pontosValidar.update(id, { desfecho })
}

/** `undefined` remove a atribuição a um bloco — volta a entrar só pelo mecanismo automático das secções de Condições. */
export async function definirSeccaoPontoValidar(id: string, seccaoId: string | undefined): Promise<void> {
  await db.pontosValidar.update(id, { seccaoId })
}

/** Apaga a entrada E os anexos ligados a ela (`Anexo.pontoValidarId`) — regra 7 do `CLAUDE.md`, nunca deixar Blobs órfãos. */
export async function eliminarPontoValidar(id: string): Promise<void> {
  await db.transaction('rw', [db.anexos, db.pontosValidar], async () => {
    await db.anexos.where('pontoValidarId').equals(id).delete()
    await db.pontosValidar.delete(id)
  })
}

export interface SugestaoPontoValidar {
  descricao: string
  jogoOrigemId: string
  dataJogoOrigem: string
}

/** Anomalias dos dois jogos anteriores da equipa visitada — nunca pré-selecionadas. */
export async function sugerirPontosValidar(jogoAtualId: string): Promise<SugestaoPontoValidar[]> {
  const jogoAtual = await db.jogos.get(jogoAtualId)
  if (!jogoAtual) return []

  const todosJogos = await db.jogos.toArray()
  const anteriores = todosJogos
    .filter(
      (j) =>
        j.id !== jogoAtualId &&
        j.equipaVisitadaId === jogoAtual.equipaVisitadaId &&
        j.dataHora < jogoAtual.dataHora,
    )
    .sort((a, b) => b.dataHora.localeCompare(a.dataHora))
    .slice(0, 2)

  const sugestoes: SugestaoPontoValidar[] = []
  for (const jogo of anteriores) {
    const [verificacoesAnomalia, competicao] = await Promise.all([
      db.verificacoes
        .where('jogoId')
        .equals(jogo.id)
        .filter((v) => v.estado === 'anomalia')
        .toArray(),
      db.competicoes.get(jogo.competicaoId),
    ])
    const desporto = competicao && (await db.desportos.get(competicao.desportoId))

    for (const v of verificacoesAnomalia) {
      const itemInfo = desporto?.catalogoVerificacoes.find((i) => i.id === v.item)
      const etiqueta = itemInfo?.etiqueta ?? v.item
      sugestoes.push({
        descricao: v.nota ? `${etiqueta} — ${v.nota}` : etiqueta,
        jogoOrigemId: jogo.id,
        dataJogoOrigem: jogo.dataHora,
      })
    }
  }
  return sugestoes
}
