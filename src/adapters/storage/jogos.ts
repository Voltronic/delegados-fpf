import { db } from './db'
import { VERSAO_ESQUEMA_ATUAL } from '@/domain/versaoEsquema'
import { valoresIniciaisDoJogo } from '@/domain/campo'
import { faseInicialAoAbrir, segmentosJogo } from '@/domain/jogo'
import type { Fase, Jogo } from '@/domain/jogo'

async function encontrarOuCriarClube(nome: string): Promise<string> {
  const nomeNormalizado = nome.trim()
  const existente = await db.clubes.filter((c) => c.nome.toLowerCase() === nomeNormalizado.toLowerCase()).first()
  if (existente) return existente.id

  const id = crypto.randomUUID()
  await db.clubes.add({ id, nome: nomeNormalizado })
  return id
}

async function encontrarOuCriarEquipa(clubeId: string, competicaoId: string): Promise<string> {
  const existente = await db.equipas.where({ clubeId, competicaoId }).first()
  if (existente) return existente.id

  const id = crypto.randomUUID()
  await db.equipas.add({ id, clubeId, competicaoId })
  return id
}

export interface DadosNovoJogo {
  numero: string
  competicaoId: string
  jornada: string
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  dataHora: string
  estadio: string
}

export async function criarJogo(dados: DadosNovoJogo): Promise<string> {
  const competicao = await db.competicoes.get(dados.competicaoId)
  if (!competicao) throw new Error('Competição não encontrada')

  const guiaoSugerido = competicao.guiaoSugeridoId
    ? await db.guioes.get(competicao.guiaoSugeridoId)
    : await db.guioes.where('desportoId').equals(competicao.desportoId).first()
  if (!guiaoSugerido) throw new Error('Não há guião configurado para este desporto')

  const [clubeVisitadoId, clubeVisitanteId] = await Promise.all([
    encontrarOuCriarClube(dados.nomeEquipaVisitada),
    encontrarOuCriarClube(dados.nomeEquipaVisitante),
  ])
  const [equipaVisitadaId, equipaVisitanteId] = await Promise.all([
    encontrarOuCriarEquipa(clubeVisitadoId, dados.competicaoId),
    encontrarOuCriarEquipa(clubeVisitanteId, dados.competicaoId),
  ])

  const agora = new Date().toISOString()
  const jogo: Jogo = {
    id: crypto.randomUUID(),
    versaoEsquema: VERSAO_ESQUEMA_ATUAL,
    numero: dados.numero,
    competicaoId: dados.competicaoId,
    jornada: dados.jornada,
    equipaVisitadaId,
    equipaVisitanteId,
    dataHora: dados.dataHora,
    estadio: dados.estadio,
    guiaoCongelado: structuredClone(guiaoSugerido),
    fase: 'preparar',
    criadoEm: agora,
    atualizadoEm: agora,
  }

  await db.jogos.add(jogo)

  const bibliotecaCampos = await db.campos.toArray()
  const valoresIniciais = valoresIniciaisDoJogo(
    jogo.guiaoCongelado,
    {
      ...jogo,
      competicao: competicao.nome,
      jornada: dados.jornada,
      equipaVisitada: dados.nomeEquipaVisitada,
      equipaVisitante: dados.nomeEquipaVisitante,
    },
    bibliotecaCampos,
  )
  if (valoresIniciais.length > 0) {
    await db.valoresCampos.bulkAdd(
      valoresIniciais.map((v) => ({
        id: crypto.randomUUID(),
        jogoId: jogo.id,
        campoId: v.campoId,
        valor: v.valor,
        estado: 'preenchido' as const,
      })),
    )
  }

  return jogo.id
}

export async function atualizarFaseJogo(jogoId: string, fase: Fase): Promise<void> {
  await db.jogos.update(jogoId, { fase, atualizadoEm: new Date().toISOString() })
}

/** Recalcula sempre a fase de destino ao abrir um jogo a partir da lista — nunca resume "onde ficou". */
export async function definirFaseAoAbrir(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const fase = faseInicialAoAbrir(jogo, new Date().toISOString())
  if (fase === jogo.fase) return
  await db.jogos.update(jogoId, { fase, atualizadoEm: new Date().toISOString() })
}

export async function iniciarJogo(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const competicao = await db.competicoes.get(jogo.competicaoId)
  const desporto = competicao && (await db.desportos.get(competicao.desportoId))
  const primeiroSegmento = desporto && competicao ? segmentosJogo(desporto, competicao)[0] : undefined

  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, {
    iniciadoEm: agora,
    fase: 'jogo',
    periodoAtualId: primeiroSegmento?.id,
    // Arranca logo o relógio do primeiro período — sem isto, o minuto derivado ficava sem
    // timestamp de início até o delegado tocar manualmente no seletor de período.
    periodosIniciadosEm: primeiroSegmento ? { ...jogo.periodosIniciadosEm, [primeiroSegmento.id]: agora } : jogo.periodosIniciadosEm,
    atualizadoEm: agora,
  })
}

/**
 * Fim definitivo do jogo — liberta o Pós-jogo. Continua reversível (`retomarJogo`), nunca uma
 * confirmação (regra 5 do `CLAUDE.md`): a lista fechada de confirmações não inclui isto. Distinto
 * de propósito de `pausarRelogioJogo`: aqui muda-se a `fase`, ali nunca.
 */
export async function terminarJogo(jogoId: string): Promise<void> {
  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, { terminadoEm: agora, fase: 'pos', atualizadoEm: agora })
}

/** Desfaz `terminarJogo` — o relógio volta a correr a partir de onde ficou (os timestamps de `periodosIniciadosEm` nunca são tocados). */
export async function retomarJogo(jogoId: string): Promise<void> {
  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, { terminadoEm: undefined, fase: 'jogo', atualizadoEm: agora })
}

/**
 * Só para o relógio (ex.: intervalo, lesão) — nunca muda `fase` nem termina o jogo, ao contrário
 * de `terminarJogo`. Reversível por `retomarRelogioJogo`.
 */
export async function pausarRelogioJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { relogioParadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
}

/** Desfaz `pausarRelogioJogo` — o relógio continua a contar a partir de onde ficou. */
export async function retomarRelogioJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { relogioParadoEm: undefined, atualizadoEm: new Date().toISOString() })
}

/** Limpa os timestamps do relógio (período atual incluído) — para recomeçar a contagem do zero depois de um engano ao iniciar. Nunca apaga os eventos já registados, só o relógio derivado. */
export async function reiniciarRelogioJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, {
    periodoAtualId: undefined,
    periodosIniciadosEm: {},
    relogioParadoEm: undefined,
    atualizadoEm: new Date().toISOString(),
  })
}

/**
 * Muda o período atual — só regista o timestamp de início se este período ainda não tinha
 * começado (nunca reposto ao voltar a selecionar um já iniciado, ex.: corrigir um toque errado
 * não pode mexer no relógio já a contar).
 */
export async function definirPeriodoAtualJogo(jogoId: string, periodoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const agora = new Date().toISOString()
  const jaIniciado = jogo.periodosIniciadosEm?.[periodoId]
  await db.jogos.update(jogoId, {
    periodoAtualId: periodoId,
    periodosIniciadosEm: jaIniciado ? jogo.periodosIniciadosEm : { ...jogo.periodosIniciadosEm, [periodoId]: agora },
    atualizadoEm: agora,
  })
}

export async function eliminarJogo(jogoId: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.jogos,
      db.condicoesJogo,
      db.valoresCampos,
      db.pontosValidar,
      db.verificacoes,
      db.registosBoj,
      db.anexos,
      db.eventos,
      db.ocorrencias,
      db.relatorios,
      db.fotos,
    ],
    async () => {
      await Promise.all([
        db.condicoesJogo.where('jogoId').equals(jogoId).delete(),
        db.valoresCampos.where('jogoId').equals(jogoId).delete(),
        db.pontosValidar.where('jogoId').equals(jogoId).delete(),
        db.verificacoes.where('jogoId').equals(jogoId).delete(),
        db.registosBoj.where('jogoId').equals(jogoId).delete(),
        db.anexos.where('jogoId').equals(jogoId).delete(),
        db.eventos.where('jogoId').equals(jogoId).delete(),
        db.ocorrencias.where('jogoId').equals(jogoId).delete(),
        db.relatorios.where('jogoId').equals(jogoId).delete(),
        db.fotos.where('jogoId').equals(jogoId).delete(),
      ])
      await db.jogos.delete(jogoId)
    },
  )
}
