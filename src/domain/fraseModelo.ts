export interface FraseModelo {
  id: string
  seccao: string
  etiqueta: string
  texto: string
  subFrase?: string
}

export interface Fragmento {
  id: string
  texto: string
}

/**
 * As secções, regras de composição e cabeçalhos de relatorio-ocorrencias.json
 * e boletim-organizacao-jogo.json só são consumidos em F4 — guardados tal como
 * vêm do ficheiro até lá.
 */
export interface ConfiguracaoRelatorio {
  id: string
  nome: string
  frasesModelo: FraseModelo[]
  fragmentos: Fragmento[]
  dadosFicheiro: unknown
}
