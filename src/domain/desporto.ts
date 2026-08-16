import type { ReferenciaCondicao } from './condicao'
import { avaliarCondicao } from './condicaoJogo'
import type { CondicaoJogo } from './jogo'

export type OrigemCronometro = 'app' | 'marcador'

export interface PeriodoTempo {
  id: string
  etiqueta: string
  duracaoMin: number
  /** Pausa entre partes/períodos de jogo (ex.: Intervalo), não tempo de jogo — ver `SegmentoJogo.intervalo` (`domain/jogo.ts`), o mesmo conceito já dentro da estrutura do jogo em si. */
  intervalo?: boolean
}

export interface EstruturaTempo {
  periodos: PeriodoTempo[]
}

export interface TipoEvento {
  id: string
  etiqueta: string
}

export interface ItemVerificacao {
  id: string
  etiqueta: string
  /** Quando definida, o item só aparece nos Pendentes se a condição resolver (nunca esconde em "indeterminado" — regra 7). */
  condicao?: ReferenciaCondicao
  /** Quando definida e a condição resolver "sim", substitui `etiqueta` — ex.: um protocolo especial muda o enunciado de uma verificação já existente, sem duplicar o item. */
  etiquetaAlternativa?: { condicao: ReferenciaCondicao; etiqueta: string }
  /**
   * Quando definida, o item só aparece em jogos de uma destas competições — ex.: um item que só
   * faz sentido na Liga 3 Placard, não nas outras competições do mesmo desporto. Sem isto, aparece
   * em qualquer competição do desporto (como sempre foi). Ao contrário de `condicao`, isto não é
   * uma pergunta a confirmar — a competição do jogo é sempre conhecida desde a criação, por isso
   * não há "indeterminado" nenhum aqui.
   */
  competicoes?: string[]
  /**
   * Papel semântico do item, desporto-agnóstico — o id do item de verificação da superfície de
   * jogo varia por desporto (`relvado` no futebol, `pavimento` no futsal, `areia` no futebol de
   * praia), mas o BOJ (`domain/geracaoBoj.ts`) precisa de encontrar "a verificação da superfície"
   * sem nunca ramificar por desporto (regra 4 do `CLAUDE.md`) — por isso procura por este papel,
   * nunca por um id fixo.
   */
  papel?: 'superficie-jogo'
}

/** `item.etiqueta`, trocada pela `etiquetaAlternativa` quando a condição resolver "sim". */
export function etiquetaResolvidaVerificacao(item: ItemVerificacao, condicoesJogo: CondicaoJogo[]): string {
  if (item.etiquetaAlternativa && avaliarCondicao(item.etiquetaAlternativa.condicao, condicoesJogo) === 'sim') {
    return item.etiquetaAlternativa.etiqueta
  }
  return item.etiqueta
}

/** Se algo restrito por `competicoes` (um item do catálogo de verificações, um slide do guião) faz sentido na competição do jogo — sem `competicoes`, faz sempre. */
export function aplicavelACompeticao(alvo: { competicoes?: string[] }, competicaoId: string): boolean {
  return !alvo.competicoes || alvo.competicoes.includes(competicaoId)
}

export interface Desporto {
  id: string
  nome: string
  cronometro: OrigemCronometro
  estruturaTempo: EstruturaTempo
  /** Só o futebol regista eventos na app; futsal e futebol de praia fotografam a ficha do cronometrista. */
  registaEventos: boolean
  tiposEvento: TipoEvento[]
  catalogoVerificacoes: ItemVerificacao[]
}

/**
 * Dá um id legível (derivado da etiqueta) a itens novos de uma lista editável
 * (períodos, tipos de evento, catálogo de verificações), sem tocar nos ids de
 * itens já existentes — outras coleções (verificações registadas, por exemplo)
 * referenciam-nos por esse id.
 */
export function normalizarIdsNovos<T extends { id: string; etiqueta: string }>(
  itens: T[],
  idsExistentes: ReadonlySet<string>,
  slugificar: (texto: string) => string,
): T[] {
  const idsUsados = new Set<string>()
  return itens.map((item) => {
    if (idsExistentes.has(item.id)) {
      idsUsados.add(item.id)
      return item
    }
    const base = slugificar(item.etiqueta) || item.id
    let id = base
    let sufixo = 2
    while (idsUsados.has(id)) {
      id = `${base}-${sufixo}`
      sufixo += 1
    }
    idsUsados.add(id)
    return { ...item, id }
  })
}
