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
}

/** Referência a um campo da biblioteca partilhada — mesmo formato usado por qualquer componente da app (ver `ReferenciaCampo` em `campo.ts`). */
export type CampoObrigatorioCompeticao = ReferenciaCampo

/** Uma equipa é o par clube + competição, única por par. */
export interface Equipa {
  id: string
  clubeId: string
  competicaoId: string
}
