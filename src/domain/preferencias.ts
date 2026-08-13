/** Preferências da app em si (não de um jogo) — uma única linha, id fixo `'app'`. */
export interface PreferenciasApp {
  id: 'app'
  /** `true` depois de o tour de boas-vindas ter sido concluído ou saltado — nunca reaparece sozinho, só se o delegado voltar a abri-lo (Configuração). */
  tourVisto: boolean
}
