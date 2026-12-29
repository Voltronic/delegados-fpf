export type AmbitoCondicao = 'jogo' | 'por-equipa'

export interface Condicao {
  id: string
  nome: string
  ambito?: AmbitoCondicao
  capturaNomes?: boolean
  /** Como `capturaNomes`, mas um texto livre em vez de uma lista de nomes — "Sim" abre uma caixa de texto em vez de chips de nomes. Nunca os dois ao mesmo tempo. */
  capturaTexto?: boolean
  /** Id de um `Campo` cujo valor determina esta condição — quando definido, deixa de ser respondível manualmente em "Condições desta reunião", a não ser que `mostrarNaReuniao` diga o contrário. */
  campoOrigem?: string
  /**
   * Só faz sentido com `campoOrigem` definido — mantém a condição visível (e respondível) em
   * "Condições desta reunião" mesmo tendo campo de origem. Para condições que também decidem a
   * ordem dos slides (`ordemAlternativa`) — aí o card do topo serve para decidir a ordem cedo,
   * antes sequer de chegar ao slide onde o campo de origem vive; responder em qualquer um dos
   * dois lados atualiza o outro.
   */
  mostrarNaReuniao?: boolean
}

export type EstadoCondicao = 'sim' | 'nao' | 'indeterminado'

/** Referência a uma condição a partir de um bullet, campo ou slide — nunca a condição em si. */
export interface ReferenciaCondicao {
  id: string
  quando: 'sim' | 'nao'
}
