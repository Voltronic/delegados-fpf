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
   * `criadoEm` decrescente (mais recente primeiro, o comportamento de sempre).
   */
  ordem?: number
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
 * Nova `ordem` (id → índice) depois de mover um documento uma posição na lista já ordenada
 * (`ordenarDocumentos`) — `null` se não for possível (já no topo/fundo, ou id desconhecido).
 * Atribui sempre `ordem` sequencial a TODOS os documentos da lista, não só aos dois trocados — a
 * partir daqui a ordem fica inteiramente explícita, nunca a depender de `criadoEm` outra vez.
 */
export function moverDocumentoOrdem(
  documentosOrdenados: readonly Pick<Documento, 'id'>[],
  documentoId: string,
  direcao: 'cima' | 'baixo',
): { id: string; ordem: number }[] | null {
  const indice = documentosOrdenados.findIndex((d) => d.id === documentoId)
  if (indice === -1) return null
  const alvo = direcao === 'cima' ? indice - 1 : indice + 1
  if (alvo < 0 || alvo >= documentosOrdenados.length) return null

  const copia = [...documentosOrdenados]
  ;[copia[indice], copia[alvo]] = [copia[alvo]!, copia[indice]!]
  return copia.map((d, i) => ({ id: d.id, ordem: i }))
}
