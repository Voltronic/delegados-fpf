export interface Regulamento {
  id: string
  competicaoId: string
  versao?: string
  ficheiro: Blob
  criadoEm: string
}
