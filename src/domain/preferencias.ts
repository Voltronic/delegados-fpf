/** Preferências da app em si (não de um jogo) — uma única linha, id fixo `'app'`. */
export interface PreferenciasApp {
  id: 'app'
  /** `true` depois de o tour de boas-vindas ter sido concluído ou saltado — nunca reaparece sozinho, só se o delegado voltar a abri-lo (Configuração). */
  tourVisto: boolean
  /**
   * Ids dos ecrãs cuja dica contextual já foi mostrada (ver `DicaEcra.tsx`) — cada um dos 5 modos
   * de jogo explica as suas próprias opções na primeira vez que o delegado o abre, nunca mais
   * depois disso. Lista, não um booleano só: cada ecrã é independente (abrir "Jogo" pela primeira
   * vez não marca "Pós-jogo" como visto).
   */
  dicasEcraVistas: string[]
}
