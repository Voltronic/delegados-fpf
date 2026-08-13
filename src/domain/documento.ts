/**
 * Documento geral (não ligado a nenhum jogo nem competição) — comunicados, circulares, e
 * outros PDFs de referência que o delegado quer ter sempre à mão. Mesmo padrão de `Anexo`
 * (`domain/jogo.ts`): o `ficheiro` é o próprio Blob, sem armazenamento externo.
 */
export interface Documento {
  id: string
  etiqueta: string
  ficheiro: Blob
  criadoEm: string
  /**
   * Posição na lista "Documentos" — só definida depois de o delegado reordenar pela primeira vez
   * (`moverDocumentoOrdem`); até lá, `undefined` para todos, e a ordem cai para trás em
   * `criadoEm` decrescente (mais recente primeiro, o comportamento de sempre). Sempre relativa
   * à pasta atual do documento (`pastaId`) — dois documentos em pastas diferentes podem ter a
   * mesma `ordem` sem conflito nenhum, nunca comparados entre si.
   */
  ordem?: number
  /** `undefined` = "Sem pasta" — o estado de qualquer documento novo; o delegado arrasta-o para uma pasta depois, nunca escolhido ao adicionar. */
  pastaId?: string
}

/** Pasta para organizar "Documentos" — sem hierarquia (só na raiz, sem subpastas), nomes livres escolhidos pelo delegado (ex.: por competição). */
export interface Pasta {
  id: string
  nome: string
  criadoEm: string
}

/**
 * Ordem de exibição de "Documentos" — por `ordem` quando definida (mais baixo primeiro), senão
 * por `criadoEm` decrescente (mais recente primeiro). Mistura os dois sem problema: um documento
 * já reordenado fica sempre antes de qualquer documento nunca reordenado.
 */
export function ordenarDocumentos<T extends Pick<Documento, 'ordem' | 'criadoEm'>>(documentos: readonly T[]): T[] {
  return [...documentos].sort((a, b) => {
    const ordemA = a.ordem ?? Number.MAX_SAFE_INTEGER
    const ordemB = b.ordem ?? Number.MAX_SAFE_INTEGER
    if (ordemA !== ordemB) return ordemA - ordemB
    return b.criadoEm.localeCompare(a.criadoEm)
  })
}

/**
 * Nova `ordem` (id → índice) depois de arrastar um documento para uma nova posição — recebe a
 * lista já na ordem final pretendida (ex.: resultado de `arrayMove` do dnd-kit) e atribui `ordem`
 * sequencial a TODOS os documentos, não só ao que foi arrastado — a partir daqui a ordem fica
 * inteiramente explícita, nunca a depender de `criadoEm` outra vez.
 */
export function atribuirOrdemSequencial(documentosNaOrdemFinal: readonly Pick<Documento, 'id'>[]): { id: string; ordem: number }[] {
  return documentosNaOrdemFinal.map((d, i) => ({ id: d.id, ordem: i }))
}
