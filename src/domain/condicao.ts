export type AmbitoCondicao = 'jogo' | 'por-equipa'

export interface Condicao {
  id: string
  nome: string
  ambito?: AmbitoCondicao
  capturaNomes?: boolean
  /** Id de um `Campo` de presença cujo valor determina esta condição — quando definido, deixa de ser respondível manualmente em "Condições desta reunião". */
  campoOrigem?: string
}

export type EstadoCondicao = 'sim' | 'nao' | 'indeterminado'

/** Referência a uma condição a partir de um bullet, campo ou slide — nunca a condição em si. */
export interface ReferenciaCondicao {
  id: string
  quando: 'sim' | 'nao'
}
