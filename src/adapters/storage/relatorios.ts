import { db } from './db'
import {
  gerarBoj as gerarSeccoesEEstruturaBoj,
  gerarCabecalhoBoj,
  textoCompletoBoj,
  candidatosInsercaoBoj,
  fotosRegistosAutoColocados,
  anexosPontosValidarAutoColocados,
  type ContextoGeracaoBoj,
  type CandidatoInsercao,
} from '@/domain/geracaoBoj'
import {
  gerarRo as gerarSeccoesEEstruturaRo,
  gerarCabecalhoRo,
  textoCompletoRo,
  candidatosInsercaoRo,
  type ContextoGeracaoRo,
  type CandidatoInsercaoRo,
} from '@/domain/geracaoRo'
import type { ConfiguracaoBoj } from '@/domain/boletim'
import type { ConfiguracaoRo } from '@/domain/relatorioOcorrencias'
import type { Relatorio, SeccaoTextoRelatorio, ValorCabecalhoRelatorio } from '@/domain/jogo'

async function contextoGeracaoBoj(jogoId: string): Promise<ContextoGeracaoBoj | null> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return null
  const competicao = await db.competicoes.get(jogo.competicaoId)
  if (!competicao) return null
  const desporto = await db.desportos.get(competicao.desportoId)
  if (!desporto) return null

  const [
    bibliotecaCampos,
    valoresCampos,
    condicoesJogo,
    verificacoes,
    pontosValidar,
    registosBoj,
    eventos,
    equipas,
    clubes,
    temasDebriefing,
    estadosItemDebriefing,
    anexos,
  ] = await Promise.all([
    db.campos.toArray(),
    db.valoresCampos.where('jogoId').equals(jogoId).toArray(),
    db.condicoesJogo.where('jogoId').equals(jogoId).toArray(),
    db.verificacoes.where('jogoId').equals(jogoId).toArray(),
    db.pontosValidar.where('jogoId').equals(jogoId).toArray(),
    db.registosBoj.where('jogoId').equals(jogoId).toArray(),
    db.eventos.where('jogoId').equals(jogoId).toArray(),
    db.equipas.toArray(),
    db.clubes.toArray(),
    db.temasDebriefing.where('jogoId').equals(jogoId).toArray(),
    db.estadoItensDebriefing.where('jogoId').equals(jogoId).toArray(),
    db.anexos.where('jogoId').equals(jogoId).toArray(),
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
    temasDebriefing,
    estadosItemDebriefing,
    anexos,
  }
}

async function configuracaoBoj(): Promise<ConfiguracaoBoj | null> {
  const config = await db.configuracoesRelatorio.get('boletim-organizacao-jogo')
  return config ? (config.dadosFicheiro as ConfiguracaoBoj) : null
}

async function contextoGeracaoRo(jogoId: string): Promise<ContextoGeracaoRo | null> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return null
  const competicao = await db.competicoes.get(jogo.competicaoId)
  if (!competicao) return null
  const desporto = await db.desportos.get(competicao.desportoId)
  if (!desporto) return null

  const [bibliotecaCampos, valoresCampos, ocorrencias, eventos, equipas, clubes] = await Promise.all([
    db.campos.toArray(),
    db.valoresCampos.where('jogoId').equals(jogoId).toArray(),
    db.ocorrencias.where('jogoId').equals(jogoId).toArray(),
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
    ocorrencias,
    eventos,
    nomeEquipaVisitada: nomeEquipa(jogo.equipaVisitadaId),
    nomeEquipaVisitante: nomeEquipa(jogo.equipaVisitanteId),
  }
}

/**
 * `frasesModelo` vem sempre do campo de topo da própria linha de configuração (editável em
 * Configuração > Relatórios), nunca da cópia congelada dentro de `dadosFicheiro` — essa fica
 * desatualizada assim que o utilizador editar a biblioteca. Exportada (não só usada aqui dentro)
 * porque `RegistoOcorrencias.tsx` também precisa das secções, para o dropdown de "Tema do reporte".
 */
export async function configuracaoRo(): Promise<ConfiguracaoRo | null> {
  const config = await db.configuracoesRelatorio.get('relatorio-ocorrencias')
  if (!config) return null
  const bruto = config.dadosFicheiro as Omit<ConfiguracaoRo, 'frasesModelo'>
  return { ...bruto, frasesModelo: config.frasesModelo }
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

function reconstituirTextoEditado(tipo: Relatorio['tipo'], cabecalho: ValorCabecalhoRelatorio[], seccoes: SeccaoTextoRelatorio[]): string {
  return tipo === 'ocorrencias' ? textoCompletoRo(cabecalho, seccoes) : textoCompletoBoj(cabecalho, seccoes)
}

/** Ids de candidatos já inseridos nalguma secção — junta `candidatosInseridos` (atual) com `registosUsadosIds` (antigo, só existe em relatórios gerados antes desta versão). */
function idsCandidatosUsados(relatorio: Pick<Relatorio, 'candidatosInseridos' | 'registosUsadosIds'>): string[] {
  return [...new Set([...(relatorio.registosUsadosIds ?? []), ...(relatorio.candidatosInseridos ?? []).map((c) => c.candidatoId)])]
}

/** Fotos de todos os candidatos já inseridos, de qualquer secção — usado para os anexos do email. */
function fotosAnexadasDoRelatorio(relatorio: Pick<Relatorio, 'candidatosInseridos' | 'fotosAnexadas'>): string[] {
  return [...new Set([...(relatorio.fotosAnexadas ?? []), ...(relatorio.candidatosInseridos ?? []).flatMap((c) => c.fotos)])]
}

/** Anexos (`db.anexos`, fotos/PDF de `PontoValidar`) já guardados no relatório — usado para os anexos do email, mesma ideia de `fotosAnexadasDoRelatorio`. */
function anexosAnexadosDoRelatorio(relatorio: Pick<Relatorio, 'anexosAnexados'>): string[] {
  return relatorio.anexosAnexados ?? []
}

/**
 * Gera o BOJ de um jogo — usado no primeiro "Gerar" do wizard. Também serve de "Reiniciar" (mesma
 * função, chamada outra vez sobre um BOJ já existente): substitui `cabecalho`/`seccoes`/
 * `textoEditado` por inteiro e liberta todos os candidatos de volta à lista "por inserir"
 * (`candidatosInseridos`/`registosUsadosIds`/`fotosAnexadas` limpos — nada do que estava inserido
 * continua marcado como usado, já que o texto que os continha desapareceu). Regenerações parciais
 * (uma secção só) passam por `regenerarSeccaoBoj`, que preserva o resto tal como o delegado o deixou.
 */
export async function gerarBoj(jogoId: string): Promise<Relatorio | null> {
  const [contexto, config] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj()])
  if (!contexto || !config) return null

  const relatorio = await obterOuCriarRelatorio(jogoId, 'boj')
  const cabecalho = gerarCabecalhoBoj(config, contexto)
  const seccoes = gerarSeccoesEEstruturaBoj(config, contexto)
  const atualizacao = {
    cabecalho,
    seccoes,
    textoEditado: reconstituirTextoEditado('boj', cabecalho, seccoes),
    candidatosInseridos: [],
    registosUsadosIds: [],
    fotosAnexadas: fotosRegistosAutoColocados(seccoes, contexto.registosBoj),
    anexosAnexados: anexosPontosValidarAutoColocados(seccoes, contexto.pontosValidar, contexto.anexos ?? []),
    atualizadoEm: new Date().toISOString(),
  }
  await db.relatorios.update(relatorio.id, atualizacao)
  return { ...relatorio, ...atualizacao }
}

/**
 * Volta a gerar só uma secção a partir dos dados atuais do jogo — as outras secções, já editadas
 * ou não, ficam tal como estavam. Limpa `editadoManualmente` (mesmo que estivesse marcada) — a
 * partir daqui volta a acompanhar os dados ao vivo (`obterBojAtualizado`), até o delegado voltar a
 * editar à mão. Liberta de volta à lista "por inserir" só os candidatos que tinham sido inseridos
 * NESTA secção (`candidatosInseridos`, filtrados por `seccaoId`) — os de outras secções continuam
 * marcados como usados, o texto deles não desapareceu. Sem efeito se o BOJ ainda não tiver sido
 * gerado nenhuma vez (nesse caso usar `gerarBoj`).
 */
export async function regenerarSeccaoBoj(jogoId: string, seccaoId: string): Promise<void> {
  const relatorio = await obterRelatorio(jogoId, 'boj')
  if (!relatorio?.cabecalho || !relatorio.seccoes) return

  const [contexto, config] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj()])
  if (!contexto || !config) return

  // `gerarSeccoesEEstruturaBoj` (não só `gerarSeccoesBoj`) para "Outros comentários" também poder
  // ser regenerada — essa secção só existe na lista completa, nunca nas secções de folha do config.
  const seccaoRegenerada = gerarSeccoesEEstruturaBoj(config, contexto).find((s) => s.id === seccaoId)
  if (!seccaoRegenerada) return

  const seccoes = relatorio.seccoes.map((s) => (s.id === seccaoId ? { ...seccaoRegenerada, editadoManualmente: false } : s))
  const candidatosInseridos = (relatorio.candidatosInseridos ?? []).filter((c) => c.seccaoId !== seccaoId)
  await db.relatorios.update(relatorio.id, {
    seccoes,
    candidatosInseridos,
    textoEditado: reconstituirTextoEditado('boj', relatorio.cabecalho, seccoes),
    atualizadoEm: new Date().toISOString(),
  })
}

/**
 * Edição manual de uma secção — texto sempre livre por cima da sugestão gerada; `escala` só se
 * aplicável à secção (Condições do Relvado/Estádio, Preparação do jogo, Organização da imprensa,
 * ou qualquer secção do RO). Marca `editadoManualmente: true` — a partir daqui `obterBojAtualizado`/
 * `obterRoAtualizado` deixa de sobrepor esta secção com dados mais recentes, nunca perder uma
 * edição em silêncio.
 */
export async function atualizarSeccaoRelatorio(
  relatorioId: string,
  seccaoId: string,
  alteracao: { texto?: string; escala?: SeccaoTextoRelatorio['escala'] },
): Promise<void> {
  const relatorio = await db.relatorios.get(relatorioId)
  if (!relatorio?.cabecalho || !relatorio.seccoes) return

  const seccoes = relatorio.seccoes.map((s) => (s.id === seccaoId ? { ...s, ...alteracao, editadoManualmente: true } : s))
  await db.relatorios.update(relatorioId, {
    seccoes,
    textoEditado: reconstituirTextoEditado(relatorio.tipo, relatorio.cabecalho, seccoes),
    atualizadoEm: new Date().toISOString(),
  })
}

/**
 * Marca um candidato (`RegistoBoj`/`PontoValidar`/verificação/campo da competição/feedback no BOJ,
 * `Ocorrencia` no RO) como já inserido numa secção (picker de "dados por inserir") — por secção,
 * para "Voltar a gerar esta secção" saber quais libertar de volta à lista quando essa secção é
 * reiniciada (ver `regenerarSeccaoBoj`/`regenerarSeccaoRo`). `fotos` (ids de `db.fotos`, ex.:
 * verificação com anomalia fotografada) vai para os anexos do email (pedido do utilizador: "todas
 * as fotos devem ser anexadas ao email se forem também 'anexadas' ao relatório").
 */
export async function marcarCandidatoInserido(relatorioId: string, seccaoId: string, candidatoId: string, fotos: readonly string[] = []): Promise<void> {
  const relatorio = await db.relatorios.get(relatorioId)
  if (!relatorio || relatorio.candidatosInseridos?.some((c) => c.candidatoId === candidatoId)) return
  const candidatosInseridos = [...(relatorio.candidatosInseridos ?? []), { candidatoId, seccaoId, fotos: [...fotos] }]
  await db.relatorios.update(relatorioId, { candidatosInseridos })
}

export async function atualizarTextoCompleto(relatorioId: string, textoEditado: string): Promise<void> {
  await db.relatorios.update(relatorioId, { textoEditado, atualizadoEm: new Date().toISOString() })
}

/**
 * Painel de candidatos a inserir do wizard — Registos do BOJ ainda sem bloco, mais qualquer campo/
 * verificação/condição automático que tenha sido apagado à mão de algum bloco (`candidatosInsercaoBoj`,
 * comparado contra o texto atual de todas as secções, `obterBojAtualizado` — respeita edições
 * manuais). `[]` se o jogo/competição/desporto ou o BOJ ainda não existirem.
 */
export async function candidatosParaInserir(jogoId: string): Promise<CandidatoInsercao[]> {
  const [contexto, config, atual] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj(), obterBojAtualizado(jogoId)])
  if (!contexto || !config) return []
  return candidatosInsercaoBoj(contexto, config, atual?.seccoes ?? [])
}

export interface BojAtualizado {
  id: string
  registosUsadosIds: string[]
  fotosAnexadas: string[]
  anexosAnexados: string[]
  cabecalho: ValorCabecalhoRelatorio[]
  seccoes: SeccaoTextoRelatorio[]
  textoEditado: string
}

/**
 * O BOJ já gerado, com as secções ainda não editadas manualmente sempre recalculadas a partir dos
 * dados mais recentes do jogo — só as secções que o delegado já editou (ou inseriu algo à mão)
 * ficam tal como ele as deixou. Sem isto, gerar o BOJ cedo (ex.: mesmo a seguir a criar o jogo) e
 * só voltar a abri-lo mais tarde mostrava sempre a versão vazia do momento da geração, mesmo já
 * havendo dados novos — pedido do utilizador, testado ao vivo. `null` quando o BOJ ainda não foi
 * gerado nenhuma vez.
 */
export async function obterBojAtualizado(jogoId: string): Promise<BojAtualizado | null> {
  const relatorio = await obterRelatorio(jogoId, 'boj')
  if (!relatorio?.cabecalho || !relatorio.seccoes) return null

  const [contexto, config] = await Promise.all([contextoGeracaoBoj(jogoId), configuracaoBoj()])
  if (!contexto || !config) {
    return {
      id: relatorio.id,
      registosUsadosIds: idsCandidatosUsados(relatorio),
      fotosAnexadas: fotosAnexadasDoRelatorio(relatorio),
      anexosAnexados: anexosAnexadosDoRelatorio(relatorio),
      cabecalho: relatorio.cabecalho,
      seccoes: relatorio.seccoes,
      textoEditado: relatorio.textoEditado,
    }
  }

  const cabecalho = gerarCabecalhoBoj(config, contexto)
  const seccoesFrescas = gerarSeccoesEEstruturaBoj(config, contexto)
  const seccoes = seccoesFrescas.map((fresca) => {
    const guardada = relatorio.seccoes!.find((s) => s.id === fresca.id)
    return guardada?.editadoManualmente ? guardada : fresca
  })

  return {
    id: relatorio.id,
    registosUsadosIds: idsCandidatosUsados(relatorio),
    fotosAnexadas: [...new Set([...fotosAnexadasDoRelatorio(relatorio), ...fotosRegistosAutoColocados(seccoes, contexto.registosBoj)])],
    anexosAnexados: [
      ...new Set([...anexosAnexadosDoRelatorio(relatorio), ...anexosPontosValidarAutoColocados(seccoes, contexto.pontosValidar, contexto.anexos ?? [])]),
    ],
    cabecalho,
    seccoes,
    textoEditado: reconstituirTextoEditado('boj', cabecalho, seccoes),
  }
}

// ---------------------------------------------------------------------------
// RO (Relatório de Ocorrências) — em tudo idêntico ao BOJ na forma de preencher (wizard, secções
// sempre editáveis, painel de "dados por inserir", copiar/enviar por email), mas com o formato de
// base diferente e a lista de candidatos limitada às `Ocorrencia` do jogo (`domain/geracaoRo.ts`).
// ---------------------------------------------------------------------------

/**
 * Gera o RO de um jogo — usado no primeiro "Gerar" do wizard. Também serve de "Reiniciar" (mesma
 * função, chamada outra vez sobre um RO já existente): substitui `cabecalho`/`seccoes`/
 * `textoEditado` por inteiro e liberta todos os candidatos de volta à lista "por inserir" (mesma
 * ideia de `gerarBoj`). Regenerações parciais (uma secção só) passam por `regenerarSeccaoRo`, que
 * preserva o resto tal como o delegado o deixou.
 */
export async function gerarRo(jogoId: string): Promise<Relatorio | null> {
  const [contexto, config] = await Promise.all([contextoGeracaoRo(jogoId), configuracaoRo()])
  if (!contexto || !config) return null

  const relatorio = await obterOuCriarRelatorio(jogoId, 'ocorrencias')
  const cabecalho = gerarCabecalhoRo(config, contexto)
  const seccoes = gerarSeccoesEEstruturaRo(config, contexto.ocorrencias.length > 0)
  const atualizacao = {
    cabecalho,
    seccoes,
    textoEditado: reconstituirTextoEditado('ocorrencias', cabecalho, seccoes),
    candidatosInseridos: [],
    registosUsadosIds: [],
    fotosAnexadas: [],
    atualizadoEm: new Date().toISOString(),
  }
  await db.relatorios.update(relatorio.id, atualizacao)
  return { ...relatorio, ...atualizacao }
}

/** Como `regenerarSeccaoBoj`, mas para o RO — as secções do RO nascem sempre vazias, por isso isto limpa a secção de volta ao fecho automático (só a "Outros comentários" tem conteúdo inicial); liberta de volta à lista "por inserir" só os candidatos que tinham sido inseridos NESTA secção. */
export async function regenerarSeccaoRo(jogoId: string, seccaoId: string): Promise<void> {
  const relatorio = await obterRelatorio(jogoId, 'ocorrencias')
  if (!relatorio?.cabecalho || !relatorio.seccoes) return

  const [contexto, config] = await Promise.all([contextoGeracaoRo(jogoId), configuracaoRo()])
  if (!contexto || !config) return

  const seccaoRegenerada = gerarSeccoesEEstruturaRo(config, contexto.ocorrencias.length > 0).find((s) => s.id === seccaoId)
  if (!seccaoRegenerada) return

  const seccoes = relatorio.seccoes.map((s) => (s.id === seccaoId ? { ...seccaoRegenerada, editadoManualmente: false } : s))
  const candidatosInseridos = (relatorio.candidatosInseridos ?? []).filter((c) => c.seccaoId !== seccaoId)
  await db.relatorios.update(relatorio.id, {
    seccoes,
    candidatosInseridos,
    textoEditado: reconstituirTextoEditado('ocorrencias', relatorio.cabecalho, seccoes),
    atualizadoEm: new Date().toISOString(),
  })
}

/** Painel de candidatos a inserir do wizard do RO — sempre todas as `Ocorrencia` do jogo, sem filtro nenhum (pedido do utilizador). `[]` se o jogo/competição/desporto ainda não existirem. */
export async function candidatosParaInserirRo(jogoId: string): Promise<CandidatoInsercaoRo[]> {
  const contexto = await contextoGeracaoRo(jogoId)
  return contexto ? candidatosInsercaoRo(contexto) : []
}

export interface RoAtualizado {
  id: string
  registosUsadosIds: string[]
  fotosAnexadas: string[]
  cabecalho: ValorCabecalhoRelatorio[]
  seccoes: SeccaoTextoRelatorio[]
  textoEditado: string
}

/** Como `obterBojAtualizado`, mas para o RO — as secções ainda não editadas manualmente recalculam-se sempre (o cabeçalho pode mudar, ex.: delegados/policiamento respondidos depois de gerar), só as já tocadas pelo delegado ficam protegidas. `null` quando o RO ainda não foi gerado nenhuma vez. */
export async function obterRoAtualizado(jogoId: string): Promise<RoAtualizado | null> {
  const relatorio = await obterRelatorio(jogoId, 'ocorrencias')
  if (!relatorio?.cabecalho || !relatorio.seccoes) return null

  const [contexto, config] = await Promise.all([contextoGeracaoRo(jogoId), configuracaoRo()])
  if (!contexto || !config) {
    return {
      id: relatorio.id,
      registosUsadosIds: idsCandidatosUsados(relatorio),
      fotosAnexadas: fotosAnexadasDoRelatorio(relatorio),
      cabecalho: relatorio.cabecalho,
      seccoes: relatorio.seccoes,
      textoEditado: relatorio.textoEditado,
    }
  }

  const cabecalho = gerarCabecalhoRo(config, contexto)
  const seccoesFrescas = gerarSeccoesEEstruturaRo(config, contexto.ocorrencias.length > 0)
  const seccoes = seccoesFrescas.map((fresca) => {
    const guardada = relatorio.seccoes!.find((s) => s.id === fresca.id)
    return guardada?.editadoManualmente ? guardada : fresca
  })

  return {
    id: relatorio.id,
    registosUsadosIds: idsCandidatosUsados(relatorio),
    fotosAnexadas: fotosAnexadasDoRelatorio(relatorio),
    cabecalho,
    seccoes,
    textoEditado: reconstituirTextoEditado('ocorrencias', cabecalho, seccoes),
  }
}
