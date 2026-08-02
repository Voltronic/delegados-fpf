export const VERSAO_ESQUEMA_ATUAL = 1

export type ResultadoComparacaoVersao = 'recusar' | 'importar' | 'migrar'

export function compararVersaoEsquema(
  versaoFicheiro: number,
  versaoApp: number = VERSAO_ESQUEMA_ATUAL,
): ResultadoComparacaoVersao {
  if (versaoFicheiro > versaoApp) return 'recusar'
  if (versaoFicheiro === versaoApp) return 'importar'
  return 'migrar'
}
