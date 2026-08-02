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

export interface CampoObrigatorioCompeticao {
  campoRef: string
  momento: 'pre' | 'jogo' | 'pos'
  obrigatorio?: boolean
  ambito?: 'jogo' | 'por-equipa'
  tipo?: string
  descricao?: string
  herdaDeVerificacao?: string
  confirmacaoPos?: boolean
  condicao?: ReferenciaCondicaoSimples
}

export interface ReferenciaCondicaoSimples {
  id: string
  quando: 'sim' | 'nao'
}

/** Uma equipa é o par clube + competição, única por par. */
export interface Equipa {
  id: string
  clubeId: string
  competicaoId: string
}
