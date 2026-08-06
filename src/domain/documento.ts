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
}
