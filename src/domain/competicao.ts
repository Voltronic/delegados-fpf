import type { ReferenciaCampo } from './campo'

export interface Clube {
  id: string
  nome: string
}

export interface Competicao {
  id: string
  nome: string
  epoca: string
  desportoId: string
  regulamentoId?: string
  guiaoSugeridoId?: string
  /** Decisão da competição, não do desporto — a mesma modalidade tem ligas (empate) e eliminatórias. */
  permiteEmpate: boolean
  permiteProlongamento: boolean
  permitePenaltis: boolean
  camposObrigatorios: CampoObrigatorioCompeticao[]
  /**
   * Sugestão para a condição "Jogo com MVP" em qualquer jogo novo desta competição — independente
   * de quem joga (ao contrário dos valores por `Equipa`, este é só por competição). `undefined`
   * mantém o comportamento de sempre (pergunta em branco, sem sugestão nenhuma). Nunca conta como
   * resposta definitiva sozinho — chega a `CondicaoJogo` com `confirmado: false`.
   */
  mvpPadrao?: 'sim' | 'nao'
}

/** Referência a um campo da biblioteca partilhada — mesmo formato usado por qualquer componente da app (ver `ReferenciaCampo` em `campo.ts`). */
export type CampoObrigatorioCompeticao = ReferenciaCampo

/** Uma equipa é o par clube + competição, única por par. */
export interface Equipa {
  id: string
  clubeId: string
  competicaoId: string
}
