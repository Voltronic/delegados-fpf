import { db } from './db'
import { obterPerfilEquipa, definirValorPerfilEquipa } from './perfilEquipa'
import { obterLinhaPublicidadeEquipa } from './linhaPublicidade'
import { definirEstadoCondicao } from './condicoesJogo'
import { VERSAO_ESQUEMA_ATUAL } from '@/domain/versaoEsquema'
import { valorTemConteudo, valoresIniciaisDoJogo, valoresSugeridosParaJogo } from '@/domain/campo'
import { faseInicialAoAbrir, segmentosJogo } from '@/domain/jogo'
import type { Fase, Jogo, SegmentoJogo } from '@/domain/jogo'
import { inicioAjustado, instanteMinutoAcumulado, instanteTempoLimite } from '@/domain/relogio'
import {
  agendarAlertaReuniao,
  agendarAvisoAssistenciaPendente,
  agendarAvisoIntervaloExcedido,
  agendarAvisoLineupPendente,
  agendarAvisoResultado,
  cancelarAlertaReuniao,
  cancelarAvisoAssistenciaPendente,
  cancelarAvisoIntervaloExcedido,
  cancelarAvisoLineupPendente,
  cancelarAvisoResultado,
} from '@/adapters/nativo/notificacoesJogo'

// Exportados: `valoresCampos.ts` precisa dos mesmos quatro ids para cancelar o aviso agendado
// assim que o delegado responder ao procedimento (`sincronizarAvisosProcedimento`) — nunca
// duplicados como literais soltos noutro ficheiro.
export const CAMPO_LINEUP = 'pedir-enviar-lineups'
export const CAMPO_RESULTADO_INTERVALO = 'enviar-mensagem-matchcenter-intervalo'
export const CAMPO_ASSISTENCIA = 'pedir-numeros-assistencia'
export const CAMPO_RESULTADO_FINAL = 'enviar-mensagem-matchcenter-final'
export const CAMPO_LINEUP_FINAL = 'fazer-enviar-lineup-final'
export const CAMPO_MATCHCENTER_LINEUP_FINAL = 'enviar-mensagem-matchcenter-lineup-final'
/** Campo "Local" (`preenchimentoAutomatico: 'estadio'`) — id repetido aqui para `valoresCampos.ts` (`sincronizarEstadioJogo`) o poder gravar na ficha da equipa sem duplicar o literal. */
export const CAMPO_LOCAL = 'local'
/** Minuto acumulado do jogo (excluindo intervalos) a partir do qual se lembra os números da assistência, se ainda pendente. */
const MINUTO_AVISO_ASSISTENCIA = 60
/** Quanto tempo depois de "Terminar jogo" se lembra o resultado final, se ainda pendente — dá tempo ao delegado de o enviar sozinho primeiro. */
const MINUTOS_AVISO_RESULTADO_FINAL = 10
/** Quanto tempo depois de responder a "Fazer e enviar lineup final" se lembra "Enviar mensagem no Matchcenter de envio de lineup final", se ainda pendente — pedido do utilizador, mesma ideia de `MINUTOS_AVISO_RESULTADO_FINAL`. */
export const MINUTOS_AVISO_LINEUP_FINAL = 10

/** Exportada: `valoresCampos.ts` reutiliza para decidir se ainda vale a pena agendar o aviso de "Enviar mensagem no Matchcenter de envio de lineup final" (`sincronizarAvisosProcedimento`). Nenhum dos campos-procedimento é `ambito: 'por-equipa'` nem `herdaDeVerificacao` — só `ValorCampo.estado`/`.valor` interessam, sem precisar de `Verificacao[]` (`campoPreenchido`, `domain/pendentes.ts`, pede sempre esse array). */
export async function procedimentoPendente(jogoId: string, campoId: string): Promise<boolean> {
  const [campo, valores] = await Promise.all([
    db.campos.get(campoId),
    db.valoresCampos.where('[jogoId+campoId]').equals([jogoId, campoId]).toArray(),
  ])
  if (!campo) return false
  return !valorTemConteudo(campo, valores.find((v) => v.equipa === undefined))
}

/** O 2.º e o último dos períodos de JOGO (excluindo intervalos — `SegmentoJogo.intervalo`) — nunca por id fixo (regra 4 do `CLAUDE.md`), sejam quais forem os ids do desporto. */
function periodosDeJogo(segmentos: SegmentoJogo[]): SegmentoJogo[] {
  return segmentos.filter((s) => s.duracaoMin !== undefined && !s.intervalo)
}

/**
 * Reagenda os avisos ligados à temporização do relógio — "intervalo excedido" (o período atual é
 * um intervalo, `SegmentoJogo.intervalo`, e já passou da duração prevista) e "números da
 * assistência pendentes" (ao minuto 60 acumulado do jogo, `instanteMinutoAcumulado`) — a partir do
 * estado atual do relógio. Chamado sempre que algo muda a temporização do período atual (arrancar,
 * mudar de período, retomar, ajustar, reiniciar, pausar, terminar). Cancela sempre os dois primeiro
 * (idempotente, nunca duplica) e só reagenda o que se aplica ao período atual: sem período, ou com
 * o relógio pausado, fica só cancelado — o instante-alvo já teria de ser recalculado ao retomar de
 * qualquer forma (regra 3, nunca acumulado). Os avisos de "resultado ao intervalo"/"resultado
 * final" no Matchcenter NÃO vivem aqui — são despoletados por ações específicas do delegado
 * (`avisarSeResultadoIntervaloPendente`, `avisarSeResultadoFinalPendente`, abaixo), não pelo
 * relógio a correr.
 */
async function reagendarAvisosRelogio(jogoId: string): Promise<void> {
  await Promise.all([cancelarAvisoIntervaloExcedido(jogoId), cancelarAvisoAssistenciaPendente(jogoId)]).catch((e) =>
    console.error('Falha ao cancelar avisos do relógio', e),
  )

  const jogo = await db.jogos.get(jogoId)
  if (!jogo?.periodoAtualId || jogo.relogioParadoEm) return
  const competicao = await db.competicoes.get(jogo.competicaoId)
  const desporto = competicao && (await db.desportos.get(competicao.desportoId))
  if (!competicao || !desporto) return

  const segmentos = segmentosJogo(desporto, competicao)
  const periodoAtualId = jogo.periodoAtualId
  const periodosIniciadosEm = jogo.periodosIniciadosEm
  const pausasAcumuladasMs = jogo.pausasAcumuladasMs
  const numero = jogo.numero

  const segmentoAtual = segmentos.find((s) => s.id === periodoAtualId)
  if (segmentoAtual?.intervalo) {
    const instante = instanteTempoLimite(segmentoAtual.id, periodosIniciadosEm, segmentos, pausasAcumuladasMs)
    if (instante) {
      await agendarAvisoIntervaloExcedido(jogoId, numero, segmentoAtual.etiqueta, instante).catch((e) =>
        console.error('Falha ao agendar aviso de intervalo excedido', e),
      )
    }
  }

  if (await procedimentoPendente(jogoId, CAMPO_ASSISTENCIA)) {
    const instante = instanteMinutoAcumulado(MINUTO_AVISO_ASSISTENCIA * 60, periodoAtualId, periodosIniciadosEm, segmentos, pausasAcumuladasMs)
    if (instante) {
      await agendarAvisoAssistenciaPendente(jogoId, numero, instante).catch((e) =>
        console.error('Falha ao agendar aviso de assistência pendente', e),
      )
    }
  }
}

/**
 * Ao entrar no 2.º período de jogo (tipicamente "2.ª parte"), avisa de imediato se "resultado ao
 * intervalo" ainda estiver pendente — pedido do utilizador: "quando o utilizador der início à
 * contagem da 2 parte se o procedimento... ainda estiver pendente, a app deve enviar uma
 * notificação". Ao contrário dos avisos do relógio (agendados para um instante futuro), este é
 * despoletado pela própria ação de mudar de período — agenda só ~1s à frente (nunca `now` exato,
 * `agendarAvisoResultado` recusa instantes já passados).
 */
async function avisarSeResultadoIntervaloPendente(jogoId: string, periodoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const competicao = await db.competicoes.get(jogo.competicaoId)
  const desporto = competicao && (await db.desportos.get(competicao.desportoId))
  if (!competicao || !desporto) return

  const segundoPeriodo = periodosDeJogo(segmentosJogo(desporto, competicao))[1]
  if (!segundoPeriodo || segundoPeriodo.id !== periodoId) return
  if (!(await procedimentoPendente(jogoId, CAMPO_RESULTADO_INTERVALO))) return

  const instante = new Date(Date.now() + 1000).toISOString()
  await agendarAvisoResultado(jogoId, jogo.numero, 'intervalo', instante).catch((e) =>
    console.error('Falha ao avisar de resultado ao intervalo pendente', e),
  )
}

/**
 * `MINUTOS_AVISO_RESULTADO_FINAL` depois de "Terminar jogo", avisa se "resultado final" ainda
 * estiver pendente — pedido do utilizador. Ao contrário do antigo aviso (agendado para o fim
 * nominal da 2.ª parte, ex.: minuto 90), este segue a ação real do delegado, nunca o relógio —
 * jogos com desconto/prolongamento terminam sempre depois do tempo nominal, e o momento certo de
 * lembrar é depois de "Terminar", não a meio do jogo ainda a decorrer.
 */
async function avisarSeResultadoFinalPendente(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  if (!(await procedimentoPendente(jogoId, CAMPO_RESULTADO_FINAL))) return

  const instante = new Date(Date.now() + MINUTOS_AVISO_RESULTADO_FINAL * 60_000).toISOString()
  await agendarAvisoResultado(jogoId, jogo.numero, 'final', instante).catch((e) =>
    console.error('Falha ao agendar aviso de resultado final pendente', e),
  )
}

/** Exportada para reutilização em `dfpf.ts` — importar um jogo de outro dispositivo reconcilia equipas pelo nome, nunca pelo id de origem (o mesmo clube pode ter sido criado com ids diferentes em cada dispositivo, cada um por sua conta). */
export async function encontrarOuCriarClube(nome: string): Promise<string> {
  const nomeNormalizado = nome.trim()
  const existente = await db.clubes.filter((c) => c.nome.toLowerCase() === nomeNormalizado.toLowerCase()).first()
  if (existente) return existente.id

  const id = crypto.randomUUID()
  await db.clubes.add({ id, nome: nomeNormalizado })
  return id
}

export async function encontrarOuCriarEquipa(clubeId: string, competicaoId: string): Promise<string> {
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

  // Ficha da equipa (clube+competição) — valores reutilizados de jogos anteriores desta mesma
  // equipa, nunca assumidos como resposta: entram sempre com `estado: 'sugerido'`, continuam nos
  // Pendentes até o delegado os aceitar ou editar neste jogo (ver `EstadoValorCampo`, `CampoPendente.tsx`).
  const [perfilVisitada, perfilVisitante] = await Promise.all([
    obterPerfilEquipa(equipaVisitadaId),
    obterPerfilEquipa(equipaVisitanteId),
  ])
  const valoresSugeridos = valoresSugeridosParaJogo(perfilVisitada, perfilVisitante, bibliotecaCampos)
  if (valoresSugeridos.length > 0) {
    await db.valoresCampos.bulkAdd(
      valoresSugeridos.map((v) => ({
        id: crypto.randomUUID(),
        jogoId: jogo.id,
        campoId: v.campoId,
        valor: v.valor,
        nome: v.nome,
        equipa: v.equipa,
        estado: 'sugerido' as const,
      })),
    )
  }

  // "Local" (Estádio) fica de fora de `CAMPOS_REUTILIZAVEIS_POR_EQUIPA` de propósito — já entra
  // como `'preenchido'` em `valoresIniciais` (acima), duplicar via `valoresSugeridosParaJogo`
  // criava uma segunda linha para o mesmo campo. A sugestão de Estádio ao criar um jogo novo
  // (`NovoJogoDialog.tsx`) lê antes diretamente da ficha da equipa, gravada aqui de propósito —
  // bug real corrigido, pedido do utilizador: "quando apago os jogos, essa informação também
  // desaparece" (a versão antiga lia `Jogo.estadio` de jogos passados, que deixavam de existir
  // depois de `eliminarJogo`).
  if (dados.estadio.trim()) {
    await definirValorPerfilEquipa(equipaVisitadaId, CAMPO_LOCAL, dados.estadio)
  }

  // Linha de Publicidade — mesma regra de "sugerido, nunca assumido": a equipa visitada já tem
  // ficheiro guardado de um jogo anterior desta competição? Entra já pré-preenchido, mas por
  // confirmar (`LinhaPublicidadeJogo.tsx`, Preparar).
  const perfilLinhaPublicidade = await obterLinhaPublicidadeEquipa(equipaVisitadaId)
  if (perfilLinhaPublicidade) {
    await db.linhaPublicidade.add({
      id: crypto.randomUUID(),
      jogoId: jogo.id,
      ficheiro: perfilLinhaPublicidade.ficheiro,
      estado: 'sugerido',
      criadoEm: agora,
    })
  }

  // "Há MVP?" por competição, mesma regra de "sugerido, nunca assumido" — `avaliarCondicao`
  // ignora esta linha até `confirmado` passar a `true` (Preparar > Condições da reunião).
  if (competicao.mvpPadrao) {
    await definirEstadoCondicao(jogo.id, 'mvp', competicao.mvpPadrao, undefined, false)
  }

  // Nunca bloqueia a criação do jogo se a notificação falhar (ex.: permissão recusada) — é um
  // aviso a mais, não um dado essencial do jogo.
  agendarAlertaReuniao(jogo.id, jogo.numero, jogo.dataHora).catch((e) =>
    console.error('Falha ao agendar o aviso de reunião', e),
  )
  // Lineups ainda por pedir/enviar, 1h10 antes do jogo — pedido do utilizador. Agendado uma única
  // vez aqui (nunca muda depois de criado o jogo, ao contrário dos avisos do relógio); cancelado
  // assim que o procedimento for respondido (`sincronizarAvisosProcedimento`, `valoresCampos.ts`).
  const horaAlertaLineup = new Date(new Date(jogo.dataHora).getTime() - 70 * 60_000).toISOString()
  agendarAvisoLineupPendente(jogo.id, jogo.numero, horaAlertaLineup).catch((e) =>
    console.error('Falha ao agendar o aviso de lineups pendente', e),
  )

  return jogo.id
}

export async function atualizarFaseJogo(jogoId: string, fase: Fase): Promise<void> {
  await db.jogos.update(jogoId, { fase, atualizadoEm: new Date().toISOString() })
}

/**
 * Reunião dada como concluída — suprime para sempre o aviso de aproximação (badge/banner e a
 * notificação do sistema, se ainda não tiver disparado). Chamado ao entrar em modo de
 * apresentação, ou ao fechar explicitamente o aviso "já devia ter começado" — nunca inferido só
 * de `fase`, que `faseInicialAoAbrir` pode repor ao reabrir o jogo.
 */
export async function concluirReuniao(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { reuniaoConcluidaEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
  cancelarAlertaReuniao(jogoId).catch((e) => console.error('Falha ao cancelar o aviso de reunião', e))
}

/** Fecha só o aviso "está quase a começar" — `calcularAvisoReuniao` continua a poder mostrar "já devia ter começado" mais tarde, distinto de `concluirReuniao`. */
export async function dispensarAvisoAproximaReuniao(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { avisoReuniaoDispensadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
}

/**
 * Liga/desliga a substituição extra por lesão grave na cabeça (`Jogo.substituicaoExtraLesaoCabeca`)
 * — às duas equipas, nunca só à do jogador lesionado (regra IFAB). Manual, nunca inferido de um
 * evento — o delegado sabe pelo árbitro se o regulamento da competição a permite.
 */
export async function definirSubstituicaoExtraLesaoCabeca(jogoId: string, ativo: boolean): Promise<void> {
  await db.jogos.update(jogoId, { substituicaoExtraLesaoCabeca: ativo, atualizadoEm: new Date().toISOString() })
}

/** Marca a apresentação da reunião como aberta — só isto conta como estado "Reunião" (`calcularEstadoJogo`), nunca a fase de navegação sozinha. */
export async function iniciarApresentacaoReuniao(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { apresentacaoAtivaDesde: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
}

/** Desfaz `iniciarApresentacaoReuniao` — o estado do jogo volta a Pré-jogo (ou Preparar), nunca fica preso em "Reunião" depois de fechar a apresentação. */
export async function pararApresentacaoReuniao(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { apresentacaoAtivaDesde: undefined, atualizadoEm: new Date().toISOString() })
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
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
}

/**
 * Fim definitivo do jogo — liberta o Pós-jogo. Continua reversível (`retomarJogo`), nunca uma
 * confirmação (regra 5 do `CLAUDE.md`): a lista fechada de confirmações não inclui isto. Também
 * pára o relógio (`relogioParadoEm`), se ainda não estivesse pausado — nunca pode ficar um jogo
 * terminado com o relógio a correr por baixo.
 */
export async function terminarJogo(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, {
    terminadoEm: agora,
    fase: 'pos',
    relogioParadoEm: jogo.relogioParadoEm ?? agora,
    atualizadoEm: agora,
  })
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
  avisarSeResultadoFinalPendente(jogoId).catch((e) => console.error('Falha ao agendar aviso de resultado final pendente', e))
}

/**
 * Desfaz `terminarJogo` — de propósito, não retoma o relógio sozinho: fica pausado tal como
 * ficou (por `terminarJogo` ou por uma pausa anterior), só um "Continuar" explícito o volta a
 * pôr a correr. Evita contar como decorrido o tempo real entre terminar e reabrir.
 */
export async function retomarJogo(jogoId: string): Promise<void> {
  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, { terminadoEm: undefined, fase: 'jogo', atualizadoEm: agora })
}

/**
 * Fecha o jogo por completo — a última etapa, depois de Pós-jogo (estado "Terminado",
 * `calcularEstadoJogo`). Continua reversível (`reabrirPosJogo`), nunca uma confirmação (regra 5
 * do `CLAUDE.md`: "fechar um jogo" não está na lista fechada). Distinto de `terminarJogo`: esse
 * já fechou o jogo em si (relógio, fase → Pós-jogo); isto fecha todo o trabalho à volta dele.
 */
export async function fecharJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { fechadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
}

/** Desfaz `fecharJogo` — volta a Pós-jogo. */
export async function reabrirPosJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { fechadoEm: undefined, atualizadoEm: new Date().toISOString() })
}

/**
 * Só para o relógio (ex.: intervalo, lesão) — nunca muda `fase` nem termina o jogo, ao contrário
 * de `terminarJogo`. Reversível por `retomarRelogioJogo`.
 */
export async function pausarRelogioJogo(jogoId: string): Promise<void> {
  await db.jogos.update(jogoId, { relogioParadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() })
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
}

/**
 * Desfaz `pausarRelogioJogo` — o relógio tem de ser controlado só pelos botões, nunca pelo
 * relógio do sistema por baixo: em vez de simplesmente voltar a correr a partir do timestamp de
 * início do período (que faria saltar em frente o tempo real passado em pausa), soma essa
 * duração a `pausasAcumuladasMs[periodoAtualId]` — `segundosDerivados` subtrai-a sempre, por
 * isso o relógio retoma exatamente do valor onde tinha ficado, nunca de um salto.
 *
 * Auto-recuperação: um jogo já iniciado devia ter sempre `periodoAtualId` definido, mas um bug
 * em `reiniciarRelogioJogo` (corrigido a par disto) podia deixá-lo `undefined` — nesse caso
 * "Continuar" não fazia mesmo nada, em silêncio (testado ao vivo, reportado como "às vezes clico
 * e não faz nada"). Este caso arranca o período do zero, agora mesmo — nunca creditar a
 * `pausaMs` (o tempo desde `relogioParadoEm`, potencialmente horas, herdado de antes do bug) a um
 * período que está só agora a começar: fazia o relógio ficar preso a 0:00 até decorrer, a sério,
 * esse tempo todo outra vez (testado ao vivo, reportado logo a seguir à correção anterior).
 */
export async function retomarRelogioJogo(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo?.relogioParadoEm) return
  const agora = new Date()

  if (!jogo.periodoAtualId) {
    const competicao = await db.competicoes.get(jogo.competicaoId)
    const desporto = competicao && (await db.desportos.get(competicao.desportoId))
    const primeiroSegmento = desporto && competicao ? segmentosJogo(desporto, competicao)[0] : undefined
    if (!primeiroSegmento) return
    await db.jogos.update(jogoId, {
      periodoAtualId: primeiroSegmento.id,
      periodosIniciadosEm: { ...jogo.periodosIniciadosEm, [primeiroSegmento.id]: agora.toISOString() },
      pausasAcumuladasMs: { ...jogo.pausasAcumuladasMs, [primeiroSegmento.id]: 0 },
      relogioParadoEm: undefined,
      atualizadoEm: agora.toISOString(),
    })
    reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
    return
  }

  const periodoId = jogo.periodoAtualId
  const pausaMs = agora.getTime() - new Date(jogo.relogioParadoEm).getTime()
  await db.jogos.update(jogoId, {
    relogioParadoEm: undefined,
    pausasAcumuladasMs: {
      ...jogo.pausasAcumuladasMs,
      [periodoId]: (jogo.pausasAcumuladasMs?.[periodoId] ?? 0) + pausaMs,
    },
    atualizadoEm: agora.toISOString(),
  })
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
}

/**
 * Ajusta manualmente o relógio (minuto:segundo) do período atual — só possível com o relógio
 * pausado (regra: mudar o valor com o relógio a correr seria ambíguo, qual seria o "agora" a
 * usar para o cálculo). Muda o timestamp de início do período guardado (`inicioAjustado`, nunca
 * o `relogioParadoEm`, que continua a marcar o instante da pausa em si) e limpa a pausa
 * acumulada deste período — o timestamp novo já reflete o valor certo sozinho.
 */
export async function ajustarRelogioJogo(jogoId: string, novoTotalSegundos: number): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo?.relogioParadoEm || !jogo.periodoAtualId) return
  const competicao = await db.competicoes.get(jogo.competicaoId)
  const desporto = competicao && (await db.desportos.get(competicao.desportoId))
  if (!competicao || !desporto) return
  const segmentos = segmentosJogo(desporto, competicao)
  const periodoId = jogo.periodoAtualId
  const novoInicio = inicioAjustado(novoTotalSegundos, periodoId, segmentos, new Date(jogo.relogioParadoEm).getTime())
  await db.jogos.update(jogoId, {
    periodosIniciadosEm: { ...jogo.periodosIniciadosEm, [periodoId]: novoInicio },
    pausasAcumuladasMs: { ...jogo.pausasAcumuladasMs, [periodoId]: 0 },
    atualizadoEm: new Date().toISOString(),
  })
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
}

/**
 * Limpa os timestamps do relógio — para recomeçar a contagem do zero depois de um engano ao
 * iniciar. Nunca apaga os eventos já registados, só o relógio derivado. Mantém sempre
 * `periodoAtualId` (nunca `undefined`) — punha-o a `undefined` antes, o que deixava "Continuar"
 * sem período nenhum para retomar (silenciosamente sem efeito, testado ao vivo); reiniciar o
 * relógio é sobre o TEMPO, não sobre esquecer que período estava selecionado.
 *
 * O período atual recomeça já, agora mesmo (timestamp fresco) — sem isto, o relógio ficava sem
 * `periodosIniciadosEm[periodoAtualId]` nenhum, e como o ecrã continua a mostrar "em jogo" (nunca
 * pausado por isto), `segundosDerivados` devolvia sempre `null` e o relógio desaparecia por
 * completo do ecrã, sem forma de o voltar a arrancar (o botão do período já selecionado não faz
 * nada ao voltar a tocar-lhe — testado ao vivo, reportado logo a seguir à correção anterior).
 */
export async function reiniciarRelogioJogo(jogoId: string): Promise<void> {
  const jogo = await db.jogos.get(jogoId)
  if (!jogo) return
  const agora = new Date().toISOString()
  await db.jogos.update(jogoId, {
    periodosIniciadosEm: jogo.periodoAtualId ? { [jogo.periodoAtualId]: agora } : {},
    pausasAcumuladasMs: {},
    relogioParadoEm: undefined,
    atualizadoEm: agora,
  })
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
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
  reagendarAvisosRelogio(jogoId).catch((e) => console.error('Falha ao reagendar avisos do relógio', e))
  avisarSeResultadoIntervaloPendente(jogoId, periodoId).catch((e) =>
    console.error('Falha ao avisar de resultado ao intervalo pendente', e),
  )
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
      db.linhaPublicidade,
      db.contextoNuvem,
      db.temasDebriefing,
      db.estadoItensDebriefing,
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
        db.linhaPublicidade.where('jogoId').equals(jogoId).delete(),
        db.contextoNuvem.where('jogoId').equals(jogoId).delete(),
        db.temasDebriefing.where('jogoId').equals(jogoId).delete(),
        db.estadoItensDebriefing.where('jogoId').equals(jogoId).delete(),
      ])
      await db.jogos.delete(jogoId)
    },
  )
  cancelarAlertaReuniao(jogoId).catch((e) => console.error('Falha ao cancelar o aviso de reunião', e))
  cancelarAvisoResultado(jogoId, 'intervalo').catch((e) => console.error('Falha ao cancelar aviso de resultado no Matchcenter', e))
  cancelarAvisoResultado(jogoId, 'final').catch((e) => console.error('Falha ao cancelar aviso de resultado no Matchcenter', e))
  cancelarAvisoIntervaloExcedido(jogoId).catch((e) => console.error('Falha ao cancelar aviso de intervalo excedido', e))
  cancelarAvisoLineupPendente(jogoId).catch((e) => console.error('Falha ao cancelar aviso de lineups pendente', e))
  cancelarAvisoAssistenciaPendente(jogoId).catch((e) => console.error('Falha ao cancelar aviso de assistência pendente', e))
}

/**
 * Apaga TODOS os clubes — para limpar dados de teste, pedido explícito do utilizador ("posso voltar
 * a querer apagar em algum momento", nunca uma ação de uso normal). Um clube não faz sentido sem
 * jogos nem `Equipa`s (o par clube+competição) — apaga sempre os três juntos, nunca só o clube a
 * deixar jogos órfãos. `eliminarJogo` já trata de cada jogo por inteiro (eventos, ocorrências,
 * relatórios, fotos, tudo). Competições, guiões, campos, condições e frases-modelo nunca são
 * tocados — isto é sempre só "dados de clubes", nunca configuração.
 */
export async function eliminarTodosOsClubes(): Promise<void> {
  const jogos = await db.jogos.toArray()
  await Promise.all(jogos.map((jogo) => eliminarJogo(jogo.id)))
  await db.valoresPerfilEquipa.clear()
  await db.linhaPublicidadeEquipa.clear()
  await db.equipas.clear()
  await db.clubes.clear()
}

/**
 * Apaga todos os jogos (com tudo o que lhes está associado, via `eliminarJogo`) e toda a ficha de
 * sugestões (`db.valoresPerfilEquipa`, `db.linhaPublicidadeEquipa`) — ação do separador "Limpar" da
 * Configuração, pedido explícito do utilizador. Ao contrário de `eliminarTodosOsClubes` (acima),
 * nunca apaga `db.clubes`/`db.equipas` — só o que é mesmo "jogo" ou "sugestão", mantém a lista de
 * clubes/equipas já criada.
 */
export async function apagarJogosESugestoes(): Promise<void> {
  const jogos = await db.jogos.toArray()
  await Promise.all(jogos.map((jogo) => eliminarJogo(jogo.id)))
  await db.valoresPerfilEquipa.clear()
  await db.linhaPublicidadeEquipa.clear()
}
