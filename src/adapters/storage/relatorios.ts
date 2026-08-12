import { db } from './db'
import {
  gerarBoj as gerarSeccoesEEstruturaBoj,
  gerarCabecalhoBoj,
  gerarSeccoesBoj,
  textoCompletoBoj,
  candidatosInsercaoBoj,
  type ContextoGeracaoBoj,
  type CandidatoInsercao,
} from '@/domain/geracaoBoj'
import type { ConfiguracaoBoj } from '@/domain/boletim'
import type { Relatorio, SeccaoTextoRelatorio, ValorCabecalhoRelatorio } from '@/domain/jogo'

async function contextoGeracaoBoj(jogoId: string): Promise<ContextoGeracaoBoj | null> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return null
  const competicao = await db.competicoes.get(jogo.competicaoId)
  if (!competicao) return null
  const desporto = await db.desportos.get(competicao.desportoId)
  if (!desporto) return null

  const [bibliotecaCampos, valoresCampos, condicoesJogo, verificacoes, pontosValidar, registosBoj, eventos, equipas, clubes] = await Promise.all([
    db.campos.toArray(),
    db.valoresCampos.where('jogoId').equals(jogoId).toArray(),
    db.condicoesJogo.where('jogoId').equals(jogoId).toArray(),
    db.verificacoes.where('jogoId').equals(jogoId).toArray(),
    db.pontosValidar.where('jogoId').equals(jogoId).toArray(),
    db.registosBoj.where('jogoId').equals(jogoId).toArray(),
    db.eventos.where('jogoId').equals(jogoId).toArray(),
    db.equipas.toArray(),
    db.clubes.toArray(),
  ])

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas.find((e) => e.id === equipaId)
    const clube = equipa && clubes.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  return {
    jogo,
    competicao,
    desporto,
    bibliotecaCampos,
    valoresCampos,
    condicoesJogo,
    verificacoes,
    pontosValidar,
    registosBoj,
    eventos,
    nomeEquipaVisitada: nomeEquipa(jogo.equipaVisitadaId),
    nomeEquipaVisitante: nomeEquipa(jogo.equipaVisitanteId),
  }
}

async function configuracaoBoj(): Promise<ConfiguracaoBoj | null> {
  const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
  return config ? (config.dadosFicheiro as ConfiguracaoBoj) : null
}

/** `null` quando confirmado que ainda não há relatório (distinto do `undefined` de "useLiveQuery ainda a carregar" — nunca conflatar os dois no lado da UI). */
export async function obterRelatorio(jogoId: string, tipo: Relatorio['tipo']): Promise<Relatorio | null> {
  return (await db.relatorios.where('[jogoId+tipo]').equals([jogoId, tipo]).first()) ?? null
}

async function obterOuCriarRelatorio(jogoId: string, tipo: Relatorio['tipo']): Promise<Relatorio> {
  const existente = await obterRelatorio(jogoId, tipo)
  if (existente) return existente
  const agora = new Date().toISOString()
  const novo: Relatorio = { id: crypto.randomUUID(), jogoId, tipo, textoEditado: '', geradoEm: agora, atualizadoEm: agora }
  await db.relatorios.add(novo)
  return novo
}

function reconstituirTextoEditado(cabecalho: ValorCabecalhoRelatorio[], seccoes: SeccaoTextoRelatorio[]): string {
  return textoCompletoBoj(cabecalho, seccoes)
}

/**
 * Gera (ou regenera por inteiro) o BOJ de um jogo — substitui `cabecalho`/`seccoes`/`textoEditado`.
 * Usado no primeiro "Gerar" do wizard; regenerações parciais depois disso passam por
 * `regenerarSeccaoBoj`, que preserva o resto tal como o delegado o deixou.
 */
export async function gerarBoj(jogoId: string): Promise<Relatorio | null> {
  const [contexto, config] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj()])
  if (!contexto || !config) return null

  const relatorio = await obterOuCriarRelatorio(jogoId, 'boj')
  const cabecalho = gerarCabecalhoBoj(config, contexto)
  const seccoes = gerarSeccoesEEstruturaBoj(config, contexto)
  const atualizacao = { cabecalho, seccoes, textoEditado: reconstituirTextoEditado(cabecalho, seccoes), atualizadoEm: new Date().toISOString() }
  await db.relatorios.update(relatorio.id, atualizacao)
  return { ...relatorio, ...atualizacao }
}

/**
 * Volta a gerar só uma secção a partir dos dados atuais do jogo — as outras secções, já editadas
 * ou não, ficam tal como estavam. Sem efeito se o BOJ ainda não tiver sido gerado nenhuma vez
 * (nesse caso usar `gerarBoj`).
 */
export async function regenerarSeccaoBoj(jogoId: string, seccaoId: string): Promise<void> {
  const relatorio = await obterRelatorio(jogoId, 'boj')
  if (!relatorio?.cabecalho || !relatorio.seccoes) return

  const [contexto, config] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj()])
  if (!contexto || !config) return

  const seccaoRegenerada = gerarSeccoesBoj(config, contexto).find((s) => s.id === seccaoId)
  if (!seccaoRegenerada) return

  const seccoes = relatorio.seccoes.map((s) => (s.id === seccaoId ? seccaoRegenerada : s))
  await db.relatorios.update(relatorio.id, {
    seccoes,
    textoEditado: reconstituirTextoEditado(relatorio.cabecalho, seccoes),
    atualizadoEm: new Date().toISOString(),
  })
}

/** Edição manual de uma secção — texto sempre livre por cima da sugestão gerada; `escala` só se aplicável à secção (Condições do Relvado/Estádio, Preparação do jogo, Organização da imprensa). */
export async function atualizarSeccaoRelatorio(
  relatorioId: string,
  seccaoId: string,
  alteracao: { texto?: string; escala?: SeccaoTextoRelatorio['escala'] },
): Promise<void> {
  const relatorio = await db.relatorios.get(relatorioId)
  if (!relatorio?.cabecalho || !relatorio.seccoes) return

  const seccoes = relatorio.seccoes.map((s) => (s.id === seccaoId ? { ...s, ...alteracao } : s))
  await db.relatorios.update(relatorioId, {
    seccoes,
    textoEditado: reconstituirTextoEditado(relatorio.cabecalho, seccoes),
    atualizadoEm: new Date().toISOString(),
  })
}

/** Marca um `RegistoBoj`/`PontoValidar` como já inserido nalguma secção (picker de "dados por inserir"). */
export async function marcarRegistoUsado(relatorioId: string, registoId: string): Promise<void> {
  const relatorio = await db.relatorios.get(relatorioId)
  if (!relatorio || relatorio.registosUsadosIds?.includes(registoId)) return
  await db.relatorios.update(relatorioId, { registosUsadosIds: [...(relatorio.registosUsadosIds ?? []), registoId] })
}

export async function atualizarTextoCompleto(relatorioId: string, textoEditado: string): Promise<void> {
  await db.relatorios.update(relatorioId, { textoEditado, atualizadoEm: new Date().toISOString() })
}

/** Painel de candidatos a inserir do wizard (registos do BOJ, pontos a validar, verificações com anomalia, campos da competição, feedback) — `[]` se o jogo/competição/desporto ainda não existirem. */
export async function candidatosParaInserir(jogoId: string): Promise<CandidatoInsercao[]> {
  const contexto = await contextoGeracaoBoj(jogoId)
  return contexto ? candidatosInsercaoBoj(contexto) : []
}
