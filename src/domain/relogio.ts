import type { SegmentoJogo } from './jogo'

export function minutoDecorrido(inicioMs: number, agoraMs: number): number {
  return Math.max(0, Math.floor((agoraMs - inicioMs) / 60000))
}

export function formatarMinuto(minutos: number): string {
  return `${minutos}'`
}

/** "M:SS", para o relógio no ecrã (com segundos) — a notificação do foreground service continua só a minutos (`formatarMinuto`), não vale a pena atualizá-la a cada segundo. */
export function formatarTempo(totalSegundos: number): string {
  const minutos = Math.floor(totalSegundos / 60)
  const segundos = totalSegundos % 60
  return `${minutos}:${String(segundos).padStart(2, '0')}`
}

/**
 * Soma (em minutos) da duração de todos os períodos de JOGO anteriores ao índice dado — nunca
 * inclui intervalos, sejam eles o próprio período no índice dado ou algum anterior. Base de
 * `segundosAnterioresRelevantes` (relógio derivado, zerado quando o período atual é ele próprio um
 * intervalo) e do minuto "congelado" mostrado/registado durante um intervalo (`formatarMinutoJogo`)
 * — o mesmo número em ambos os casos, só usado de forma diferente.
 */
function minutosDeJogoAnteriores(segmentos: SegmentoJogo[], indiceAtual: number): number {
  return segmentos
    .slice(0, indiceAtual)
    .filter((s) => !s.intervalo)
    .reduce((soma, s) => soma + (s.duracaoMin ?? 0), 0)
}

/**
 * Segundos "herdados" de períodos de JOGO anteriores ao índice dado — um `intervalo` (pausa entre
 * partes/períodos, `SegmentoJogo.intervalo`) nunca conta para a base do período seguinte (a 2.ª
 * parte começa sempre a anunciar o minuto 46, nunca "46+15" só porque o intervalo demorou 15
 * minutos), e é sempre ele próprio um cronómetro à parte, a começar do zero — nunca "continua" a
 * contagem da parte anterior. Sem `intervalo` nenhum nos `segmentos` (o caso de sempre, antes
 * deste campo existir), o resultado é idêntico à soma simples de antes.
 */
function segundosAnterioresRelevantes(segmentos: SegmentoJogo[], indiceAtual: number): number {
  if (segmentos[indiceAtual]?.intervalo) return 0
  return minutosDeJogoAnteriores(segmentos, indiceAtual) * 60
}

/**
 * Segundos a mostrar: soma da duração dos períodos de jogo já concluídos (os anteriores ao atual,
 * na ordem de `segmentos`, excluindo intervalos — `segundosAnterioresRelevantes`) + o tempo
 * decorrido desde o início do período atual, menos o tempo acumulado em pausa nesse período
 * (`pausasAcumuladasMs`, `Jogo.pausasAcumuladasMs`) — sem isto, o relógio avançava sozinho
 * enquanto pausado, contando tempo real que não devia contar (o relógio tem de ser controlado só
 * pelos botões, nunca pelo relógio do sistema a correr por baixo). Nunca acumulado tick a tick
 * (regra 3): a pausa em si também é só um timestamp guardado, subtraído de cada cálculo, nunca um
 * contador próprio. `null` quando não há período atual ou ainda não foi registado o início desse
 * período (nada a derivar).
 */
export function segundosDerivados(
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  agoraMs: number,
  pausasAcumuladasMs?: Record<string, number>,
): number | null {
  if (!periodoAtualId) return null
  const inicioAtual = periodosIniciadosEm?.[periodoAtualId]
  if (!inicioAtual) return null
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return null
  const segundosAnteriores = segundosAnterioresRelevantes(segmentos, indiceAtual)
  const pausaSegundos = Math.floor((pausasAcumuladasMs?.[periodoAtualId] ?? 0) / 1000)
  const decorrido = Math.max(0, Math.floor((agoraMs - new Date(inicioAtual).getTime()) / 1000) - pausaSegundos)
  return segundosAnteriores + decorrido
}

/**
 * Relógio no ecrã: "M:SS" em tempo normal; a partir do fim nominal do período atual passa a
 * "{fim nominal}+{descontos}" (ex.: "45+1:23", "90+0:40") — nunca um total corrido tipo "46:23",
 * que não é a notação do futebol. Períodos sem `duracaoMin` (prolongamento, grandes penalidades)
 * não têm noção de desconto: mostram sempre o total corrido.
 */
export function formatarRelogioJogo(
  totalSegundos: number,
  segmentos: SegmentoJogo[],
  periodoAtualId: string | undefined,
): string {
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return formatarTempo(totalSegundos)
  const segmento = segmentos[indiceAtual]!
  if (segmento.duracaoMin === undefined) return formatarTempo(totalSegundos)
  const minutosNominaisAteAoFim = segundosAnterioresRelevantes(segmentos, indiceAtual) / 60 + segmento.duracaoMin
  const segundosNominaisAteAoFim = minutosNominaisAteAoFim * 60
  if (totalSegundos <= segundosNominaisAteAoFim) return formatarTempo(totalSegundos)
  return `${minutosNominaisAteAoFim}+${formatarTempo(totalSegundos - segundosNominaisAteAoFim)}`
}

/**
 * Minuto a registar (registo de eventos, notificação) — nunca "M:SS", só o minuto, e sempre pela
 * convenção do futebol: dos 0:00 aos 0:59 é o minuto 1', dos 1:00 aos 1:59 é o 2', e por aí fora
 * (arredonda sempre para cima, nunca para baixo — o segundo 0:00 já pertence ao 1.º minuto a
 * decorrer, não a um "minuto 0" que não existe nesta notação). Mesma notação de desconto que
 * `formatarRelogioJogo` ("45+2'", nunca um total corrido tipo "47'"), incluindo a mesma fronteira
 * exata no fim nominal (45:00 mostra "45'", só 45:01 em diante entra em "45+1'").
 *
 * Durante um `intervalo` (pausa entre partes/períodos), o minuto fica sempre congelado no fim
 * nominal da parte anterior (ex.: "45'" durante o intervalo do futebol) — um evento registado
 * nesse momento (ex.: substituição decidida ao intervalo) não é "do intervalo", é uma decisão
 * tomada para a parte que vai começar a seguir, por isso nunca deve contar os minutos do próprio
 * intervalo (que é um cronómetro à parte, sem correspondência nenhuma no relógio do jogo).
 */
export function formatarMinutoJogo(totalSegundos: number, segmentos: SegmentoJogo[], periodoAtualId: string | undefined): string {
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return formatarMinuto(Math.floor(totalSegundos / 60) + 1)
  const segmento = segmentos[indiceAtual]!
  if (segmento.intervalo) return formatarMinuto(minutosDeJogoAnteriores(segmentos, indiceAtual))
  if (segmento.duracaoMin === undefined) return formatarMinuto(Math.floor(totalSegundos / 60) + 1)
  const minutosNominaisAteAoFim = segundosAnterioresRelevantes(segmentos, indiceAtual) / 60 + segmento.duracaoMin
  const segundosNominaisAteAoFim = minutosNominaisAteAoFim * 60
  if (totalSegundos <= segundosNominaisAteAoFim) {
    return formatarMinuto(Math.min(Math.floor(totalSegundos / 60) + 1, minutosNominaisAteAoFim))
  }
  const descontoMinuto = Math.floor((totalSegundos - segundosNominaisAteAoFim) / 60) + 1
  return `${minutosNominaisAteAoFim}+${descontoMinuto}'`
}

/**
 * Verdadeiro só quando o período atual tem `duracaoMin` e o tempo decorrido NESSE período (não o
 * total acumulado com os anteriores) já o atingiu ou ultrapassou — usado para decidir se "Parar
 * relógio" pede confirmação (parar antes do tempo limite de uma parte é fora do normal). Períodos
 * sem duração fixa (prolongamento, grandes penalidades) devolvem sempre verdadeiro: não têm um
 * "tempo limite" para comparar, por isso nunca pedem essa confirmação.
 */
export function tempoLimiteAtingido(totalSegundos: number, segmentos: SegmentoJogo[], periodoAtualId: string | undefined): boolean {
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return true
  const segmento = segmentos[indiceAtual]!
  if (segmento.duracaoMin === undefined) return true
  const segundosAnteriores = segundosAnterioresRelevantes(segmentos, indiceAtual)
  return totalSegundos - segundosAnteriores >= segmento.duracaoMin * 60
}

/**
 * Novo timestamp de início do período atual que faz `segundosDerivados` devolver exatamente
 * `novoTotalSegundos` a partir de `agoraMs` (o instante do ajuste — sempre `relogioParadoEm`,
 * só é possível ajustar com o relógio pausado). Ajuste manual do relógio: muda o timestamp
 * guardado, nunca acumula um valor à parte (regra 3) — a pausa acumulada deste período fica sem
 * efeito depois disto, porque o timestamp novo já reflete o valor certo sozinho (quem chama tem
 * de limpar `pausasAcumuladasMs[periodoAtualId]` a par disto).
 */
export function inicioAjustado(
  novoTotalSegundos: number,
  periodoAtualId: string,
  segmentos: SegmentoJogo[],
  agoraMs: number,
): string {
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  const segundosAnteriores = indiceAtual === -1 ? 0 : segundosAnterioresRelevantes(segmentos, indiceAtual)
  const decorridoDesejado = novoTotalSegundos - segundosAnteriores
  return new Date(agoraMs - decorridoDesejado * 1000).toISOString()
}

/**
 * Instante (ISO) em que o período `periodoId` atinge o seu `duracaoMin` — `null` se ainda não
 * tiver começado ou não tiver duração fixa (prolongamento, grandes penalidades). Mesma soma do
 * `segundosDerivados` invertida: início do período + duração nominal + pausa já acumulada nesse
 * período (a pausa "empurra" o instante para a frente, tal como empurra o relógio derivado).
 * Usado para agendar os avisos de "enviar mensagem no matchcenter" a um instante absoluto,
 * background-safe (`LocalNotifications.schedule`), em vez de depender de um tick em primeiro
 * plano — nunca acumulado, sempre recalculado a partir dos mesmos timestamps do relógio (regra 3).
 */
export function instanteTempoLimite(
  periodoId: string,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  pausasAcumuladasMs?: Record<string, number>,
): string | null {
  const inicio = periodosIniciadosEm?.[periodoId]
  if (!inicio) return null
  const segmento = segmentos.find((s) => s.id === periodoId)
  if (!segmento || segmento.duracaoMin === undefined) return null
  const pausaMs = pausasAcumuladasMs?.[periodoId] ?? 0
  return new Date(new Date(inicio).getTime() + segmento.duracaoMin * 60_000 + pausaMs).toISOString()
}

/**
 * Instante (ISO) em que o relógio acumulado do jogo (excluindo intervalos —
 * `segundosAnterioresRelevantes`, mesma regra de `segundosDerivados`) atinge exatamente
 * `minutoAlvoSegundos` — só quando esse alvo cai dentro do período ATUAL; `null` se o período
 * atual ainda não tiver começado, não tiver `duracaoMin`, for ele próprio um intervalo (não faz
 * parte da contagem acumulada), ou o alvo já tiver passado ou ainda estiver numa parte posterior.
 * Mesma ideia de `instanteTempoLimite`, mas para um alvo absoluto do jogo (ex.: minuto 60), não o
 * fim nominal do próprio período — usado para agendar o aviso "números da assistência" a um
 * instante absoluto, background-safe, reavaliado a cada mudança de período (o alvo só passa a
 * cair "dentro" do período certo quando esse período começa).
 */
export function instanteMinutoAcumulado(
  minutoAlvoSegundos: number,
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  pausasAcumuladasMs?: Record<string, number>,
): string | null {
  if (!periodoAtualId) return null
  const inicio = periodosIniciadosEm?.[periodoAtualId]
  if (!inicio) return null
  const indiceAtual = segmentos.findIndex((s) => s.id === periodoAtualId)
  if (indiceAtual === -1) return null
  const segmento = segmentos[indiceAtual]!
  if (segmento.duracaoMin === undefined || segmento.intervalo) return null
  const segundosAnteriores = segundosAnterioresRelevantes(segmentos, indiceAtual)
  const decorridoAlvo = minutoAlvoSegundos - segundosAnteriores
  if (decorridoAlvo < 0 || decorridoAlvo > segmento.duracaoMin * 60) return null
  const pausaMs = pausasAcumuladasMs?.[periodoAtualId] ?? 0
  return new Date(new Date(inicio).getTime() + decorridoAlvo * 1000 + pausaMs).toISOString()
}

/** Igual a `segundosDerivados`, arredondado a minutos — usado onde só o minuto interessa (notificação do foreground service). */
export function minutoDerivado(
  periodoAtualId: string | undefined,
  periodosIniciadosEm: Record<string, string> | undefined,
  segmentos: SegmentoJogo[],
  agoraMs: number,
  pausasAcumuladasMs?: Record<string, number>,
): number | null {
  const segundos = segundosDerivados(periodoAtualId, periodosIniciadosEm, segmentos, agoraMs, pausasAcumuladasMs)
  return segundos === null ? null : Math.floor(segundos / 60)
}
