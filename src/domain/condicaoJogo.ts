import type { ReferenciaCondicao } from './condicao'
import type { CondicaoJogo, EstadoCondicaoJogo } from './jogo'

/**
 * Sem condição associada, o item existe sempre. Com condição, o estado
 * por omissão é sempre "indeterminado" — nunca "não" — para não
 * desaparecer em silêncio antes de ser confirmado.
 */
/**
 * Uma condição pode ter mais do que um registo por jogo (ex.: `ambito:
 * 'por-equipa'`, um por equipa) — combina-os antes de avaliar: "sim" se
 * algum registo for "sim", "não" só se todos os registos existentes forem
 * "não", "indeterminado" em qualquer outro caso (inclui zero registos).
 */
function estadoCombinado(estados: EstadoCondicaoJogo[]): EstadoCondicaoJogo {
  if (estados.some((e) => e === 'sim')) return 'sim'
  if (estados.length > 0 && estados.every((e) => e === 'nao')) return 'nao'
  return 'indeterminado'
}

/**
 * `confirmado === false` (sugestão por competição — `Competicao.mvpPadrao` — ainda não confirmada
 * pelo delegado neste jogo) conta como se o registo não existisse: uma sugestão nunca desbloqueia
 * sozinha os campos condicionados a ela, mesma regra dos `ValorCampo` `'sugerido'` (nada gravado é
 * assumido até ser confirmado). `undefined`/`true` cobre todas as respostas manuais de sempre.
 */
export function avaliarCondicao(
  ref: ReferenciaCondicao | undefined,
  condicoesJogo: CondicaoJogo[],
): EstadoCondicaoJogo | 'sempre' {
  if (!ref) return 'sempre'
  const estado = estadoCombinado(
    condicoesJogo.filter((c) => c.condicaoId === ref.id && c.confirmado !== false).map((c) => c.estado),
  )
  if (estado === 'indeterminado') return 'indeterminado'
  const aplicavel = estado === ref.quando
  return aplicavel ? 'sim' : 'nao'
}
