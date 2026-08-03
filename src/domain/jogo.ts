import type { Guiao } from './guiao'

export type Fase = 'preparar' | 'pre' | 'reuniao' | 'jogo' | 'pos'

export interface Jogo {
  id: string
  versaoEsquema: number
  numero: string
  competicaoId: string
  jornada: string
  equipaVisitadaId: string
  equipaVisitanteId: string
  dataHora: string
  estadio: string
  /** Cópia do guião no momento em que foi escolhido — editar o guião original nunca altera jogos passados. */
  guiaoCongelado: Guiao
  fase: Fase
  criadoEm: string
  atualizadoEm: string
}

export type EstadoCondicaoJogo = 'sim' | 'nao' | 'indeterminado'

export interface CondicaoJogo {
  id: string
  jogoId: string
  condicaoId: string
  estado: EstadoCondicaoJogo
  equipa?: 'visitada' | 'visitante'
  nomes?: string[]
}

export type DesfechoPontoValidar = 'resolvido' | 'mantem-se' | 'agravou-se'
export type OrigemPontoValidar = 'cloud-fpf' | 'jogo-anterior'

export interface PontoValidar {
  id: string
  jogoId: string
  descricao: string
  origem: OrigemPontoValidar
  desfecho?: DesfechoPontoValidar
}

export type EstadoVerificacao = 'ok' | 'anomalia' | 'na'

export interface Verificacao {
  id: string
  jogoId: string
  item: string
  estado: EstadoVerificacao
  nota?: string
  fotos: string[]
}

export interface RegistoBoj {
  id: string
  jogoId: string
  descricao: string
  anomalia: boolean
  momento: 'pre' | 'jogo' | 'pos'
  fotos: string[]
}

export interface Anexo {
  id: string
  jogoId: string
  etiqueta: string
  ficheiro: Blob
  criadoEm: string
}

export interface Evento {
  id: string
  jogoId: string
  tempo: string
  periodo: string
  tipo: string
  equipa: 'visitada' | 'visitante'
  numeroAtleta?: number
  detalhe?: string
}

export interface Ocorrencia {
  id: string
  jogoId: string
  tempo: string
  periodo: string
  seccaoRelatorio: string
  equipa?: 'visitada' | 'visitante'
  descricao: string
  fraseModeloId?: string
  fotos: string[]
}

export type TipoRelatorio = 'ocorrencias' | 'boj'

export interface Relatorio {
  id: string
  jogoId: string
  tipo: TipoRelatorio
  textoEditado: string
  geradoEm: string
  atualizadoEm: string
}

/**
 * Nomenclatura fixa (foto_1, foto_2...), nunca renumerada — apagar uma
 * foto deixa um espaço vazio em vez de reindexar as restantes, porque o
 * nome já pode estar escrito num relatório.
 */
export interface Foto {
  id: string
  jogoId: string
  numero: number
  blob: Blob
  criadaEm: string
}
